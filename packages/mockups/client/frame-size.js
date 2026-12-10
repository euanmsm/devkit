// ============================================================================
// Frame Size
// ============================================================================
//
// A frame's size on the canvas. A page frame is a fixed window, its page
// scrolling inside it. A `fit` frame takes its content's size.

/** The width of a page frame that sets none. */
export const DESKTOP_WIDTH = 1440;

/** The height of a page frame that sets none. */
export const DESKTOP_HEIGHT = 900;

/** The size a `fit` frame takes before its content has reported one. */
export const FIT_START = { width: 480, height: 320 };

/**
 * Works out a frame's size in canvas pixels.
 *
 * @param frame - The frame from `board.json`
 * @param measured - The size a `fit` frame's content reported, if any
 * @returns The width and height
 */
export function frameSize(frame, measured) {
  if (isFitFrame(frame)) return { ...FIT_START, ...measured };
  return {
    width: frame.width ?? DESKTOP_WIDTH,
    height: frame.height ?? DESKTOP_HEIGHT,
  };
}

/**
 * Tells whether a frame shrinks to its content.
 *
 * @param frame - The frame from `board.json`
 * @returns True for a `fit` frame
 */
export function isFitFrame(frame) {
  return frame.width === 'fit';
}
