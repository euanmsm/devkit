// ============================================================================
// Overlay Wheel
// ============================================================================
//
// Sends the canvas frame's wheel turns and pinches that zoom or pan the board
// canvas up to it. In trackpad mode a page that can't scroll pans the canvas.

import { tellCanvas } from './chrome.js';
import { scrollPageBy, scrollerAt } from './scroll-by.js';
import { overlay } from './shared.js';
import { latchWheel } from './wheel-latch.js';

/**
 * Starts sending the canvas the wheel turns that zoom or pan it.
 */
export function listenForCanvasWheel() {
  window.addEventListener('wheel', onWheel, { passive: false });
}

/**
 * Tells whether a wheel event zooms the canvas, in place of scrolling the page.
 *
 * @param state - Whether the frame sits on the canvas, and whether space is held
 * @param event - The wheel event's keys
 * @returns True on the canvas for a ⌘ or ctrl wheel or pinch, or any wheel with space held
 */
export function goesToCanvas({ onCanvas, spaceHeld }, event) {
  if (!onCanvas) return false;
  return spaceHeld || event.ctrlKey || event.metaKey;
}

/**
 * Tells whether a plain wheel pans the canvas once the page has no room to scroll.
 *
 * @param state - Whether the frame sits on the canvas, and the input mode
 * @returns True on the canvas in trackpad mode
 */
export function pansWhenStuck({ onCanvas, wheelMode }) {
  return onCanvas && wheelMode === 'trackpad';
}

/**
 * Scrolls the page for a scroll the canvas passed on, or in trackpad mode sends it back as a pan.
 *
 * @param scroll - The distance `dx`, `dy`, the point `x`, `y`, and whether it may pan the canvas
 */
export function scrollOrPan(scroll) {
  if (!scroll.orPan || latchedTarget(scroll, scroll.dx, scroll.dy) === PAGE) {
    scrollPageBy(scroll);
    return;
  }
  tellCanvas({
    type: 'wheel',
    deltaX: scroll.dx,
    deltaY: scroll.dy,
    deltaMode: 0,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    spaceHeld: false,
    x: scroll.x,
    y: scroll.y,
  });
}

// ---- Helpers ----------------------------------------------------------------

const PAGE = 'page';
const CANVAS = 'canvas';
let latch = null;

/**
 * Sends one wheel event to the canvas, when it zooms the canvas or pans it past the page's end.
 *
 * @param event - The wheel event
 */
function onWheel(event) {
  if (!goesToCanvas(overlay, event) && !pansPastPage(event)) return;
  event.preventDefault();
  tellCanvas({
    type: 'wheel',
    deltaX: event.deltaX,
    deltaY: event.deltaY,
    deltaMode: event.deltaMode,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    shiftKey: event.shiftKey,
    spaceHeld: overlay.spaceHeld,
    x: event.clientX,
    y: event.clientY,
  });
}

/**
 * Tells whether a plain trackpad wheel pans the canvas, its gesture started where nothing scrolls.
 *
 * @param event - The wheel event
 * @returns True when the canvas takes it
 */
function pansPastPage(event) {
  if (!pansWhenStuck(overlay)) return false;
  const point = { x: event.clientX, y: event.clientY };
  return latchedTarget(point, event.deltaX, event.deltaY) === CANVAS;
}

/**
 * Picks the page or the canvas for a wheel, holding the gesture's first pick.
 *
 * @param point - The wheel's point `x`, `y` in the page's window
 * @param dx - The sideways distance
 * @param dy - The downward distance
 * @returns "page" or "canvas"
 */
function latchedTarget(point, dx, dy) {
  const target = scrollerAt(point, dx, dy) ? PAGE : CANVAS;
  latch = latchWheel(latch, target, performance.now());
  return latch.target;
}
