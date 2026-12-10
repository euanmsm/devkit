// ============================================================================
// Pointer
// ============================================================================
//
// Clicks and drags on the canvas: select an item, click a frame to enter it,
// drag empty canvas to pan, double-click to edit text or open a frame, and
// comment-mode clicks.

import { openNewBoardNote } from './board-notes.js';
import { toCanvas } from './camera.js';
import { canvas } from './canvas.js';
import { cancelEntering, enterAfterClick } from './entering.js';
import { openFullScreen } from './full-screen.js';
import { dragToPan } from './gestures.js';
import { editInPlace } from './inline-edit.js';
import { select } from './selection.js';
import { viewportSize } from './viewport.js';

/**
 * Starts listening for clicks, drags and double-clicks on the canvas.
 */
export function listenForPointer() {
  canvas.viewport.addEventListener('pointerdown', onPointerDown);
  canvas.viewport.addEventListener('click', onClick);
  canvas.viewport.addEventListener('dblclick', onDoubleClick);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Picks what a press on the canvas does.
 *
 * @param event - The pointer down
 */
function onPointerDown(event) {
  if (
    event.button !== 0 ||
    event.target.closest('.cv-chrome, .cv-pin, [data-editing]')
  )
    return;
  if (canvas.commenting) {
    event.preventDefault();
    openNewBoardNote(pointOnCanvas(event));
    return;
  }
  const item = event.target.closest('[data-kind]');
  if (!item || !canvas.world.contains(item)) {
    select(null);
    dragToPan(event);
    return;
  }
  select({ kind: item.dataset.kind, id: item.dataset.id });
}

/**
 * Enters a frame clicked on its page, once the click is sure not to start a double-click.
 *
 * @param event - The click
 */
function onClick(event) {
  if (canvas.commenting || event.detail !== 1) return;
  if (isFramePage(event.target)) enterAfterClick(event.target.dataset.id);
}

/**
 * Edits the text double-clicked, or opens the frame double-clicked full screen.
 *
 * @param event - The double-click
 */
function onDoubleClick(event) {
  cancelEntering();
  if (canvas.commenting) return;
  const field = event.target.closest('[data-field]');
  if (field && canvas.world.contains(field)) {
    editInPlace(field);
    return;
  }
  const frame = event.target.closest('[data-kind="frame"]');
  if (frame) openFullScreen(frame.dataset.id);
}

/**
 * Tells whether a click landed on a frame's page, the iframe passing clicks to the frame.
 *
 * @param target - The click's target
 * @returns True for the frame element itself, not its label or notes
 */
function isFramePage(target) {
  return target.dataset?.kind === 'frame';
}

/**
 * Finds the canvas point under a pointer event.
 *
 * @param event - The pointer event
 * @returns The point in canvas pixels
 */
function pointOnCanvas(event) {
  const box = canvas.viewport.getBoundingClientRect();
  const point = { x: event.clientX - box.left, y: event.clientY - box.top };
  return toCanvas(canvas.camera, viewportSize(), point);
}
