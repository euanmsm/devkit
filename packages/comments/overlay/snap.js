// ============================================================================
// Bar Snapping
// ============================================================================
//
// The maths behind moving the comment bar, kept free of the DOM: which edge or
// corner a drop is nearest, when a press has moved far enough to be a drag,
// the next side or corner in turn, where a menu opens beside the bar, and how
// far popovers keep clear of it.

/** The window edges the bar can sit on, clockwise from the bottom. */
export const SIDES = ['bottom', 'left', 'top', 'right'];

/** The window corners the minimised dot can sit in, clockwise from bottom right. */
export const CORNERS = ['bottom-right', 'bottom-left', 'top-left', 'top-right'];

/** How far, in pixels, a press moves before it counts as a drag. */
export const DRAG_THRESHOLD = 5;

/**
 * Finds the window edge nearest a point.
 *
 * @param point - The point, `{ x, y }` in window pixels
 * @param view - The window's size, `{ width, height }`
 * @returns "top", "right", "bottom" or "left", the bottom winning a tie
 */
export function nearestEdge({ x, y }, { width, height }) {
  const distances = {
    bottom: height - y,
    left: x,
    top: y,
    right: width - x,
  };
  return SIDES.reduce((best, side) =>
    distances[side] < distances[best] ? side : best,
  );
}

/**
 * Finds the window corner nearest a point.
 *
 * @param point - The point, `{ x, y }` in window pixels
 * @param view - The window's size, `{ width, height }`
 * @returns The corner, such as "bottom-right", bottom and right winning a tie
 */
export function nearestCorner({ x, y }, { width, height }) {
  const vertical = y < height / 2 ? 'top' : 'bottom';
  const horizontal = x < width / 2 ? 'left' : 'right';
  return `${vertical}-${horizontal}`;
}

/**
 * Tells whether a press has moved far enough from where it started to be a drag.
 *
 * @param start - Where the press started, `{ x, y }`
 * @param now - Where the pointer is now, `{ x, y }`
 * @param threshold - The distance, in pixels, that makes a drag
 * @returns True once the pointer is at least the threshold away
 */
export function isDrag(start, now, threshold = DRAG_THRESHOLD) {
  return Math.hypot(now.x - start.x, now.y - start.y) >= threshold;
}

/**
 * Reads a saved side, treating anything unknown as the bottom.
 *
 * @param side - The saved side
 * @returns One of the sides
 */
export function knownSide(side) {
  return SIDES.includes(side) ? side : 'bottom';
}

/**
 * Reads a saved corner, treating anything unknown as bottom right.
 *
 * @param corner - The saved corner
 * @returns One of the corners
 */
export function knownCorner(corner) {
  return CORNERS.includes(corner) ? corner : 'bottom-right';
}

/**
 * Finds the side after one, clockwise.
 *
 * @param side - The current side
 * @returns The next side, back to the bottom after the right
 */
export function nextSide(side) {
  return SIDES[(SIDES.indexOf(knownSide(side)) + 1) % SIDES.length];
}

/**
 * Finds the corner after one, clockwise.
 *
 * @param corner - The current corner
 * @returns The next corner, back to bottom right after top right
 */
export function nextCorner(corner) {
  return CORNERS[(CORNERS.indexOf(knownCorner(corner)) + 1) % CORNERS.length];
}

/**
 * Places a menu beside its button on the bar, opening away from the bar's edge
 * and kept inside the window.
 *
 * @param side - The bar's side
 * @param anchor - The button's rectangle, `{ left, top, right, bottom }`
 * @param menu - The menu's size, `{ width, height }`
 * @param view - The window's size, `{ width, height }`
 * @param gap - The space between the bar and the menu, and the window margin
 * @returns The menu's `{ left, top }` in window pixels
 */
export function menuSpot(side, anchor, menu, view, gap = 8) {
  const across = {
    bottom: { left: anchor.left, top: anchor.top - gap - menu.height },
    top: { left: anchor.left, top: anchor.bottom + gap },
    left: { left: anchor.right + gap, top: anchor.top },
    right: { left: anchor.left - gap - menu.width, top: anchor.top },
  }[knownSide(side)];
  return {
    left: clamp(across.left, gap, view.width - menu.width - gap),
    top: clamp(across.top, gap, view.height - menu.height - gap),
  };
}

/**
 * Works out how far popovers keep from each window edge, leaving room for the bar.
 *
 * @param side - The bar's side, or null when no bar shows
 * @param bar - The bar's rectangle, `{ left, top, right, bottom }`, when it shows
 * @param view - The window's size, `{ width, height }`
 * @param gap - The margin kept from every edge and from the bar
 * @returns The `{ top, right, bottom, left }` margins
 */
export function clearInsets(side, bar, view, gap = 8) {
  const insets = { top: gap, right: gap, bottom: gap, left: gap };
  if (!side || !bar) return insets;
  if (side === 'bottom') insets.bottom = view.height - bar.top + gap;
  if (side === 'top') insets.top = bar.bottom + gap;
  if (side === 'left') insets.left = bar.right + gap;
  if (side === 'right') insets.right = view.width - bar.left + gap;
  return insets;
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Keeps a number between a low and high bound, the low one winning when they cross.
 *
 * @param value - The number
 * @param low - The smallest it may be
 * @param high - The largest it may be
 * @returns The number, moved inside the bounds
 */
function clamp(value, low, high) {
  return Math.max(low, Math.min(value, high));
}
