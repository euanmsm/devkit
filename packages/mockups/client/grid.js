// ============================================================================
// Grid
// ============================================================================
//
// The board's dot grid, moved and scaled with the camera through custom
// properties on the viewport.

const GRID_STEP = 24;
const MIN_SPACING = 12;
const zoomShown = new WeakMap();

/**
 * Lines the viewport's dot grid up with the board as a camera sees it.
 *
 * @param element - The viewport element drawing the dots
 * @param camera - The camera
 * @param viewport - The window's width and height
 */
export function moveGrid(element, camera, viewport) {
  const grid = gridFor(camera, viewport);
  element.style.setProperty('--grid-x', `${grid.x}px`);
  element.style.setProperty('--grid-y', `${grid.y}px`);
  if (zoomShown.get(element) === camera.zoom) return;
  zoomShown.set(element, camera.zoom);
  element.style.setProperty('--grid-size', `${grid.size}px`);
  element.style.setProperty('--grid-ink', `${grid.ink}%`);
}

/**
 * Picks the dot spacing, offset and strength on screen for a camera.
 *
 * @param camera - The camera
 * @param viewport - The window's width and height
 * @returns The spacing, the offset of the first tile and the dot ink as a percent
 */
export function gridFor(camera, viewport) {
  const { x, y, zoom } = camera;
  const size = gridSpacing(zoom);
  return {
    size,
    x: wrap(viewport.width / 2 - x * zoom, size),
    y: wrap(viewport.height / 2 - y * zoom, size),
    ink: dotInk(size),
  };
}

// ---- Helpers ----------------------------------------------------------------

const FULL_INK = 14;

/**
 * Finds the on-screen gap between dots, doubling the canvas step until it reads.
 *
 * @param zoom - The camera's zoom
 * @returns The gap in screen pixels
 */
function gridSpacing(zoom) {
  let step = GRID_STEP;
  while (step * zoom < MIN_SPACING) step *= 2;
  return step * zoom;
}

/**
 * Wraps a translate into one tile of the grid.
 *
 * @param offset - The world's translate on one axis
 * @param size - The on-screen gap between dots
 * @returns The offset within one tile
 */
function wrap(offset, size) {
  return ((offset % size) + size) % size;
}

/**
 * Fades dots as they crowd towards the smallest gap.
 *
 * @param size - The on-screen gap between dots
 * @returns The dot ink as a percent
 */
function dotInk(size) {
  const crowding = Math.min(1, (size - MIN_SPACING) / MIN_SPACING);
  return FULL_INK * (0.5 + 0.5 * crowding);
}
