// ============================================================================
// Toolbar Side
// ============================================================================
//
// The window edge the canvas toolbar sits on, picked from its menu or with M,
// and kept in the saved options for every board.

import { changeOptions } from '/_/overlay/api.js';
import { closeDropdown } from './dropdown.js';
import { placeMenu } from './menu-place.js';

/**
 * Puts the toolbar on a side, ignoring anything that is not one.
 *
 * @param side - "bottom", "right", "top" or "left"
 */
export function showToolbarSide(side) {
  if (!SIDES.includes(side)) return;
  document.documentElement.dataset.toolbar = side;
}

/**
 * Moves the toolbar to the next side, clockwise from the bottom.
 */
export function cycleToolbarSide() {
  const next = (SIDES.indexOf(currentSide()) + 1) % SIDES.length;
  moveToolbar(SIDES[next]);
}

/**
 * Opens the menu of sides beside its button, or closes it when already open.
 *
 * @param button - The move toolbar button
 */
export function toggleToolbarMenu(button) {
  if (closeToolbarMenu()) return;
  closeDropdown();
  const menu = document.createElement('div');
  menu.className = 'cv-chrome cv-menu cv-side-menu';
  menu.innerHTML = menuHtml();
  menu.onclick = (event) => {
    const item = event.target.closest('[data-side]');
    if (item) moveToolbar(item.dataset.side);
  };
  document.body.append(menu);
  placeMenu(menu, button);
  document.addEventListener('pointerdown', closeMenuOutside);
}

// ---- Helpers ----------------------------------------------------------------

const SIDES = ['bottom', 'right', 'top', 'left'];
const LABELS = { bottom: 'Bottom', right: 'Right', top: 'Top', left: 'Left' };

/**
 * Reads the side the toolbar is on.
 *
 * @returns The side
 */
function currentSide() {
  return document.documentElement.dataset.toolbar ?? 'bottom';
}

/**
 * Builds the menu's items, the current side marked.
 *
 * @returns The menu's HTML
 */
function menuHtml() {
  const items = SIDES.map(
    (side) =>
      `<button data-side="${side}" aria-pressed="${side === currentSide()}">${LABELS[side]}</button>`,
  );
  return `<p>Toolbar position</p>${items.join('')}`;
}

/**
 * Moves the toolbar to a side, closing any open menu, and saves the choice.
 *
 * @param side - The new side
 */
function moveToolbar(side) {
  closeToolbarMenu();
  closeDropdown();
  showToolbarSide(side);
  changeOptions({ toolbarSide: side });
}

/**
 * Closes the menu when a press lands outside it and its button.
 *
 * @param event - The pointer down
 */
function closeMenuOutside(event) {
  if (event.target.closest?.(".cv-side-menu, [data-act='toolbar-side']"))
    return;
  closeToolbarMenu();
}

/**
 * Closes the menu of sides, if it is open.
 *
 * @returns True when it was open
 */
function closeToolbarMenu() {
  const menu = document.querySelector('.cv-side-menu');
  menu?.remove();
  document.removeEventListener('pointerdown', closeMenuOutside);
  return Boolean(menu);
}
