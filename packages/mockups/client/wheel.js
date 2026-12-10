// ============================================================================
// Wheel
// ============================================================================
//
// Reads a wheel event as a canvas zoom, a canvas pan or a page scroll, for the
// mouse or the trackpad input mode, and adds up the moves made between frames.

/**
 * Reads what a wheel event asks for.
 *
 * @param event - The wheel event, or anything with its delta and key fields
 * @param state - Whether space is held, the input mode, and the window's size for page deltas
 * @returns A zoom with its factor, or a pan or scroll with its distance in pixels
 */
export function readWheel(event, { spaceHeld, mode = 'mouse', page }) {
  const { dx, dy } = inPixels(event, page);
  if (mode === 'trackpad') return readTrackpad(event, spaceHeld, { dx, dy });
  if (event.ctrlKey || event.metaKey || spaceHeld) return zoomBy(dy || dx);
  return { kind: 'scroll', dx, dy };
}

/**
 * Adds a pan or zoom to the moves waiting for the next frame.
 *
 * @param sum - The moves so far, or null
 * @param move - A pan with `dx` and `dy`, or a zoom with its `factor` and `point`
 * @returns The moves with this one added
 */
export function addMove(sum, move) {
  const total = sum ?? { dx: 0, dy: 0, factor: 1, point: null };
  if (move.kind === 'zoom')
    return { ...total, factor: total.factor * move.factor, point: move.point };
  return { ...total, dx: total.dx + move.dx, dy: total.dy + move.dy };
}

// ---- Helpers ----------------------------------------------------------------

const LINE = 1;
const PAGE = 2;
const LINE_PIXELS = 40;
const MAX_STEP = 60;
const ZOOM_SPEED = 0.008;
const PINCH_SPEED = 0.01;

/**
 * Turns a wheel's deltas into pixels, whatever unit they came in.
 *
 * @param event - The wheel event
 * @param page - The window's width and height, the size of one page
 * @returns The deltas in pixels
 */
function inPixels(event, page) {
  if (event.deltaMode === PAGE) {
    return {
      dx: event.deltaX * (page?.width ?? 1),
      dy: event.deltaY * (page?.height ?? 1),
    };
  }
  const scale = event.deltaMode === LINE ? LINE_PIXELS : 1;
  return { dx: event.deltaX * scale, dy: event.deltaY * scale };
}

/**
 * Reads a trackpad wheel: a pinch zooms smoothly, a held key zooms, and two fingers pan.
 *
 * @param event - The wheel event's keys
 * @param spaceHeld - Whether space is held
 * @param delta - The deltas in pixels
 * @returns The zoom or pan
 */
function readTrackpad(event, spaceHeld, { dx, dy }) {
  if (event.ctrlKey) return zoomBy(dy || dx, PINCH_SPEED);
  if (event.metaKey || spaceHeld) return zoomBy(dy || dx);
  if (event.shiftKey) {
    return { kind: 'pan', dx: Math.abs(dx) > Math.abs(dy) ? dx : dy, dy: 0 };
  }
  return { kind: 'pan', dx, dy };
}

/**
 * Builds a zoom for a wheel's distance.
 *
 * @param distance - The distance in window pixels
 * @param speed - How far one pixel zooms
 * @returns The zoom with its factor
 */
function zoomBy(distance, speed = ZOOM_SPEED) {
  const step = Math.max(-MAX_STEP, Math.min(MAX_STEP, distance));
  return { kind: 'zoom', factor: Math.exp(-step * speed) };
}
