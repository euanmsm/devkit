// ============================================================================
// Shortcuts
// ============================================================================
//
// The board page's keys, pressed on the page or sent up from a frame's
// overlay: comment, theme, zoom, fit, frames, full screen, stepping between
// frames, moving the toolbar and delete.

import { stepFrame } from './board-order.js';
import { canvas } from './canvas.js';
import { setCommentMode, toggleCommentMode } from './comment-mode.js';
import { closeBoardNotePopover } from './board-notes.js';
import { closeDropdown } from './dropdown.js';
import { leaveFrame } from './entering.js';
import { toggleFramesMenu } from './frames-menu.js';
import {
  closeFullScreen,
  openFullScreen,
  stepFullScreen,
} from './full-screen.js';
import { toggleFullScreenFramesMenu } from './full-screen-header.js';
import { deleteSelected } from './removal.js';
import { select } from './selection.js';
import { toggleTheme } from './theme.js';
import { cycleToolbarSide } from './toolbar-side.js';
import {
  fitBoard,
  fitSelectedFrame,
  zoomIn,
  zoomOut,
  zoomToActualSize,
  zoomToFrame,
} from './zoom.js';

/**
 * Starts listening for the board page's keys.
 */
export function listenForShortcuts() {
  document.addEventListener('keydown', onKey);
}

/**
 * Runs the shortcut for a key a frame's overlay sent up.
 *
 * @param key - The key, its code and whether shift was held
 */
export function onForwardedKey(key) {
  shortcutFor(key)?.();
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Runs the shortcut for a key pressed on the page, leaving typing and Enter on controls alone.
 *
 * @param event - The key press
 */
function onKey(event) {
  if (event.target.closest?.("input, textarea, [contenteditable='true']"))
    return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Enter' && event.target.closest?.('button, a')) return;
  const action = shortcutFor(event);
  if (!action) return;
  event.preventDefault();
  action();
}

/**
 * Finds what a key does, which depends on whether a frame is full screen.
 *
 * @param key - The key, its code and whether shift was held
 * @returns The action, or undefined when the key does nothing here
 */
function shortcutFor({ key, code, shiftKey }) {
  const name =
    shiftKey && code?.startsWith('Digit')
      ? `Shift+${code.slice(5)}`
      : key.toLowerCase();
  const shared = { c: toggleCommentMode, t: toggleTheme };
  const keys = canvas.fullScreen ? fullScreenKeys() : canvasKeys();
  return { ...shared, ...keys }[name];
}

/**
 * Maps the keys that work in full screen.
 *
 * @returns The actions, keyed by lower-case key name
 */
function fullScreenKeys() {
  return {
    l: toggleFullScreenFramesMenu,
    arrowleft: () => stepFullScreen(-1),
    arrowright: () => stepFullScreen(1),
    escape: onFullScreenEscape,
  };
}

/**
 * Steps back one level in full screen: a menu, comment mode, then the canvas.
 */
function onFullScreenEscape() {
  if (closeDropdown()) return;
  if (canvas.commenting) {
    setCommentMode(false);
    return;
  }
  closeFullScreen();
}

/**
 * Maps the keys that work on the canvas.
 *
 * @returns The actions, keyed by lower-case key name or "Shift+<digit>"
 */
function canvasKeys() {
  return {
    '+': zoomIn,
    '=': zoomIn,
    '-': zoomOut,
    'Shift+1': fitBoard,
    'Shift+2': fitSelectedFrame,
    'Shift+0': zoomToActualSize,
    f: fitSelectedFrame,
    l: toggleFramesMenu,
    m: cycleToolbarSide,
    arrowright: () => stepSelection('next'),
    arrowleft: () => stepSelection('previous'),
    arrowdown: () => stepSelection('next-section'),
    arrowup: () => stepSelection('previous-section'),
    enter: openSelectedFrame,
    delete: deleteSelected,
    backspace: deleteSelected,
    escape: onEscape,
  };
}

/**
 * Selects the frame one step from the selected one in board order, and zooms to it.
 *
 * @param step - "next", "previous", "next-section" or "previous-section"
 */
function stepSelection(step) {
  const from = canvas.selected?.kind === 'frame' ? canvas.selected.id : null;
  const id = stepFrame(canvas.board, from, step);
  if (!id) return;
  select({ kind: 'frame', id });
  zoomToFrame(id);
}

/**
 * Opens the selected frame full screen.
 */
function openSelectedFrame() {
  if (canvas.selected?.kind === 'frame') openFullScreen(canvas.selected.id);
}

/**
 * Steps back one level: a menu, comment mode, a note, the entered frame, then the selection.
 */
function onEscape() {
  if (closeDropdown()) return;
  if (canvas.commenting) {
    setCommentMode(false);
    return;
  }
  if (closeBoardNotePopover()) return;
  if (canvas.entered) {
    leaveFrame();
    return;
  }
  select(null);
}
