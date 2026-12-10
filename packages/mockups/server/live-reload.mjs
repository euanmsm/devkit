// ============================================================================
// Live Reload
// ============================================================================
//
// Watches the boards, their comments, the shells and component styles, and
// sends server-sent events on the comments package's stream: `reload` with
// the address whose frames change, `board` with the board id when its
// `board.json` changes, and `comments` with the address when a comments file
// under `.comments/mockups/` changes.

import { existsSync, watch } from 'node:fs';
import { join, sep } from 'node:path';
import {
  addressOfCommentsFile,
  boardsFolder,
  sendEvent,
  writeToClients,
} from '@euanmsm/comments/server';

/**
 * Watches the source folders and keeps open streams alive.
 *
 * @param folders - The boards, comments and shells folders, and the components folder when the repo has CSS modules
 * @returns A function that stops the watchers and the heartbeat
 */
export function startLiveReload({
  boardsDir,
  commentsDir,
  shellsDir,
  componentsDir,
}) {
  const watchers = [
    watchFolder(boardsDir, (file) => {
      const event = toBoardsEvent(file);
      if (event) sendEvent(event.name, event.data);
    }),
    watchFolder(commentsDir, (file) => {
      const address = toCommentsAddress(commentsDir, file);
      if (address) sendEvent('comments', address);
    }),
    watchFolder(shellsDir, (file) => {
      if (file.endsWith('.html')) sendEvent('reload', '');
    }),
    componentsDir &&
      watchFolder(componentsDir, (file) => {
        if (file.endsWith('.css')) sendEvent('reload', '');
      }),
  ];
  const heartbeat = setInterval(
    () => writeToClients(': ping\n\n'),
    HEARTBEAT_MS,
  ).unref();
  return () => {
    clearInterval(heartbeat);
    for (const watcher of watchers) watcher?.close();
  };
}

/**
 * Turns a change under the boards folder into the event it sends.
 *
 * @param file - The changed file's path inside the boards folder, with `/` separators
 * @returns The event's name and data, or null when nothing needs telling
 */
export function toBoardsEvent(file) {
  const [boardId, name, ...rest] = file.split('/');
  if (!name || rest.length > 0 || name.startsWith('.')) return null;
  if (name === 'board.json') return { name: 'board', data: boardId };
  if (name.endsWith('.html')) {
    return { name: 'reload', data: `/${boardId}/${name.slice(0, -5)}` };
  }
  return /\.(css|svg|png)$/.test(name)
    ? { name: 'reload', data: `/${boardId}` }
    : null;
}

/**
 * Turns a change under the comments folder into the address whose comments changed.
 *
 * @param commentsDir - The boards' comments folder, `.comments/mockups/`
 * @param file - The changed file's path inside it, with `/` separators
 * @returns `/<board>/<frame>` or `/<board>`, or null for any other file
 */
export function toCommentsAddress(commentsDir, file) {
  return addressOfCommentsFile(
    join(commentsDir, ...file.split('/')),
    boardsFolder(commentsDir),
  );
}

// ---- Helpers ----------------------------------------------------------------

const HEARTBEAT_MS = 30_000;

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
