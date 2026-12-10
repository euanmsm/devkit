// ============================================================================
// Overlay Chrome
// ============================================================================
//
// Tells the chrome around the overlay what changed: the embedded bar's count
// and + Comment button, or the board canvas when the overlay runs in a frame.

import { overlay } from './shared.js';

/**
 * Shows the current count of open comments on the bar, or tells the canvas.
 */
export function showOpenCount() {
  const open = countOpen();
  const count = overlay.root?.querySelector('.mk-count');
  if (count) count.textContent = String(open);
  tellCanvas({ type: 'comments', open });
}

/**
 * Shows whether pick mode is on, on the + Comment button or to the canvas.
 *
 * @param on - Whether pick mode is on
 */
export function showCommentMode(on) {
  overlay.root
    ?.querySelector('.mk-comment-btn')
    ?.setAttribute('aria-pressed', String(on));
  tellCanvas({ type: 'comment-mode', on });
}

/**
 * Counts the open comments at this address.
 *
 * @returns The number of open comments
 */
export function countOpen() {
  return overlay.comments.filter((c) => c.status === 'open').length;
}

/**
 * Posts a message to the board canvas, when the overlay runs inside a frame.
 *
 * @param message - The message
 */
export function tellCanvas(message) {
  if (!overlay.inFrame || window.parent === window) return;
  window.parent.postMessage(message, location.origin);
}
