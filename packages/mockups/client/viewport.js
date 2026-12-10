// ============================================================================
// Viewport
// ============================================================================
//
// Moves the world element to match the camera, flies the camera to a rect,
// and keeps the board's address in step with the view.

import { fitRect } from './camera.js';
import { canvas } from './canvas.js';
import { chromeInsets } from './chrome-insets.js';
import { moveGrid } from './grid.js';
import { viewAddress } from './route.js';
import { moveWorld } from './world-transform.js';

/**
 * Points the camera somewhere and redraws.
 *
 * @param camera - The new camera
 */
export function setCamera(camera) {
  canvas.camera = camera;
  applyCamera();
}

/**
 * Points the camera somewhere and redraws straight away, from inside a screen refresh.
 *
 * @param camera - The new camera
 */
export function setCameraNow(camera) {
  canvas.camera = camera;
  drawCamera();
}

/**
 * Stops a flight still easing the camera somewhere.
 */
export function stopFlight() {
  cancelAnimationFrame(flight);
}

/**
 * Moves the world element to the camera at the next screen refresh, and saves the view.
 */
export function applyCamera() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(drawCamera);
}

/**
 * Frames a canvas rect in the free part of the window, easing there.
 *
 * @param rect - The canvas rect to show
 * @param options - The zoom it never goes past, and whether to jump there at once
 */
export function flyTo(rect, { maxZoom = 1, instant = false } = {}) {
  const size = viewportSize();
  const inset = chromeInsets(size);
  const target = fitRect(
    rect,
    {
      width: size.width - inset.left - inset.right,
      height: size.height - inset.top - inset.bottom,
    },
    { maxZoom },
  );
  target.x -= (inset.left - inset.right) / 2 / target.zoom;
  target.y -= (inset.top - inset.bottom) / 2 / target.zoom;
  if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setCamera(target);
    return;
  }
  ease(canvas.camera, target);
}

/**
 * Reads the size of the window the canvas is seen through.
 *
 * @returns Its width and height
 */
export function viewportSize() {
  return {
    width: canvas.viewport.clientWidth,
    height: canvas.viewport.clientHeight,
  };
}

/**
 * Saves the view in the address straight away.
 */
export function saveView() {
  clearTimeout(saveTimer);
  if (canvas.fullScreen) return;
  const frame = canvas.selected?.kind === 'frame' ? canvas.selected.id : null;
  history.replaceState(
    history.state,
    '',
    viewAddress(canvas.boardId, { camera: canvas.camera, frame }),
  );
}

// ---- Helpers ----------------------------------------------------------------

const FLIGHT_MS = 320;
const SETTLE_MS = 150;
let saveTimer = 0;
let settleTimer = 0;
let flight = 0;
let drawQueued = false;

/**
 * Moves the world element to the camera, once for every change since the last refresh.
 */
function drawCamera() {
  drawQueued = false;
  markMoving();
  const size = viewportSize();
  moveWorld(canvas.world, canvas.camera, size);
  moveGrid(canvas.viewport, canvas.camera, size);
  canvas.viewport.dispatchEvent(new CustomEvent('camera'));
  saveViewSoon();
}

/**
 * Marks the canvas as moving until the camera has been still a moment.
 */
function markMoving() {
  canvas.viewport.setAttribute('data-moving', '');
  clearTimeout(settleTimer);
  settleTimer = setTimeout(
    () => canvas.viewport.removeAttribute('data-moving'),
    SETTLE_MS,
  );
}

/**
 * Saves the view in the address once the camera has been still a moment.
 */
function saveViewSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveView, 250);
}

/**
 * Eases the camera from one place to another, zooming in log space.
 *
 * @param from - The camera at the start
 * @param to - The camera at the end
 */
function ease(from, to) {
  cancelAnimationFrame(flight);
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / FLIGHT_MS);
    const k = 1 - (1 - t) ** 3;
    const zoom = Math.exp(
      Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * k,
    );
    setCamera({
      x: from.x + (to.x - from.x) * k,
      y: from.y + (to.y - from.y) * k,
      zoom,
    });
    if (t < 1) flight = requestAnimationFrame(step);
  };
  flight = requestAnimationFrame(step);
}
