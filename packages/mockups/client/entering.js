// ============================================================================
// Entering
// ============================================================================
//
// The one frame entered on the canvas: its page takes clicks, scrolls and
// keys like a browser window, until Esc or a click elsewhere leaves it.

import { canvas } from './canvas.js';
import { itemElement } from './scene.js';

/**
 * Enters a frame once a single click is sure not to be the start of a double-click.
 *
 * @param id - The frame's id
 */
export function enterAfterClick(id) {
  cancelEntering();
  pending = setTimeout(() => enterFrame(id), DOUBLE_CLICK_MS);
}

/**
 * Drops an enter still waiting on the double-click window.
 */
export function cancelEntering() {
  clearTimeout(pending);
}

/**
 * Makes a frame's page live on the canvas, leaving any other frame first.
 *
 * @param id - The frame's id
 */
export function enterFrame(id) {
  if (canvas.entered === id) return;
  leaveFrame();
  canvas.entered = id;
  showEntered();
}

/**
 * Turns the entered frame back into a picture, taking focus out of its page.
 */
export function leaveFrame() {
  cancelEntering();
  if (!canvas.entered) return;
  const iframe = enteredElement()?.querySelector('iframe');
  if (iframe && document.activeElement === iframe) iframe.blur();
  canvas.entered = null;
  showEntered();
}

/**
 * Marks the entered frame on the canvas, after a redraw too.
 */
export function showEntered() {
  for (const el of canvas.world.querySelectorAll('[data-entered]'))
    el.removeAttribute('data-entered');
  enteredElement()?.setAttribute('data-entered', '');
}

// ---- Helpers ----------------------------------------------------------------

const DOUBLE_CLICK_MS = 300;
let pending = 0;

/**
 * Finds the entered frame's element.
 *
 * @returns The element, or null when no frame is entered
 */
function enteredElement() {
  if (!canvas.entered) return null;
  return itemElement(canvas.world, { kind: 'frame', id: canvas.entered });
}
