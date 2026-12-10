// ============================================================================
// Dropdown
// ============================================================================
//
// The one open header menu: placed under its button, stepped through with the
// arrow keys, and closed by Esc, a pick or a press outside it.

import { placeMenu } from './menu-place.js';

/**
 * Opens a menu under its button, or closes it when that button's menu is already open.
 *
 * @param button - The button that opens the menu
 * @param content - The menu's extra class and inner HTML
 * @returns The opened menu, or null when it closed
 */
export function toggleDropdown(button, { className, html }) {
  const same = open?.button === button && open.menu.isConnected;
  closeDropdown();
  if (same) return null;
  const menu = document.createElement('div');
  menu.className = `cv-chrome cv-menu ${className}`;
  menu.setAttribute('role', 'menu');
  menu.innerHTML = html;
  menu.addEventListener('keydown', onMenuKey);
  document.body.append(menu);
  placeMenu(menu, button);
  button.setAttribute('aria-expanded', 'true');
  open = { menu, button };
  document.addEventListener('pointerdown', closeOutside);
  focusFirstItem(menu);
  return menu;
}

/**
 * Closes the open menu, if any.
 *
 * @returns True when a menu was open
 */
export function closeDropdown() {
  if (!open) return false;
  open.menu.remove();
  open.button.setAttribute('aria-expanded', 'false');
  document.removeEventListener('pointerdown', closeOutside);
  open = null;
  return true;
}

// ---- Helpers ----------------------------------------------------------------

const STEPS = { ArrowDown: 1, ArrowUp: -1 };
let open = null;

/**
 * Focuses the menu's current item, or its first, and scrolls it into view.
 *
 * @param menu - The menu
 */
function focusFirstItem(menu) {
  const item =
    menu.querySelector("[data-item][aria-current='true']") ??
    menu.querySelector('[data-item]');
  item?.focus();
  item?.scrollIntoView({ block: 'nearest' });
}

/**
 * Moves between items on the arrow keys and closes on Esc, keeping the keys from the canvas.
 *
 * @param event - The key press inside the menu
 */
function onMenuKey(event) {
  event.stopPropagation();
  const step = STEPS[event.key];
  if (step) {
    event.preventDefault();
    stepFocus(event.currentTarget, step);
    return;
  }
  if (event.key !== 'Escape') return;
  event.preventDefault();
  const button = open?.button;
  closeDropdown();
  button?.focus();
}

/**
 * Focuses the item before or after the focused one, wrapping round.
 *
 * @param menu - The menu
 * @param step - -1 for the item above, 1 for the one below
 */
function stepFocus(menu, step) {
  const items = [...menu.querySelectorAll('[data-item]')];
  if (!items.length) return;
  const index = items.indexOf(document.activeElement);
  const next =
    index < 0 && step < 0
      ? items.length - 1
      : (index + step + items.length) % items.length;
  items[next].focus();
  items[next].scrollIntoView({ block: 'nearest' });
}

/**
 * Closes the menu when a press lands outside it and its button.
 *
 * @param event - The pointer down
 */
function closeOutside(event) {
  if (open?.menu.contains(event.target) || open?.button.contains(event.target))
    return;
  closeDropdown();
}
