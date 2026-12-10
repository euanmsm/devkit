// ============================================================================
// Popover
// ============================================================================
//
// The one popover over the canvas, pinned to a canvas point and following it
// as the camera moves.

import { canvas } from './canvas.js';

/**
 * Opens a popover at a canvas point, closing any other.
 *
 * @param at - The canvas point it hangs from
 * @param html - Its inner HTML
 * @returns The popover element
 */
export function openPopover(at, html) {
  closePopover();
  const pop = document.createElement('div');
  pop.className = 'cv-chrome cv-pop';
  pop.innerHTML = html;
  canvas.viewport.append(pop);
  anchor = at;
  placePopover();
  canvas.viewport.addEventListener('camera', placePopover);
  return pop;
}

/**
 * Closes the popover, if one is open.
 */
export function closePopover() {
  canvas.viewport.querySelector('.cv-pop')?.remove();
  canvas.viewport.removeEventListener('camera', placePopover);
  anchor = null;
}

/**
 * Tells whether a popover is open.
 *
 * @returns True when one is open
 */
export function popoverOpen() {
  return anchor !== null;
}

// ---- Helpers ----------------------------------------------------------------

const OFFSET = 16;
let anchor = null;

/**
 * Moves the popover beside its canvas point, kept inside the window.
 */
function placePopover() {
  const pop = canvas.viewport.querySelector('.cv-pop');
  if (!pop || !anchor) return;
  const { x, y, zoom } = canvas.camera;
  const view = canvas.viewport.getBoundingClientRect();
  const left = view.width / 2 + (anchor.x - x) * zoom + OFFSET;
  const top = view.height / 2 + (anchor.y - y) * zoom - OFFSET;
  pop.style.left = `${Math.max(8, Math.min(left, view.width - pop.offsetWidth - 8))}px`;
  pop.style.top = `${Math.max(8, Math.min(top, view.height - pop.offsetHeight - 8))}px`;
}
