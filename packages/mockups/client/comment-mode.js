// ============================================================================
// Comment Mode
// ============================================================================
//
// Comment mode on the canvas and in full screen: frames take clicks so their
// overlays can pick an element, and empty canvas takes a board note.

import { canvas } from './canvas.js';
import { tellEveryFrame } from './frame-messages.js';

/**
 * Turns comment mode on or off everywhere, when it isn't already.
 *
 * @param on - Whether comment mode should be on
 */
export function setCommentMode(on) {
  if (canvas.commenting === on) return;
  canvas.commenting = on;
  document.documentElement.toggleAttribute('data-commenting', on);
  for (const button of document.querySelectorAll('[data-act="comment"]'))
    button.setAttribute('aria-pressed', String(on));
  tellEveryFrame({ type: 'comment-mode', on });
}

/**
 * Turns comment mode on when off, and off when on.
 */
export function toggleCommentMode() {
  setCommentMode(!canvas.commenting);
}
