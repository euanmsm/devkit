// ============================================================================
// Gestures
// ============================================================================
//
// Pans and zooms the canvas: the wheel and pinches as the mouse or trackpad
// mode reads them, and dragging with space held or the middle button.

import { latchWheel } from '/_/overlay/wheel-latch.js';
import { panBy } from './camera.js';
import { canvas } from './canvas.js';
import { scrollFrameOrPan, scrollFrameUnder } from './frame-scroll.js';
import { itemElement } from './scene.js';
import { setCamera, stopFlight, viewportSize } from './viewport.js';
import { readWheel } from './wheel.js';
import { wheelMode } from './wheel-mode.js';
import { queueMove } from './wheel-moves.js';

/**
 * Starts listening for the canvas's pan and zoom gestures.
 */
export function listenForGestures() {
  const viewport = canvas.viewport;
  viewport.addEventListener('wheel', onWheel, { passive: false });
  viewport.addEventListener('gesturestart', onGestureStart);
  viewport.addEventListener('gesturechange', onGestureChange);
  viewport.addEventListener('pointerdown', onPanStart, true);
  window.addEventListener('keydown', onSpace);
  window.addEventListener('keyup', onSpace);
  window.addEventListener('blur', () => setSpaceHeld(false));
}

/**
 * Pans the canvas for as long as a press is dragged.
 *
 * @param event - The pointer down that starts the drag
 */
export function dragToPan(event) {
  const viewport = canvas.viewport;
  stopFlight();
  viewport.setPointerCapture(event.pointerId);
  let last = { x: event.clientX, y: event.clientY };
  const move = (e) => {
    viewport.setAttribute('data-panning', '');
    setCamera(panBy(canvas.camera, e.clientX - last.x, e.clientY - last.y));
    last = { x: e.clientX, y: e.clientY };
  };
  const end = () => {
    viewport.removeAttribute('data-panning');
    viewport.removeEventListener('pointermove', move);
    viewport.removeEventListener('pointerup', end);
    viewport.removeEventListener('pointercancel', end);
  };
  viewport.addEventListener('pointermove', move);
  viewport.addEventListener('pointerup', end);
  viewport.addEventListener('pointercancel', end);
}

/**
 * Zooms or pans for a wheel or pinch a frame's overlay sent up.
 *
 * @param iframe - The frame's iframe
 * @param wheel - The wheel's deltas and keys, whether space is held, and its point inside the frame
 */
export function onForwardedWheel(iframe, wheel) {
  const move = readWheel(wheel, wheelState(wheel.spaceHeld));
  if (move.kind === 'scroll') return;
  if (move.kind === 'pan') {
    latch = latchWheel(latch, CANVAS, performance.now());
    queueMove(move);
    return;
  }
  const box = iframe.getBoundingClientRect();
  const scale = box.width / (iframe.clientWidth || box.width || 1);
  const clientX = box.left + wheel.x * scale;
  const clientY = box.top + wheel.y * scale;
  queueMove({ ...move, point: pointIn({ clientX, clientY }) });
}

/**
 * Marks the canvas as ready to pan by dragging, with frames taking no pointer events.
 *
 * @param held - Whether space is held, on the page or in a frame
 */
export function setSpaceHeld(held) {
  canvas.viewport.toggleAttribute('data-space', held && !canvas.fullScreen);
}

// ---- Helpers ----------------------------------------------------------------

const CANVAS = 'canvas';
let gestureScale = 1;
let latch = null;

/**
 * Zooms, pans or scrolls the frame under the wheel, as the input mode reads it.
 *
 * @param event - The wheel event
 */
function onWheel(event) {
  if (event.target.closest?.('.cv-chrome')) {
    if (event.ctrlKey) event.preventDefault();
    return;
  }
  event.preventDefault();
  const spaceHeld = canvas.viewport.hasAttribute('data-space');
  const move = readWheel(event, wheelState(spaceHeld));
  if (move.kind === 'zoom') queueMove({ ...move, point: pointIn(event) });
  else if (move.kind === 'scroll') scrollFrameUnder(event, move);
  else panOrScrollFrame(event, move);
}

/**
 * Gathers what reading a wheel needs beyond the event.
 *
 * @param spaceHeld - Whether space is held
 * @returns Whether space is held, the input mode and the window's size
 */
function wheelState(spaceHeld) {
  return { spaceHeld, mode: wheelMode(), page: viewportSize() };
}

/**
 * Pans the canvas, or scrolls the frame the gesture started over while its page can scroll.
 *
 * @param event - The wheel event
 * @param pan - The pan's scroll distance in pixels
 */
function panOrScrollFrame(event, pan) {
  const under =
    event.target.dataset?.kind === 'frame' ? event.target.dataset.id : CANVAS;
  latch = latchWheel(latch, under, performance.now());
  const frame =
    latch.target === CANVAS
      ? null
      : itemElement(canvas.world, { kind: 'frame', id: latch.target });
  if (frame) scrollFrameOrPan(frame, event, pan);
  else queueMove(pan);
}

/**
 * Notes the scale a Safari pinch starts at.
 *
 * @param event - The gesture event
 */
function onGestureStart(event) {
  event.preventDefault();
  gestureScale = event.scale;
}

/**
 * Zooms by the change in a Safari pinch's scale.
 *
 * @param event - The gesture event
 */
function onGestureChange(event) {
  event.preventDefault();
  const factor = event.scale / gestureScale;
  gestureScale = event.scale;
  queueMove({ kind: 'zoom', factor, point: pointIn(event) });
}

/**
 * Starts a pan for a middle-button drag or a drag with space held.
 *
 * @param event - The pointer down
 */
function onPanStart(event) {
  const spaceDrag =
    event.button === 0 && canvas.viewport.hasAttribute('data-space');
  if (event.button !== 1 && !spaceDrag) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  dragToPan(event);
}

/**
 * Tracks whether space is held, outside text fields.
 *
 * @param event - The key down or up
 */
function onSpace(event) {
  if (
    event.code !== 'Space' ||
    event.target.closest?.('input, textarea, [contenteditable]')
  )
    return;
  event.preventDefault();
  setSpaceHeld(event.type === 'keydown');
}

/**
 * Finds an event's point inside the canvas's window.
 *
 * @param event - A mouse, wheel or gesture event
 * @returns The point in window pixels
 */
function pointIn(event) {
  const box = canvas.viewport.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}
