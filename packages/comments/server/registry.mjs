// ============================================================================
// Registry
// ============================================================================
//
// Keeps `.comments/.local/servers.json`, the list of running servers that
// answer the overlay, so the channel can find them without port variables:
//
//   { "<source>": { "port": 6006, "pid": 1234, "started": "<ISO>" } }
//
// A server adds its entry once it listens and removes it when it closes or its
// process exits. Every write merges with the file and goes through a
// temporary file and a rename. Entries whose process is gone count as absent.

import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { registryFileOf } from './comments-root.mjs';
import { findRepoDir } from './repo.mjs';

/**
 * Reads the registry as saved, dead entries included.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns Each source's entry, or an empty object when the file is missing or unreadable
 */
export function readRegistry(repoDir = findRepoDir()) {
  const file = registryFileOf(repoDir);
  if (!existsSync(file)) return {};
  try {
    const value = JSON.parse(readFileSync(file, 'utf8'));
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}

/**
 * Lists the registered servers whose process still runs.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns Each live server's source, port, pid and start time, sorted by source
 */
export function liveServers(repoDir = findRepoDir()) {
  return Object.entries(readRegistry(repoDir))
    .filter(([, entry]) => isLiveEntry(entry))
    .map(([source, entry]) => ({ source, ...entry }))
    .sort((a, b) => a.source.localeCompare(b.source));
}

/**
 * Adds or replaces a source's entry, dropping entries whose process is gone.
 *
 * @param entry - The source, the port it listens on, and the process's id when not this one
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The saved entry
 */
export function registerServer(
  { source, port, pid = process.pid },
  repoDir = findRepoDir(),
) {
  const entry = { port, pid, started: new Date().toISOString() };
  const live = Object.entries(readRegistry(repoDir)).filter(([, each]) =>
    isLiveEntry(each),
  );
  writeRegistry(repoDir, { ...Object.fromEntries(live), [source]: entry });
  return entry;
}

/**
 * Removes a source's entry, only while it still names this process.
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
  const registry = readRegistry(repoDir);
  if (registry[source]?.pid !== pid) return false;
  const { [source]: _removed, ...rest } = registry;
  writeRegistry(repoDir, rest);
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
 * Writes the registry through a temporary file and a rename.
 *
 * @param repoDir - The repo's root
 * @param registry - Each source's entry
 */
function writeRegistry(repoDir, registry) {
  const file = registryFileOf(repoDir);
  mkdirSync(dirname(file), { recursive: true });
  const temporary = join(
    dirname(file),
    `.${basename(file)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );
  writeFileSync(temporary, `${JSON.stringify(registry, null, 2)}\n`);
  renameSync(temporary, file);
}
