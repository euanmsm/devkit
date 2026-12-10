// ============================================================================
// Route
// ============================================================================
//
// Reads and writes the address: `/` the index, `/<board>` its canvas with
// `?x=&y=&zoom=&frame=`, and `/<board>/<frame>` that frame full screen.

/**
 * Reads which page an address shows.
 *
 * @param pathname - The address's path
 * @returns The board and frame ids, each null when the address names none
 */
export function readRoute(pathname) {
  const [board = null, frame = null] = pathname
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent);
  return { board, frame };
}

/**
 * Reads the canvas view a board address carries.
 *
 * @param search - The address's query string
 * @returns The camera when x, y and zoom are all numbers, the selected frame, and whether to fit
 */
export function readView(search) {
  const query = new URLSearchParams(search);
  const [x, y, zoom] = ['x', 'y', 'zoom'].map((key) =>
    Number.parseFloat(query.get(key) ?? ''),
  );
  const complete = [x, y, zoom].every(Number.isFinite) && zoom > 0;
  return {
    camera: complete ? { x, y, zoom } : null,
    frame: query.get('frame'),
    fit: query.has('fit'),
  };
}

/**
 * Builds a board's canvas address for a view.
 *
 * @param board - The board's id
 * @param view - The camera, and the selected frame's id or null
 * @returns The address
 */
export function viewAddress(board, { camera, frame }) {
  const query = new URLSearchParams({
    x: String(Math.round(camera.x)),
    y: String(Math.round(camera.y)),
    zoom: String(Number(camera.zoom.toFixed(3))),
  });
  if (frame) query.set('frame', frame);
  return `/${encodeURIComponent(board)}?${query}`;
}

/**
 * Builds the address of a frame full screen.
 *
 * @param board - The board's id
 * @param frame - The frame's id
 * @returns The address
 */
export function frameAddress(board, frame) {
  return `/${encodeURIComponent(board)}/${encodeURIComponent(frame)}`;
}
