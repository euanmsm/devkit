// ============================================================================
// Camera
// ============================================================================
//
// The maths of looking at the canvas. A camera is the canvas point at the
// middle of the window, `x` and `y`, and the `zoom`.

/** The furthest out the canvas zooms. */
export const MIN_ZOOM = 0.02;

/** The furthest in the canvas zooms. */
export const MAX_ZOOM = 4;

/**
 * Turns a point in the window into a point on the canvas.
 *
 * @param camera - The camera
 * @param viewport - The window's width and height
 * @param point - The point in window pixels
 * @returns The point in canvas pixels
 */
export function toCanvas(camera, viewport, point) {
  return {
    x: camera.x + (point.x - viewport.width / 2) / camera.zoom,
    y: camera.y + (point.y - viewport.height / 2) / camera.zoom,
  };
}

/**
 * Zooms by a factor, keeping one window point over the same canvas point.
 *
 * @param camera - The camera
 * @param viewport - The window's width and height
 * @param change - The factor and the window point to zoom about
 * @returns The new camera
 */
export function zoomAbout(camera, viewport, { factor, point }) {
  const zoom = clampZoom(camera.zoom * factor);
  const anchor = toCanvas(camera, viewport, point);
  return {
    zoom,
    x: anchor.x - (point.x - viewport.width / 2) / zoom,
    y: anchor.y - (point.y - viewport.height / 2) / zoom,
  };
}

/**
 * Moves the camera by a distance in window pixels.
 *
 * @param camera - The camera
 * @param dx - Pixels to move the canvas right
 * @param dy - Pixels to move the canvas down
 * @returns The new camera
 */
export function panBy(camera, dx, dy) {
  return {
    ...camera,
    x: camera.x - dx / camera.zoom,
    y: camera.y - dy / camera.zoom,
  };
}

/**
 * Frames a canvas rect in the window with a margin round it.
 *
 * @param rect - The canvas rect to show
 * @param viewport - The window's width and height, less any inset such as the header
 * @param options - The margin in window pixels, and the zoom it never goes past
 * @returns The camera
 */
export function fitRect(rect, viewport, { margin = 64, maxZoom = 1 } = {}) {
  const across = (viewport.width - margin * 2) / Math.max(rect.width, 1);
  const down = (viewport.height - margin * 2) / Math.max(rect.height, 1);
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
    zoom: clampZoom(Math.min(across, down, maxZoom)),
  };
}

/**
 * Keeps a zoom inside the canvas's limits.
 *
 * @param zoom - Any zoom
 * @returns The zoom, clamped
 */
export function clampZoom(zoom) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}
