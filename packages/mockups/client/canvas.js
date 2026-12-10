// ============================================================================
// Canvas
// ============================================================================
//
// What every board page module shares: the board, its layout, the camera,
// the selection, the entered frame, comment mode and the page's main elements.

/** The board page's shared values. */
export const canvas = {
  /** The open board's id. */
  boardId: '',
  /** The board from the API, with its open comment counts. */
  board: null,
  /** Each fit frame's reported size by id. */
  sizes: new Map(),
  /** The ids of the frames whose pages have loaded. */
  loaded: new Set(),
  /** Each frame's open comment count by id, as its overlay last reported. */
  openCounts: new Map(),
  /** The board's notes, left on empty canvas in comment mode. */
  boardNotes: [],
  /** Whether resolved comments show, from the saved options. */
  showResolved: true,
  /** The board's layout, from `layoutBoard`. */
  layout: null,
  /** The canvas point at the window's middle, and the zoom. */
  camera: { x: 0, y: 0, zoom: 1 },
  /** The selected item's kind and id, or null. */
  selected: null,
  /** The frame entered to use its page live, or null. */
  entered: null,
  /** Whether comment mode is on. */
  commenting: false,
  /** The frame shown full screen, or null on the canvas. */
  fullScreen: null,
  /** The window element the canvas is seen through. */
  viewport: null,
  /** The element holding everything on the canvas, moved by the camera. */
  world: null,
};

/**
 * Finds a frame on the open board.
 *
 * @param id - The frame's id
 * @returns The frame, or undefined
 */
export function findFrame(id) {
  return canvas.board?.frames.find((frame) => frame.id === id);
}

/**
 * Reads a frame's open comment count, its overlay's latest word over the API's.
 *
 * @param id - The frame's id
 * @returns The count
 */
export function openCountOf(id) {
  return canvas.openCounts.get(id) ?? canvas.board?.open?.frames?.[id] ?? 0;
}
