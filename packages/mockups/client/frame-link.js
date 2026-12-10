// ============================================================================
// Frame Link
// ============================================================================
//
// Talks to the overlay in each canvas frame: notes when its page loads, brings
// the overlay up to date when it starts, and handles what it posts.

import { placeBoard, showCounts } from './board-render.js';
import { canvas } from './canvas.js';
import { setCommentMode } from './comment-mode.js';
import { tellFrame, watchFrame } from './frame-messages.js';
import { onForwardedWheel, setSpaceHeld } from './gestures.js';
import { checkReady } from './ready.js';
import { onForwardedKey } from './shortcuts.js';
import { currentTheme } from './theme.js';
import { wheelMode } from './wheel-mode.js';

/**
 * Starts listening to a canvas frame's page loading and its overlay's messages.
 *
 * @param iframe - The frame's iframe
 * @param id - The frame's id
 */
export function watchCanvasFrame(iframe, id) {
  iframe.addEventListener('load', () => onLoad(id));
  watchFrame(iframe, (message) => onFrameMessage(iframe, id, message));
}

// ---- Helpers ----------------------------------------------------------------

let queued = false;

/**
 * Notes a frame's page has loaded, and checks whether the board is ready.
 *
 * @param id - The frame's id
 */
function onLoad(id) {
  canvas.loaded.add(id);
  checkReady();
}

/**
 * Tells a frame's overlay that just started the theme, modes and that it sits on the canvas.
 *
 * @param iframe - The frame's iframe
 */
function greetFrame(iframe) {
  tellFrame(iframe, { type: 'theme', theme: currentTheme() });
  tellFrame(iframe, { type: 'comment-mode', on: canvas.commenting });
  tellFrame(iframe, { type: 'on-canvas' });
  tellFrame(iframe, { type: 'wheel-mode', mode: wheelMode() });
}

/**
 * Handles one message from a canvas frame.
 *
 * @param iframe - The frame's iframe
 * @param id - The frame's id
 * @param message - The message
 */
function onFrameMessage(iframe, id, message) {
  if (message.type === 'hello') greetFrame(iframe);
  if (message.type === 'size') onSize(id, message);
  if (message.type === 'comments') {
    canvas.openCounts.set(id, message.open);
    showCounts();
  }
  if (message.type === 'key') onForwardedKey(message);
  if (message.type === 'space') setSpaceHeld(message.held);
  if (message.type === 'wheel') onForwardedWheel(iframe, message);
  if (message.type === 'comment-mode') setCommentMode(message.on);
}

/**
 * Takes a fit frame's new size and lays the board out again.
 *
 * @param id - The frame's id
 * @param size - The content's width and height
 */
function onSize(id, { width, height }) {
  canvas.sizes.set(id, { width, height });
  placeSoon();
}

/**
 * Lays the board out once for every size that arrives in the same moment.
 */
function placeSoon() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    placeBoard();
    checkReady();
  });
}
