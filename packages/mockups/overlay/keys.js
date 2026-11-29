// ============================================================================
// Overlay Keys
// ============================================================================
//
// The overlay's shortcuts: C comment, M move the toolbar, Esc cancel, any extra
// keys the caller adds, plus Esc and ⌘↵ inside a note. Also the light and dark
// switch, and the switch that moves the toolbar to the top.

import { startPicking, stopPicking } from './pick.js';
import { closePopovers } from './popovers.js';
import { isOverlayNode, overlay } from './state.js';

/**
 * Starts listening for the overlay's shortcuts.
 *
 * @param extraShortcuts - More actions keyed by KeyboardEvent.key, such as the state arrows
 */
export function listenForKeys(extraShortcuts = {}) {
  shortcuts = { ...baseShortcuts(), ...extraShortcuts };
  document.addEventListener('keydown', onKey);
}

/**
 * Switches the page between light and dark, and remembers the choice for other states.
 */
export function toggleTheme() {
  const root = document.documentElement;
  const dark =
    root.dataset.theme === 'dark' ||
    (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'light' : 'dark';
  try {
    localStorage.setItem(THEME_KEY, root.dataset.theme);
  } catch {
    return;
  }
}

/**
 * Applies the theme last picked with T, if any.
 */
export function restoreTheme() {
  try {
    const theme = localStorage.getItem(THEME_KEY);
    if (theme) document.documentElement.dataset.theme = theme;
  } catch {
    return;
  }
}

/**
 * Moves the toolbar between the bottom and top of the window, so it never
 * hides the part of the state being looked at, and remembers the choice.
 */
export function toggleToolbarSide() {
  const root = document.documentElement;
  root.dataset.mkBar = root.dataset.mkBar === 'top' ? 'bottom' : 'top';
  closePopovers();
  try {
    localStorage.setItem(BAR_KEY, root.dataset.mkBar);
  } catch {
    return;
  }
}

/**
 * Puts the toolbar on the side last picked with M, if any.
 */
export function restoreToolbarSide() {
  try {
    const side = localStorage.getItem(BAR_KEY);
    if (side) document.documentElement.dataset.mkBar = side;
  } catch {
    return;
  }
}

// ---- Helpers ----------------------------------------------------------------

const THEME_KEY = 'mk-theme';
const BAR_KEY = 'mk-bar';
let shortcuts = {};

/**
 * Maps the shortcut keys every overlay has to what they do.
 *
 * @returns The actions, keyed by KeyboardEvent.key
 */
function baseShortcuts() {
  return {
    c: () => (overlay.picking ? stopPicking() : startPicking()),
    m: toggleToolbarSide,
    Escape: () => (overlay.picking ? stopPicking() : closePopovers()),
  };
}

/**
 * Runs the shortcut for a key press, leaving typing in the mockup's own fields alone.
 *
 * @param event - The key press
 */
function onKey(event) {
  if (isTextField(event.target)) {
    if (isOverlayNode(event.target)) onTypingKey(event);
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const action =
    shortcuts[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!action) return;
  event.preventDefault();
  action();
}

/**
 * Tells whether an element takes typed text.
 *
 * @param el - The key press's target
 * @returns True for inputs, textareas, selects and editable content
 */
function isTextField(el) {
  return (
    el instanceof Element &&
    (el.matches('input, textarea, select') || el.isContentEditable)
  );
}

/**
 * Handles Esc and ⌘↵ inside an overlay note.
 *
 * @param event - The key press
 */
function onTypingKey(event) {
  if (event.key === 'Escape') closePopovers();
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    overlay.root.querySelector('.mk-pop [data-act="save"]')?.click();
  }
}
