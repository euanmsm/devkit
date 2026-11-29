// ============================================================================
// Bar Buttons
// ============================================================================
//
// The two toolbar buttons other overlay modules update: the open comment count
// on Comments, and the pressed look of + Comment while pick mode is on.

import { overlay } from './state.js';

/**
 * Shows the current count of open comments on the toolbar.
 */
export function updateCount() {
  const count = overlay.root.querySelector('.mk-count');
  if (count) count.textContent = String(countOpen());
}

/**
 * Marks the + Comment button as pressed or not.
 *
 * @param pressed - Whether pick mode is on
 */
export function setCommentButtonPressed(pressed) {
  overlay.root
    .querySelector('.mk-comment-btn')
    ?.setAttribute('aria-pressed', String(pressed));
}

/**
 * Counts this state's open comments.
 *
 * @returns The number of open comments
 */
export function countOpen() {
  return overlay.comments.filter((c) => c.status === 'open').length;
}
