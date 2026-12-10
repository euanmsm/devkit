// ============================================================================
// Live Reload
// ============================================================================
//
// Watches the boards, shells and component styles, and sends server-sent
// events on the comments package's stream: `reload` with the address whose
// frames change, `board` with the board id when its `board.json` changes, and
// `comments` with the address when a comments file changes.

import { existsSync, watch } from 'node:fs';
import { sep } from 'node:path';
import { sendEvent, writeToClients } from '@euanmsm/comments/server';

/**
 * Watches the source folders and keeps open streams alive.
 *
 * @param folders - The boards and shells folders, and the components folder when the repo has CSS modules
 */
export function startLiveReload({ boardsDir, shellsDir, componentsDir }) {
  watchFolder(boardsDir, (file) => {
    const event = toBoardsEvent(file);
    if (event) sendEvent(event.name, event.data);
  });
  watchFolder(shellsDir, (file) => {
    if (file.endsWith('.html')) sendEvent('reload', '');
  });
  if (componentsDir) {
    watchFolder(componentsDir, (file) => {
      if (file.endsWith('.css')) sendEvent('reload', '');
    });
  }
  setInterval(() => writeToClients(': ping\n\n'), HEARTBEAT_MS).unref();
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
  if (name === `board${COMMENTS_SUFFIX}`) {
    return { name: 'comments', data: `/${boardId}` };
  }
  if (name.endsWith(COMMENTS_SUFFIX)) {
    const frameId = name.slice(0, -COMMENTS_SUFFIX.length);
    return { name: 'comments', data: `/${boardId}/${frameId}` };
  }
  if (name.endsWith('.html')) {
    return { name: 'reload', data: `/${boardId}/${name.slice(0, -5)}` };
  }
  return /\.(css|svg|png)$/.test(name)
    ? { name: 'reload', data: `/${boardId}` }
    : null;
}

// ---- Helpers ----------------------------------------------------------------

const HEARTBEAT_MS = 30_000;
const COMMENTS_SUFFIX = '.comments.json';

/**
 * Watches one folder and everything under it.
 *
 * @param dir - The folder to watch
 * @param onChange - Called with each changed file's path inside the folder
 */
function watchFolder(dir, onChange) {
  if (!existsSync(dir)) {
    console.warn(`Not watching ${dir}, it does not exist`);
    return;
  }
  watch(dir, { recursive: true }, (_type, file) => {
    if (file) onChange(String(file).split(sep).join('/'));
  });
}
