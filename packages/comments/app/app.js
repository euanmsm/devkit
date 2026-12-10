// ============================================================================
// Page Comments
// ============================================================================
//
// Puts the comment overlay on an app in its dev server, as
// `@euanmsm/comments/app`. Each page keeps its own comments at the address
// the app's `resolvePage` gives it, such as a route pattern, and the overlay
// follows every page move. Call it in development only.

import '../overlay/overlay.css';
import {
  hideOverlay,
  showAddress,
  startEmbeddedOverlay,
} from '../overlay/embed.js';
import { followPages } from './follow-pages.js';

/**
 * Shows the current page's comments, and switches page on every move.
 *
 * @param setup - `resolvePage(pathname)`, giving the page's `{ address, file }` or null to hide the overlay; the element the app renders into, when not `#root`; and the app's own navigation event names
 * @returns A function that stops following page moves
 */
export function startPageComments({
  resolvePage,
  appRoot = document.getElementById('root'),
  navigationEvents = [],
}) {
  return followPages({
    navigationEvents,
    onChange: (pathname) =>
      void showCommentsFor(pathname, resolvePage, appRoot),
  });
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Switches the overlay to the page at a path, or hides it where there is none.
 *
 * @param pathname - The path, such as `/classes/1`
 * @param resolvePage - Finds the page's address and file
 * @param appRoot - The element the app renders into
 */
async function showCommentsFor(pathname, resolvePage, appRoot) {
  const page = resolvePage(pathname);
  if (!page) {
    hideOverlay();
    return;
  }
  await startEmbeddedOverlay({
    noun: 'page',
    listCommand: 'npm run comments',
    appRoot,
  });
  await showAddress(page.address, page.file ? { file: page.file } : {});
}
