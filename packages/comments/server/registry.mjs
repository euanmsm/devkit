// ============================================================================
// Registry
// ============================================================================
//
// Keeps `.comments/.local/servers/`, the running servers that answer the
// overlay, so the channel can find them without port variables. Each server
// has its own file, named after its source:
//
//   .comments/.local/servers/<source>.json   { "port": 6006, "pid": 1234, "started": "<ISO>" }
//
// A server writes only its own file, through a temporary file and a rename,
// once it listens, and deletes it when it closes or its process exits, while
// it still names that process. No server reads and rewrites another's entry,
// so servers starting or stopping together never lose one another's changes.
// Readers list the folder and skip unreadable files and gone processes.

import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { isSourceName, registryDirOf, serverFileOf } from './comments-root.mjs';
import { findRepoDir } from './repo.mjs';

/**
 * Reads the registry: each live server's entry, by source.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns Each source's entry, leaving out unreadable files and gone processes, or an empty object when the folder is missing
 */
export function readRegistry(repoDir = findRepoDir()) {
  const dir = registryDirOf(repoDir);
  if (!existsSync(dir)) return {};
  const registry = {};
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith(ENTRY_EXTENSION)) continue;
    const source = name.slice(0, -ENTRY_EXTENSION.length);
    if (!isSourceName(source)) continue;
    const entry = readEntry(join(dir, name));
    if (isLiveEntry(entry)) registry[source] = entry;
  }
  return registry;
}

/**
 * Lists the registered servers whose process still runs.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns Each live server's source, port, pid and start time, sorted by source
 */
export function liveServers(repoDir = findRepoDir()) {
  return Object.entries(readRegistry(repoDir))
    .map(([source, entry]) => ({ source, ...entry }))
    .sort((a, b) => a.source.localeCompare(b.source));
}

/**
 * Writes a source's own file, replacing whatever it held.
 *
 * @param entry - The source, the port it listens on, and the process's id when not this one
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The saved entry
 * @throws When the source is not a valid source name
 */
export function registerServer(
  { source, port, pid = process.pid },
  repoDir = findRepoDir(),
) {
  const file = serverFileOf(source, repoDir);
  const entry = { port, pid, started: new Date().toISOString() };
  mkdirSync(registryDirOf(repoDir), { recursive: true });
  const temporary = join(
    registryDirOf(repoDir),
    `.${source}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );
  writeFileSync(temporary, `${JSON.stringify(entry, null, 2)}\n`);
  renameSync(temporary, file);
  return entry;
}

/**
 * Deletes a source's file, only while it still names this process. Runs
 * synchronously, so it works from an `exit` handler.
 *
 * @param source - The source's name
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @param pid - The process the entry must name, when not this one
 * @returns True when an entry was removed
 */
export function unregisterServer(
  source,
  repoDir = findRepoDir(),
  pid = process.pid,
) {
  if (!isSourceName(source)) return false;
  const file = serverFileOf(source, repoDir);
  if (readEntry(file)?.pid !== pid) return false;
  rmSync(file, { force: true });
  return true;
}

/**
 * Registers an HTTP server once it listens, at the port it actually got, and
 * removes the entry when it closes or the process exits. A Ctrl-C ends a dev
 * server without an `exit` event, so a stop signal removes the entry too, then
 * stops the process as it would have been, unless the host handles the signal.
 * A host's `once` handler is gone by the time this one runs, so whether the
 * host handles a signal is noted when registering as well as when it comes.
 *
 * @param httpServer - The Node HTTP server, listening already or soon
 * @param source - The source's name
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns A function that removes the entry and stops watching the server
 */
export function registerWhenListening(
  httpServer,
  source,
  repoDir = findRepoDir(),
) {
  const register = () => {
    const port = httpServer.address()?.port;
    if (port) registerServer({ source, port }, repoDir);
  };
  const hostHandles = new Set(SIGNALS.filter(hasHostListener));
  const onSignal = (signal) => {
    remove();
    if (hostHandles.has(signal) || process.listenerCount(signal) > 0) return;
    process.kill(process.pid, signal);
  };
  const remove = () => {
    httpServer.off('listening', register);
    httpServer.off('close', remove);
    process.off('exit', remove);
    for (const signal of SIGNALS) process.off(signal, onSignal);
    SIGNAL_HANDLERS.delete(onSignal);
    unregisterServer(source, repoDir);
  };
  if (httpServer.listening) register();
  else httpServer.once('listening', register);
  httpServer.once('close', remove);
  process.once('exit', remove);
  SIGNAL_HANDLERS.add(onSignal);
  for (const signal of SIGNALS) process.once(signal, onSignal);
  return remove;
}

/**
 * Tells whether a process runs, as `process.kill(pid, 0)` sees it.
 *
 * @param pid - The process's id
 * @returns True when it runs, even under another user
 */
export function isRunning(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

// ---- Helpers ----------------------------------------------------------------

/** The ending of each server's file in the registry folder. */
const ENTRY_EXTENSION = '.json';

/** The signals that stop a dev server. */
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];

/** The signal handlers this module has added, which are not the host's. */
const SIGNAL_HANDLERS = new Set();

/**
 * Tells whether the host, not this module, listens for a signal.
 *
 * @param signal - The signal's name
 * @returns True when some other handler listens for it
 */
function hasHostListener(signal) {
  return process
    .listeners(signal)
    .some((listener) => !SIGNAL_HANDLERS.has(listener));
}

/**
 * Tells whether an entry is well formed and its process runs.
 *
 * @param entry - A registry entry
 * @returns True for a live entry with a port
 */
function isLiveEntry(entry) {
  return Number.isInteger(entry?.port) && isRunning(entry.pid);
}

/**
 * Reads one server's file.
 *
 * @param file - The file's path
 * @returns The entry, or null when the file is missing, unreadable or not an object
 */
function readEntry(file) {
  try {
    const value = JSON.parse(readFileSync(file, 'utf8'));
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
}
