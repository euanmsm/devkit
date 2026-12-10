// ============================================================================
// Wheel Mode
// ============================================================================
//
// The canvas's input mode, mouse or trackpad, picked on the toolbar and kept
// in this browser's storage. Every canvas frame's overlay is told the mode.

import { tellEveryFrame } from './frame-messages.js';

/**
 * Reads the input mode the wheel follows.
 *
 * @returns "mouse" or "trackpad"
 */
export function wheelMode() {
  return mode;
}

/**
 * Shows the saved input mode on the toolbar, once the page's markup is in.
 */
export function showSavedWheelMode() {
  mode = readSavedMode();
  showMode();
}

/**
 * Switches to an input mode, ignoring anything that is not one, and saves it.
 *
 * @param button - The mouse or trackpad button, its mode in `data-mode`
 */
export function pickWheelMode(button) {
  const next = button?.dataset.mode;
  if (!MODES.includes(next) || next === mode) return;
  mode = next;
  showMode();
  saveMode();
  tellEveryFrame({ type: 'wheel-mode', mode });
}

// ---- Helpers ----------------------------------------------------------------

const MODES = ['mouse', 'trackpad'];
const STORAGE_KEY = 'mockups:wheel-mode';
let mode = 'mouse';

/**
 * Reads the mode saved in this browser.
 *
 * @returns The saved mode, or "mouse" when none is saved or storage is blocked
 */
function readSavedMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return MODES.includes(saved) ? saved : 'mouse';
  } catch {
    return 'mouse';
  }
}

/**
 * Saves the mode in this browser, when storage is allowed.
 */
function saveMode() {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    return;
  }
}

/**
 * Marks the current mode's button pressed on the toolbar.
 */
function showMode() {
  for (const button of document.querySelectorAll("[data-act='wheel-mode']"))
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
}
