// ============================================================================
// Wheel Moves
// ============================================================================
//
// Applies wheel and pinch pans and zooms once per screen refresh, adding up
// every one that arrives between two refreshes.

import { panBy, zoomAbout } from './camera.js';
import { canvas } from './canvas.js';
import { setCameraNow, stopFlight, viewportSize } from './viewport.js';
import { addMove } from './wheel.js';

/**
 * Queues a pan or zoom for the next screen refresh.
 *
 * @param move - A pan with its scroll distance, or a zoom with its factor and window point
 */
export function queueMove(move) {
  stopFlight();
  if (!pending) requestAnimationFrame(applyMoves);
  pending = addMove(pending, move);
}

// ---- Helpers ----------------------------------------------------------------

let pending = null;

/**
 * Moves the camera by every pan and zoom queued since the last refresh.
 */
function applyMoves() {
  const { dx, dy, factor, point } = pending;
  pending = null;
  let camera = panBy(canvas.camera, -dx, -dy);
  if (point) camera = zoomAbout(camera, viewportSize(), { factor, point });
  setCameraNow(camera);
}
