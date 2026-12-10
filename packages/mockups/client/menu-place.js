// ============================================================================
// Menu Place
// ============================================================================
//
// Puts a chrome menu beside the button that opened it, on the canvas side of
// the bar the button sits in, and inside the window.

/**
 * Places a menu next to its button, towards the canvas.
 *
 * @param menu - The menu, already in the page
 * @param button - The button that opened it
 */
export function placeMenu(menu, button) {
  const anchor = button.getBoundingClientRect();
  const side = barSide(button);
  if (side === 'top' || side === 'bottom') {
    menu.style.minWidth = `${anchor.width}px`;
  }
  const spot = SPOTS[side](anchor, menu);
  menu.style.left = `${keepInside(spot.left, innerWidth - menu.offsetWidth)}px`;
  menu.style.top = `${keepInside(spot.top, innerHeight - menu.offsetHeight)}px`;
}

// ---- Helpers ----------------------------------------------------------------

const GAP = 8;
const SPOTS = {
  bottom: (anchor, menu) => ({
    left: anchor.left,
    top: anchor.top - GAP - menu.offsetHeight,
  }),
  top: (anchor) => ({ left: anchor.left, top: anchor.bottom + GAP }),
  left: (anchor) => ({ left: anchor.right + GAP, top: anchor.top }),
  right: (anchor, menu) => ({
    left: anchor.left - GAP - menu.offsetWidth,
    top: anchor.top,
  }),
};

/**
 * Reads which window edge the button's bar sits on.
 *
 * @param button - A chrome button
 * @returns "top" in the header, the toolbar's side in a toolbar, else "bottom"
 */
function barSide(button) {
  if (button.closest('.cv-header')) return 'top';
  if (!button.closest('.cv-controls')) return 'bottom';
  return document.documentElement.dataset.toolbar ?? 'bottom';
}

/**
 * Keeps a menu's edge a gap away from the window's edges.
 *
 * @param value - The wanted position
 * @param max - The furthest position that still fits
 * @returns The position, moved inside
 */
function keepInside(value, max) {
  return Math.max(GAP, Math.min(value, max - GAP));
}
