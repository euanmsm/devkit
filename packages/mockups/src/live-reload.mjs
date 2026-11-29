// ============================================================================
// Live Reload
// ============================================================================
//
// Streams server-sent events: `reload` when a page, shell or stylesheet
// changes, `comments` with the state path when a comments file changes, and
// `options` with the saved options when they change.

import { existsSync, watch } from 'node:fs';
import { sep } from 'node:path';

/**
 * Watches the source folders and keeps open streams alive.
 *
 * @param folders - The pages and shells folders, and every folder holding stylesheets
 * @returns A function that stops the watchers and the heartbeat
 */
export function startLiveReload({ pagesDir, shellsDir, cssDirs }) {
  const watchers = [
    watchFolder(pagesDir, handlePagesChange),
    watchFolder(shellsDir, (file) => {
      if (file.endsWith('.html')) scheduleEvent('reload', '');
    }),
    ...cssDirs.map((dir) =>
      watchFolder(dir, (file) => {
        if (file.endsWith('.css')) scheduleEvent('reload', '');
      }),
    ),
  ];
  const heartbeat = setInterval(
    () => writeToClients(': ping\n\n'),
    HEARTBEAT_MS,
  );
  heartbeat.unref();
  return () => {
    clearInterval(heartbeat);
    for (const watcher of watchers) watcher?.close();
  };
}

/**
 * Holds a request open as a server-sent event stream.
 *
 * @param response - The response to stream on
 */
export function openEventStream(response) {
  response.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  response.write(': connected\n\n');
  eventClients.add(response);
  response.on('close', () => eventClients.delete(response));
}

/**
 * Sends a named event to every open stream.
 *
 * @param event - The event name
 * @param data - The event's data, on one line
 */
export function sendEvent(event, data) {
  scheduleEvent(event, data);
}

// ---- Helpers ----------------------------------------------------------------

const HEARTBEAT_MS = 30_000;
const EVENT_DELAY_MS = 50;
const COMMENTS_SUFFIX = '.comments.json';
const eventClients = new Set();
const pendingEvents = new Map();

/**
 * Watches one folder and everything under it.
 *
 * @param dir - The folder to watch
 * @param onChange - Called with each changed file's path inside the folder
 * @returns The watcher, or null when the folder does not exist
 */
function watchFolder(dir, onChange) {
  if (!existsSync(dir)) {
    console.warn(`Not watching ${dir}, it does not exist`);
    return null;
  }
  return watch(dir, { recursive: true }, (_type, file) => {
    if (file) onChange(String(file).split(sep).join('/'));
  });
}

/**
 * Turns a change under the pages folder into a reload or a comments event.
 *
 * @param file - The changed file's path inside the pages folder
 */
function handlePagesChange(file) {
  if (file.endsWith(COMMENTS_SUFFIX)) {
    scheduleEvent('comments', `/${file.slice(0, -COMMENTS_SUFFIX.length)}`);
  } else if (/\.(html|css)$|\/page\.json$/.test(file)) {
    scheduleEvent('reload', '');
  }
}

/**
 * Sends an event shortly, merging the repeats one save fires.
 *
 * @param event - The event name
 * @param data - The event's data
 */
function scheduleEvent(event, data) {
  const key = `${event}\n${data}`;
  clearTimeout(pendingEvents.get(key));
  const timer = setTimeout(() => {
    pendingEvents.delete(key);
    writeToClients(`event: ${event}\ndata: ${data}\n\n`);
  }, EVENT_DELAY_MS);
  pendingEvents.set(key, timer);
}

/**
 * Writes one chunk to every open event stream.
 *
 * @param chunk - The text to write
 */
function writeToClients(chunk) {
  for (const client of eventClients) client.write(chunk);
}
