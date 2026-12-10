// ============================================================================
// Overlay Chrome
// ============================================================================
//
// Tells the chrome around the overlay what changed: the embedded bar's count,
// its minimised dot and + Comment button, or the board canvas when the
// overlay runs in a frame.

import { overlay } from './shared.js';

/**
 * Shows the current count of open comments on the bar, or tells the canvas.
 */
export function showOpenCount() {
  const open = countOpen();
  overlay.root?.querySelectorAll('.mk-count').forEach((count) => {
    count.textContent = String(open);
  });
  const dot = overlay.root?.querySelector('.mk-mini');
  if (dot) {
    dot.querySelector('.mk-count').hidden = !open;
    dot.setAttribute('aria-label', miniLabel(open));
  }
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
 * Names the bar's minimised dot for screen readers, with the open count.
 *
 * @param open - The number of open comments
 * @returns The dot's label
 */
export function miniLabel(open) {
  return `Show the comment bar, ${open} open`;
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
