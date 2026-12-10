// ============================================================================
// Bar Position
// ============================================================================
//
// Where the embedded bar sits: on any window edge, picked from its menu, with
// M, or by dragging it, or minimised to a dot in a corner. Every choice is
// saved in the shared options, so each host shows the bar the same way.

import { changeOptions } from './api.js';
import { makeDraggable } from './bar-drag.js';
import { currentSide, isMinimised, placeMenuByBar } from './bar-place.js';
import { closePopovers } from './popovers.js';
import { overlay } from './shared.js';
import {
  knownCorner,
  knownSide,
  nearestCorner,
  nearestEdge,
  nextCorner,
  nextSide,
} from './snap.js';

/**
 * Shows the bar as the saved options say: its side, whether it is minimised and the dot's corner.
 *
 * @param options - The saved options
 */
export function showBar(options) {
  const html = document.documentElement;
  html.dataset.mkBar = knownSide(options.overlayBarSide);
  html.dataset.mkCorner = knownCorner(options.overlayDotCorner);
  html.toggleAttribute('data-mk-mini', options.overlayBarMinimised === true);
}

/**
 * Makes the bar and its dot draggable, and wires the dot to bring the bar back.
 *
 * @param bar - The bar
 * @param dot - The minimised dot
 */
export function wireBar(bar, dot) {
  makeDraggable(
    bar,
    (centre) => moveBar(nearestEdge(centre, view())),
    closePopovers,
  );
  makeDraggable(dot, (centre) => moveDot(nearestCorner(centre, view())));
  dot.addEventListener('click', () => {
    restoreBar();
    bar.querySelector('[data-act="minimise"]')?.focus();
  });
}

/**
 * Moves the bar to the next side clockwise, or the dot to the next corner while minimised. M does this.
 */
export function moveOnByKey() {
  if (isMinimised()) {
    moveDot(nextCorner(document.documentElement.dataset.mkCorner));
    return;
  }
  moveBar(nextSide(currentSide()));
}

/**
 * Minimises the bar to its dot, closing anything open beside it, and saves the choice.
 */
export function minimiseBar() {
  closePopovers();
  document.documentElement.toggleAttribute('data-mk-mini', true);
  overlay.root.querySelector('.mk-mini')?.focus();
  changeOptions({ overlayBarMinimised: true });
}

/**
 * Brings the bar back from its dot, and saves the choice.
 */
export function restoreBar() {
  document.documentElement.toggleAttribute('data-mk-mini', false);
  changeOptions({ overlayBarMinimised: false });
}

/**
 * Opens the menu of sides beside its button, or closes it when already open.
 *
 * @param button - The move button
 */
export function toggleSideMenu(button) {
  const existing = overlay.root.querySelector('.mk-menu');
  closePopovers();
  if (existing?.dataset.kind === 'side') return;
  const menu = document.createElement('div');
  menu.className = 'mk-menu mk-side-menu';
  menu.dataset.kind = 'side';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = sideMenuHtml();
  menu.querySelectorAll('[data-side]').forEach((item) => {
    item.onclick = () => {
      moveBar(item.dataset.side);
      button.focus();
    };
  });
  overlay.root.append(menu);
  placeMenuByBar(menu, button);
  menu.querySelector('[aria-checked="true"]')?.focus();
}

// ---- Helpers ----------------------------------------------------------------

const SIDE_LABELS = [
  ['top', 'Top'],
  ['right', 'Right'],
  ['bottom', 'Bottom'],
  ['left', 'Left'],
];

/**
 * Builds the menu of sides, the current one checked.
 *
 * @returns The menu's HTML
 */
function sideMenuHtml() {
  const items = SIDE_LABELS.map(
    ([side, label]) =>
      `<button role="menuitemradio" data-side="${side}" aria-checked="${side === currentSide()}"><span>${label}</span></button>`,
  );
  return `<p>Move the bar to</p>${items.join('')}`;
}

/**
 * Moves the bar to a side, closing anything open beside it, and saves the choice.
 *
 * @param side - The new side
 */
function moveBar(side) {
  closePopovers();
  document.documentElement.dataset.mkBar = side;
  changeOptions({ overlayBarSide: side });
}

/**
 * Moves the minimised dot to a corner, and saves the choice.
 *
 * @param corner - The new corner
 */
function moveDot(corner) {
  document.documentElement.dataset.mkCorner = corner;
  changeOptions({ overlayDotCorner: corner });
}

/**
 * Reads the window's size.
 *
 * @returns `{ width, height }` in pixels
 */
function view() {
  return { width: window.innerWidth, height: window.innerHeight };
}
