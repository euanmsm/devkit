// ============================================================================
// Zoom
// ============================================================================
//
// The canvas's zoom steps and set zooms: in, out, 100%, the whole board and
// the selected frame.

import { zoomAbout } from './camera.js';
import { canvas } from './canvas.js';
import { frameExtent } from './layout.js';
import { flyTo, setCamera, viewportSize } from './viewport.js';

/**
 * Zooms in one step about the window's middle.
 */
export function zoomIn() {
  zoomByStep(STEP);
}

/**
 * Zooms out one step about the window's middle.
 */
export function zoomOut() {
  zoomByStep(1 / STEP);
}

/**
 * Zooms to 100% about the window's middle.
 */
export function zoomToActualSize() {
  setCamera({ ...canvas.camera, zoom: 1 });
}

/**
 * Fits the whole board in the window.
 */
export function fitBoard() {
  flyTo(canvas.layout.bounds);
}

/**
 * Fits the selected frame in the window, or the board when no frame is selected.
 */
export function fitSelectedFrame() {
  const id = canvas.selected?.kind === 'frame' ? canvas.selected.id : null;
  if (!id) {
    fitBoard();
    return;
  }
  zoomToFrame(id);
}

/**
 * Fills the free part of the window with a frame, its label and its notes, up to 200%.
 *
 * @param id - The frame's id
 */
export function zoomToFrame(id) {
  flyToFrame(id, { maxZoom: 2 });
}

/**
 * Flies to a frame with its label above and its notes below.
 *
 * @param id - The frame's id
 * @param options - The zoom it never goes past, and whether to jump there at once
 */
export function flyToFrame(id, { maxZoom = 1, instant = false } = {}) {
  const rect = frameExtent(canvas.layout, id);
  if (rect) flyTo(rect, { maxZoom, instant });
}

// ---- Helpers ----------------------------------------------------------------

const STEP = 1.25;

/**
 * Zooms by a factor about the window's middle.
 *
 * @param factor - Above 1 zooms in, below 1 zooms out
 */
function zoomByStep(factor) {
  const size = viewportSize();
  const point = { x: size.width / 2, y: size.height / 2 };
  setCamera(zoomAbout(canvas.camera, size, { factor, point }));
}
