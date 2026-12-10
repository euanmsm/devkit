// ============================================================================
// Comments Channel
// ============================================================================
//
// MCP channel server, run as `comments channel`, that registers a Claude Code
// session with every running server answering the comment overlay, and turns
// each comment it is sent into a channel message. It finds the servers in
// `.comments/.local/servers.json`, holds one listen stream open for each live
// one, and follows the file as servers start and stop.

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, watch } from 'node:fs';
import { basename } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { localDir, readConfig, sourceHint } from '../server/comments-root.mjs';
import { liveServers } from '../server/registry.mjs';
import { findRepoDir, loadRepoEnv } from '../server/repo.mjs';

/** What the session is told about the channel's messages. */
export const INSTRUCTIONS = [
  'Each comments channel message is a comment left in the browser on a page being built.',
  'The `source` attribute says which host it came from, such as `storybook`, `app` or `mockups`, and `address` says where on that host it was left.',
  '`file` is the file to edit: make the change the note asks for, guided by the last line of the message when it is a hint.',
  'Then run `npx comments resolve <comment_id> "<what changed>"`.',
  'If the note is unclear, ask in chat and leave the comment open.',
  'Never edit a *.comments.json file by hand.',
].join(' ');

/**
 * Connects the MCP transport and, in channel sessions, listens for comments from every registered server.
 *
 * @param setup - The repo's root, when not the one found from `CLAUDE_PROJECT_DIR` or the working directory
 */
export async function startChannel({
  repoDir = findRepoDir(process.env.CLAUDE_PROJECT_DIR || process.cwd()),
} = {}) {
  loadRepoEnv(repoDir);
  const server = new Server(
    { name: 'comments', version: '0.0.0' },
    {
      capabilities: { experimental: { 'claude/channel': {} } },
      instructions: INSTRUCTIONS,
    },
  );
  await server.connect(new StdioServerTransport());
  process.stdin.on('end', () => process.exit(0));
  if (process.env.COMMENTS_CHANNEL !== '1') return;
  const session = { id: randomUUID(), name: buildSessionName() };
  followServers(repoDir, (entry, signal) =>
    listenForever(entry.source, buildListenUrl(entry.port, session), signal, {
      onEvent: (event) => forwardEvent(server, entry.source, event, repoDir),
    }),
  );
}

/**
 * Keeps one connection open for each live registered server: connects to new
 * ones and aborts those that have gone, whenever the registry changes and
 * every two seconds, which also notices a server whose process died.
 *
 * @param repoDir - The repo's root
 * @param connect - Starts a connection, as `(entry, signal) => void`, which must stop once `signal` aborts
 * @param intervalMs - How often to check the registry besides its changes
 * @returns A function that aborts every connection and stops following
 */
export function followServers(repoDir, connect, intervalMs = RETRY_MS) {
  const connections = new Map();
  const sync = () => {
    const live = new Map(
      liveServers(repoDir).map((entry) => [connectionKey(entry), entry]),
    );
    for (const [key, controller] of connections) {
      if (live.has(key)) continue;
      controller.abort();
      connections.delete(key);
    }
    for (const [key, entry] of live) {
      if (connections.has(key)) continue;
      const controller = new AbortController();
      connections.set(key, controller);
      connect(entry, controller.signal);
    }
  };
  const watcher = watchFolder(localDir(repoDir), sync);
  const timer = setInterval(sync, intervalMs);
  timer.unref?.();
  sync();
  return () => {
    clearInterval(timer);
    watcher?.close();
    for (const controller of connections.values()) controller.abort();
    connections.clear();
  };
}

/**
 * Builds a channel message from a `comment` event's data: the note, the place
 * line, then the hint, the server's own winning over the config's.
 *
 * @param source - Where the comment comes from, such as `storybook`
 * @param data - The event's data: the address, file, comment and optional hint
 * @param config - The config `readConfig` returns
 * @returns The message's content and meta
 */
export function buildMessage(source, data, config) {
  const { address, file, comment, hint } = data;
  const line =
    (typeof hint === 'string' && hint.trim()) || sourceHint(config, source);
  const content = [comment.note, describePlace(comment), line]
    .filter(Boolean)
    .join('\n');
  return {
    content,
    meta: { source, address, file, comment_id: comment.id },
  };
}

// ---- Helpers ----------------------------------------------------------------

const RETRY_MS = 2000;

