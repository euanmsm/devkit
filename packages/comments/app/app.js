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
import { overlaySwitcher } from './switch-overlay.js';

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
  const switchTo = overlaySwitcher({
    start: () =>
      startEmbeddedOverlay({
        noun: 'page',
        listCommand: 'npm run comments',
        appRoot,
      }),
    show: showAddress,
    hide: hideOverlay,
  });
  return followPages({
    navigationEvents,
    onChange: (pathname) => void switchTo(findPlace(pathname, resolvePage)),
  });
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Finds the place the overlay shows for a path: the page's address and file.
 *
 * @param pathname - The path, such as `/classes/1`
 * @param resolvePage - Finds the page's address and file
 * @returns The address and the fields saved with each new comment, or null where the bar hides
 */
function findPlace(pathname, resolvePage) {
  const page = resolvePage(pathname);
  if (!page) return null;
  return {
    address: page.address,
    fields: page.file ? { file: page.file } : {},
  };
}
