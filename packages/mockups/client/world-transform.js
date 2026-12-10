// ============================================================================
// World Transform
// ============================================================================
//
// Moves and scales a world element so a camera looks at it through a window,
// and sets the scales its strokes and section headings read.

const HEADING_SCALE_LIMIT = 2.5;
const zoomShown = new WeakMap();

/**
 * Shows a world element as a camera sees it.
 *
 * @param world - The element holding the board
 * @param camera - The camera
 * @param viewport - The window's width and height
 */
export function moveWorld(world, camera, viewport) {
  const { x, y, zoom } = camera;
  const left = viewport.width / 2 - x * zoom;
  const top = viewport.height / 2 - y * zoom;
  world.style.transform = `translate(${left}px, ${top}px) scale(${zoom})`;
  if (zoomShown.get(world) === zoom) return;
  zoomShown.set(world, zoom);
  world.style.setProperty('--inv', String(1 / zoom));
  world.style.setProperty(
    '--heading-scale',
    String(Math.min(1 / zoom, HEADING_SCALE_LIMIT)),
  );
}
