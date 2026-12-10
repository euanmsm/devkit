// ============================================================================
// Bar Placement
// ============================================================================
//
// Where things anchored to the embedded bar go, wherever it sits: a menu
// opening away from the bar's edge, and the margins popovers keep so they
// never sit under it.

import { clearInsets, menuSpot } from './snap.js';
import { overlay } from './shared.js';

/**
 * Reads the side the bar is on.
 *
 * @returns "bottom", "left", "top" or "right"
 */
export function currentSide() {
  return document.documentElement.dataset.mkBar ?? 'bottom';
}

/**
 * Tells whether the bar is minimised to its dot.
 *
 * @returns True while only the dot shows
 */
export function isMinimised() {
  return 'mkMini' in document.documentElement.dataset;
}

/**
 * Places a menu, already in the overlay's root, beside its button on the bar.
 *
 * @param menu - The menu
 * @param button - The bar button it belongs to
 */
export function placeMenuByBar(menu, button) {
  const spot = menuSpot(
    currentSide(),
    button.getBoundingClientRect(),
    { width: menu.offsetWidth, height: menu.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
  );
  menu.style.left = `${spot.left}px`;
  menu.style.top = `${spot.top}px`;
}

/**
 * Works out the margins a popover keeps from each window edge, clear of the bar.
 *
 * @returns The `{ top, right, bottom, left }` margins: in a board frame,
 * which has no bar, the old 70 pixels at the bottom
 */
export function barInsets() {
  const view = { width: window.innerWidth, height: window.innerHeight };
  const bar = overlay.root?.querySelector('.mk-toolbar');
  if (!bar) return { ...clearInsets(null, null, view), bottom: 70 };
  if (isMinimised()) return clearInsets(null, null, view);
  return clearInsets(currentSide(), bar.getBoundingClientRect(), view);
}