/**
 * The key a connection is kept under: one per source, port and process.
 *
 * @param entry - A live registry entry
 * @returns The key
 */
function connectionKey({ source, port, pid }) {
  return `${source}:${port}:${pid}`;
}

/**
 * Watches a folder for changes, making it first so the watch can start.
 *
 * @param dir - The folder
 * @param onChange - What runs on every change
 * @returns The watcher, or null when the folder can't be watched
 */
function watchFolder(dir, onChange) {
  try {
    mkdirSync(dir, { recursive: true });
    const watcher = watch(dir, onChange);
    watcher.on('error', () => undefined);
    watcher.unref?.();
    return watcher;
  } catch {
    return null;
  }
}

/**
 * Names the session by its folder, git branch and start time.
 *
 * @returns The name, such as `my-app · feat/recall · 14:02`
 */
function buildSessionName() {
  const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const git = spawnSync('git', ['branch', '--show-current'], {
    cwd: dir,
    encoding: 'utf8',
  });
  const branch = (git.stdout ?? '').trim();
  const time = new Date().toTimeString().slice(0, 5);
  return [basename(dir), branch, time].filter(Boolean).join(' · ');
}

/**
 * Builds the listen address carrying this session's id and display name. It
 * names `localhost`, which reaches a server listening on either loopback
 * address, as Vite does on `::1` and Storybook on `127.0.0.1`.
 *
 * @param port - The server's port
 * @param session - The session's id and name
 * @returns The listen URL
 */
function buildListenUrl(port, session) {
  const url = new URL(`http://localhost:${port}/_/sessions/listen`);
  url.searchParams.set('id', session.id);
  url.searchParams.set('name', session.name);
  return url;
}

/**
 * Holds the listen request open, reopening it two seconds after it ends, until aborted.
 *
 * @param source - Where the comments come from
 * @param url - The listen URL, reused on every attempt
 * @param signal - Aborts the connection when the server leaves the registry
 * @param handlers - `onEvent`, run with each raw event's text
 */
async function listenForever(source, url, signal, { onEvent }) {
  let failing = false;
  while (!signal.aborted) {
    await listen(url, signal, onEvent).then(
      () => (failing = false),
      (error) => {
        if (signal.aborted) return;
        if (!failing)
          console.error(`${source} listen failed: ${error.message}`);
        failing = true;
      },
    );
    await delay(RETRY_MS, undefined, { signal }).catch(() => undefined);
  }
}

/**
 * Reads the server-sent event stream and hands on each event until it ends.
 *
 * @param url - The listen URL
 * @param signal - Aborts the request
 * @param onEvent - What runs with each raw event's text
 * @throws When the server answers with an error status
 */
async function listen(url, signal, onEvent) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`listen answered ${response.status}`);
  let buffer = '';
  for await (const chunk of response.body.pipeThrough(
    new TextDecoderStream(),
  )) {
    buffer += chunk;
    const events = buffer.split('\n\n');
    buffer = events.pop();
    for (const event of events) await onEvent(event);
  }
}

/**
 * Sends one `comment` event to the session as a channel message.
 *
 * @param server - The connected MCP server
 * @param source - Where the comment comes from
 * @param event - The raw event text, without its closing blank line
 * @param repoDir - The repo's root, whose config gives the source's hint
 */
async function forwardEvent(server, source, event, repoDir) {
  const lines = event.split('\n');
  const data = lines.find((line) => line.startsWith('data: '));
  if (!lines.includes('event: comment') || !data) return;
  const message = buildMessage(
    source,
    JSON.parse(data.slice('data: '.length)),
    readConfigSafely(repoDir),
  );
  await server.notification({
    method: 'notifications/claude/channel',
    params: message,
  });
}

/**
 * Reads the config, falling back to the defaults when it can't be read.
 *
 * @param repoDir - The repo's root
 * @returns The config
 */
function readConfigSafely(repoDir) {
  try {
    return readConfig(repoDir);
  } catch (error) {
    console.error(error.message);
    return { sources: {} };
  }
}

/**
 * Says where a comment was left: a board note's point, or its element.
 *
 * @param comment - The comment's point, or its selector and text
 * @returns A line such as `Board note at 120, 40` or `Element: "Save" (.button)`
 */
function describePlace({ at, selector, text }) {
  return at
    ? `Board note at ${at.x}, ${at.y}`
    : `Element: "${text}" (${selector})`;
}
