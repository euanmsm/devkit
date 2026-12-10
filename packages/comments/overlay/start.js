// ============================================================================
// Overlay Start
// ============================================================================
//
// Starts the comment overlay in a board frame: loads the frame's comments and
// the options, draws the pins, and talks to the canvas page around the frame.

import { fetchComments, fetchOptions } from './api.js';
import { showOpenCount, tellCanvas } from './chrome.js';
import { fitToContent } from './fit-size.js';
import { listenForFrameKeys } from './keys.js';
import { listenForChanges } from './live.js';
import { startPicking, stopPicking } from './pick.js';
import { drawPins, keepPinsOnTheirElements } from './pins.js';
import { overlay } from './shared.js';
import { listenForCanvasSpace } from './space.js';
import { listenForCanvasWheel, scrollOrPan } from './wheel.js';

/**
 * Loads the overlay's data, draws it over the frame and starts talking to the canvas.
 */
export async function startOverlay() {
  overlay.address = readAddress();
  overlay.inFrame = window.parent !== window;
  if (overlay.inFrame) document.documentElement.dataset.mkFrame = '';
  overlay.root = createRoot();
  if (isFitFrame()) fitToContent();
  listenToCanvas();
  tellCanvas({ type: 'hello' });
  listenForFrameKeys();
  listenForCanvasWheel();
  listenForCanvasSpace();
  const [comments, options] = await Promise.all([
    fetchComments(overlay.address),
    fetchOptions(),
  ]);
  overlay.comments = comments;
  overlay.options = options;
  drawPins();
  keepPinsOnTheirElements();
  showOpenCount();
  listenForChanges();
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Reads this frame's address from the path it is served at.
 *
 * @returns The address, such as "/explain-it/step-card"
 */
function readAddress() {
  return location.pathname.replace(/^\/_\/boards/, '');
}

/**
 * Adds the element every piece of overlay DOM goes inside.
 *
 * @returns The overlay's root element
 */
function createRoot() {
  const root = document.createElement('div');
  root.id = 'mk-root';
  document.body.append(root);
  return root;
}

/**
 * Tells whether the canvas loaded this frame to shrink to its content.
 *
 * @returns True when the address has `?fit`
 */
function isFitFrame() {
  return new URLSearchParams(location.search).has('fit');
}

/**
 * Answers the canvas's messages: comment mode, the theme, being on the canvas, input mode, scrolls.
 */
function listenToCanvas() {
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== location.origin)
      return;
    const message = event.data ?? {};
    if (message.type === 'comment-mode') setPicking(message.on);
    if (message.type === 'theme')
      document.documentElement.dataset.theme = message.theme;
    if (message.type === 'on-canvas') overlay.onCanvas = true;
    if (message.type === 'wheel-mode') overlay.wheelMode = message.mode;
    if (message.type === 'scroll-by') scrollOrPan(message);
  });
}

/**
 * Turns pick mode on or off, when it isn't already.
 *
 * @param on - Whether pick mode should be on
 */
function setPicking(on) {
  if (on === overlay.picking) return;
  if (on) startPicking();
  else stopPicking();
}
