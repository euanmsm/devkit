// ============================================================================
// Full Screen
// ============================================================================
//
// One frame filling the window below its header as a real, working page,
// stepped through in board order until Esc goes back to the canvas.

import { framesInOrder } from './board-order.js';
import { canvas, findFrame } from './canvas.js';
import { setCommentMode } from './comment-mode.js';
import { closeDropdown } from './dropdown.js';
import { leaveFrame } from './entering.js';
import { forgetFrame, tellFrame, watchFrame } from './frame-messages.js';
import {
  drawFullScreenHeader,
  showFullScreenCount,
} from './full-screen-header.js';
import { markReady } from './ready.js';
import { frameAddress } from './route.js';
import { select } from './selection.js';
import { onForwardedKey } from './shortcuts.js';
import { currentTheme } from './theme.js';

/**
 * Opens a frame full screen.
 *
 * @param id - The frame's id
 */
export function openFullScreen(id) {
  if (!findFrame(id)) return;
  leaveFrame();
  closeDropdown();
  canvas.fullScreen = id;
  history.replaceState(null, '', frameAddress(canvas.boardId, id));
  document.documentElement.toggleAttribute('data-full-screen', true);
  showFrame(id);
}

/**
 * Goes back to the canvas where it was, with the frame selected.
 */
export function closeFullScreen() {
  const id = canvas.fullScreen;
  if (!id) return;
  closeDropdown();
  canvas.fullScreen = null;
  document.documentElement.removeAttribute('data-full-screen');
  removePage();
  select({ kind: 'frame', id });
  document.title = `${canvas.board.title} · Mockups`;
}

/**
 * Shows the frame before or after this one in board order, wrapping round.
 *
 * @param offset - -1 for the frame before, 1 for the frame after
 */
export function stepFullScreen(offset) {
  const frames = framesInOrder(canvas.board);
  const index = frames.findIndex((frame) => frame.id === canvas.fullScreen);
  openFullScreen(frames[(index + offset + frames.length) % frames.length].id);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Finds the full screen layer.
 *
 * @returns The layer element
 */
function layer() {
  return document.querySelector('.cv-full');
}

/**
 * Loads a frame's page below the header and fills the header for it.
 *
 * @param id - The frame's id
 */
function showFrame(id) {
  const frame = findFrame(id);
  removePage();
  const iframe = document.createElement('iframe');
  iframe.className = 'cv-full-page';
  iframe.title = frame.title;
  iframe.src = `/_/boards/${encodeURIComponent(canvas.boardId)}/${encodeURIComponent(id)}`;
  iframe.addEventListener('load', markReady);
  watchFrame(iframe, (message) => onMessage(iframe, id, message));
  layer().append(iframe);
  drawFullScreenHeader(id);
  document.title = `${frame.title} · ${canvas.board.title}`;
}

/**
 * Removes the full screen page, a fresh iframe for each frame keeping it out of the browser's history.
 */
function removePage() {
  const iframe = layer().querySelector('iframe');
  if (!iframe) return;
  forgetFrame(iframe);
  iframe.remove();
}

/**
 * Handles a message from the full screen frame's overlay.
 *
 * @param iframe - The full screen iframe
 * @param id - The frame's id
 * @param message - The message
 */
function onMessage(iframe, id, message) {
  if (message.type === 'hello') {
    tellFrame(iframe, { type: 'theme', theme: currentTheme() });
    tellFrame(iframe, { type: 'comment-mode', on: canvas.commenting });
  }
  if (message.type === 'comments') {
    canvas.openCounts.set(id, message.open);
    showFullScreenCount(message.open);
  }
  if (message.type === 'key') onForwardedKey(message);
  if (message.type === 'comment-mode') setCommentMode(message.on);
}
