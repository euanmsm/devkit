// ============================================================================
// Overlay Keys
// ============================================================================
//
// The overlay's shortcuts. Embedded in an app: C comment, M move the bar, Esc
// cancel. In a board frame, the canvas's keys go up to the canvas page.

import { changeOptions } from './api.js';
import { tellCanvas } from './chrome.js';
import { startPicking, stopPicking } from './pick.js';
import { closePopovers } from './popovers.js';
import { isOverlayNode, isTextField, overlay } from './shared.js';

/**
 * Starts listening for the embedded overlay's shortcuts.
 *
 * @param extraShortcuts - More actions keyed by KeyboardEvent.key
 */
export function listenForKeys(extraShortcuts = {}) {
  shortcuts = { ...embeddedShortcuts(), ...extraShortcuts };
  document.addEventListener('keydown', onKey);
}

/**
 * Starts sending the canvas's keys up to the canvas page, so they work while a frame has focus.
 */
export function listenForFrameKeys() {
  shortcuts = Object.fromEntries(CANVAS_KEYS.map((key) => [key, sendKey]));
  shortcuts.Escape = (event) =>
    overlay.root.querySelector('.mk-pop') ? closePopovers() : sendKey(event);
  document.addEventListener('keydown', onKey);
}

/**
 * Moves the toolbar between the bottom and top of the window, and saves the choice.
 */
export function toggleToolbarSide() {
  const side =
    document.documentElement.dataset.mkBar === 'top' ? 'bottom' : 'top';
  showToolbarSide(side);
  closePopovers();
  changeOptions({ overlayBarSide: side });
}

/**
 * Puts the toolbar on a side from the saved options.
 *
 * @param side - "bottom" or "top"
 */
export function showToolbarSide(side) {
  document.documentElement.dataset.mkBar = side;
}

// ---- Helpers ----------------------------------------------------------------

const CANVAS_KEYS = [
  'c',
  't',
  'm',
  'f',
  'l',
  'ArrowLeft',
  'ArrowRight',
  '+',
  '=',
  '-',
  'Shift+0',
  'Shift+1',
  'Shift+2',
  'Enter',
];
let shortcuts = {};

/**
 * Maps the embedded overlay's shortcut keys to what they do.
 *
 * @returns The actions, keyed by KeyboardEvent.key
 */
function embeddedShortcuts() {
  return {
    c: () => (overlay.picking ? stopPicking() : startPicking()),
    m: toggleToolbarSide,
    Escape: () => (overlay.picking ? stopPicking() : closePopovers()),
  };
}

/**
 * Sends a key press up to the canvas page.
 *
 * @param event - The key press
 */
function sendKey(event) {
  tellCanvas({
    type: 'key',
    key: event.key,
    code: event.code,
    shiftKey: event.shiftKey,
  });
}

/**
 * Runs the shortcut for a key press, leaving typing, Enter on controls and canvas arrows to the page.
 *
 * @param event - The key press
 */
function onKey(event) {
  if (isTextField(event.target)) {
    if (isOverlayNode(event.target)) onTypingKey(event);
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Enter' && event.target !== document.body) return;
  if (overlay.onCanvas && event.key.startsWith('Arrow')) return;
  const action = shortcuts[shortcutName(event)];
  if (!action) return;
  event.preventDefault();
  action(event);
}

/**
 * Names a key press the way the shortcut maps do.
 *
 * @param event - The key press
 * @returns "Shift+1" for a shifted digit, the lower-case letter, or the key's name
 */
function shortcutName(event) {
  if (event.shiftKey && event.code.startsWith('Digit'))
    return `Shift+${event.code.slice(5)}`;
  return event.key.length === 1 ? event.key.toLowerCase() : event.key;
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
