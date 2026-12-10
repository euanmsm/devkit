// ============================================================================
// Ready
// ============================================================================
//
// Marks the page `data-ready="true"` on `<html>` once the board is in, every
// frame's page has loaded and every fit frame is sized, fitting the board
// first when the address asks.

import { canvas } from './canvas.js';
import { isFitFrame } from './frame-size.js';
import { flyTo } from './viewport.js';

/**
 * Asks for the board to be fitted to the window the moment it is ready.
 */
export function fitWhenReady() {
  fitPending = true;
}

/**
 * Marks the page ready when the board and every frame's page have loaded and every fit frame is sized.
 */
export function checkReady() {
  if (!canvas.board || canvas.fullScreen) return;
  if (!canvas.board.frames.every(isSettled)) return;
  if (fitPending) {
    fitPending = false;
    flyTo(canvas.layout.bounds, { instant: true });
  }
  markReady();
}

/**
 * Marks the page ready for a screenshot.
 */
export function markReady() {
  document.documentElement.dataset.ready = 'true';
}

// ---- Helpers ----------------------------------------------------------------

let fitPending = false;

/**
 * Tells whether a frame's page has loaded and, for a fit frame, reported its size.
 *
 * @param frame - The frame
 * @returns True once the frame shows at its final size
 */
function isSettled(frame) {
  if (!canvas.loaded.has(frame.id)) return false;
  return !isFitFrame(frame) || canvas.sizes.has(frame.id);
}
