// ============================================================================
// Overlay Scroll By
// ============================================================================
//
// Scrolls the page for a wheel the canvas caught over a frame that is not
// entered, and finds what a wheel at a point would scroll.

/**
 * Scrolls whatever a wheel at a point would scroll.
 *
 * @param scroll - The distance in pixels, `dx` and `dy`, and the point `x`, `y` in the page's window
 */
export function scrollPageBy({ dx, dy, x, y }) {
  const scroller = scrollerAt({ x, y }, dx, dy) ?? pageScroller();
  scroller.scrollBy({ left: dx, top: dy, behavior: 'instant' });
}

/**
 * Finds the nearest element round a point that can still scroll the way asked, the page included.
 *
 * @param point - The point `x`, `y` in the page's window
 * @param dx - The sideways distance
 * @param dy - The downward distance
 * @returns The scroller, or null when nothing there has room to scroll that way
 */
export function scrollerAt({ x, y }, dx, dy) {
  const page = pageScroller();
  for (
    let node = document.elementFromPoint(x, y);
    node && node !== page;
    node = node.parentElement
  ) {
    if (canScroll(node, dx, dy, SCROLLS)) return node;
  }
  return canScroll(page, dx, dy, PAGE_SCROLLS) ? page : null;
}

/**
 * Tells whether a scroll box has room left to move the way asked, on each axis.
 *
 * @param box - The box's scroll position, client size and scroll size
 * @param dx - The sideways distance
 * @param dy - The downward distance
 * @returns Whether it can move across and whether it can move down or up
 */
export function roomToScroll(box, dx, dy) {
  return {
    across:
      (dx > 0 && box.scrollLeft + box.clientWidth < box.scrollWidth - 1) ||
      (dx < 0 && box.scrollLeft >= 1),
    down:
      (dy > 0 && box.scrollTop + box.clientHeight < box.scrollHeight - 1) ||
      (dy < 0 && box.scrollTop >= 1),
  };
}

// ---- Helpers ----------------------------------------------------------------

// An element scrolls only with an auto or scroll overflow, the page unless it hides its overflow.
const SCROLLS = /auto|scroll|overlay/;
const PAGE_SCROLLS = /^(?!hidden|clip)/;

/**
 * Reads the element that scrolls the whole page.
 *
 * @returns The page's scroller
 */
function pageScroller() {
  return document.scrollingElement ?? document.documentElement;
}

/**
 * Tells whether an element scrolls, with room left the way asked.
 *
 * @param el - The element
 * @param dx - The sideways distance
 * @param dy - The downward distance
 * @param overflows - Matches the overflow values that let it scroll
 * @returns True when it can move by some of the distance
 */
function canScroll(el, dx, dy, overflows) {
  const style = getComputedStyle(el);
  const room = roomToScroll(el, dx, dy);
  return (
    (overflows.test(style.overflowX) && room.across) ||
    (overflows.test(style.overflowY) && room.down)
  );
}
