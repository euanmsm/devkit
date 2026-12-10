// ============================================================================
// Overlay Space
// ============================================================================
//
// Tells the board canvas when space goes down or up inside a canvas frame, so
// holding it pans the canvas over a live page too.

import { tellCanvas } from './chrome.js';
import { isTextField, overlay } from './shared.js';

/**
 * Starts telling the canvas when space is held inside the frame.
 */
export function listenForCanvasSpace() {
  window.addEventListener('keydown', onSpace);
  window.addEventListener('keyup', onSpace);
  window.addEventListener('blur', () => (overlay.spaceHeld = false));
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Sends space going down or up to the canvas, outside the page's text fields.
 *
 * @param event - The key down or up
 */
function onSpace(event) {
  if (event.code !== 'Space' || !overlay.onCanvas) return;
  if (isTextField(event.target)) return;
  event.preventDefault();
  if (event.repeat) return;
  overlay.spaceHeld = event.type === 'keydown';
  tellCanvas({ type: 'space', held: overlay.spaceHeld });
}
