// ============================================================================
// Bar Dragging
// ============================================================================
//
// Lets the embedded bar and its minimised dot be dragged with a mouse, pen or
// finger. A press only becomes a drag once it moves a few pixels, so buttons
// still click; then the element follows the pointer, and on release it snaps
// to where the drop says, gliding there unless motion is reduced.

import { isDrag } from './snap.js';

/**
 * Makes an element draggable, calling back with where it was dropped.
 *
 * @param el - The bar or the dot
 * @param onDrop - Called with the element's centre, `{ x, y }`, once it is let go; it moves the element to its snapped place
 * @param onStart - Called once a press becomes a drag
 */
export function makeDraggable(el, onDrop, onStart = () => {}) {
  el.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    followPress(el, event, onDrop, onStart);
  });
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Follows one press from down to up, turning it into a drag once it moves far enough.
 *
 * @param el - The element pressed
 * @param down - The pointer down
 * @param onDrop - Called with the element's centre once it is let go
 * @param onStart - Called once the press becomes a drag
 */
function followPress(el, down, onDrop, onStart) {
  const start = { x: down.clientX, y: down.clientY };
  const rect = el.getBoundingClientRect();
  const grab = { x: start.x - rect.left, y: start.y - rect.top };
  let dragging = false;

  const move = (event) => {
    if (event.pointerId !== down.pointerId) return;
    const now = { x: event.clientX, y: event.clientY };
    if (!dragging) {
      if (!isDrag(start, now)) return;
      dragging = true;
      el.setPointerCapture(down.pointerId);
      el.dataset.mkDragging = '';
      onStart();
    }
    followPointer(el, now, grab);
  };
  const end = (event) => {
    if (event.pointerId !== down.pointerId) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    if (dragging) drop(el, event.pointerId, onDrop);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

/**
 * Moves the element so the spot it was grabbed by stays under the pointer, inside the window.
 *
 * @param el - The element being dragged
 * @param point - The pointer, `{ x, y }`
 * @param grab - Where in the element it was grabbed, `{ x, y }`
 */
function followPointer(el, point, grab) {
  const left = point.x - grab.x;
  const top = point.y - grab.y;
  el.style.left = `${clamp(left, 0, window.innerWidth - el.offsetWidth)}px`;
  el.style.top = `${clamp(top, 0, window.innerHeight - el.offsetHeight)}px`;
}

/**
 * Lets the element go: snaps it to its new place, glides it there and eats the click the release makes.
 *
 * @param el - The element dragged
 * @param pointerId - The pointer that dragged it
 * @param onDrop - Moves the element to its snapped place, given its centre
 */
function drop(el, pointerId, onDrop) {
  if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
  const from = el.getBoundingClientRect();
  el.style.left = '';
  el.style.top = '';
  delete el.dataset.mkDragging;
  swallowNextClick();
  onDrop({ x: from.left + from.width / 2, y: from.top + from.height / 2 });
  glideFrom(el, from);
}

/**
 * Slides the element from where it was dropped to where it snapped, unless motion is reduced.
 *
 * @param el - The element, already in its snapped place
 * @param from - Its rectangle where it was dropped
 */
function glideFrom(el, from) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const to = el.getBoundingClientRect();
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
    duration: 180,
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
  });
}

/**
 * Stops the click a drag's release makes from reaching a button.
 */
function swallowNextClick() {
  const swallow = (event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, true), 0);
}

/**
 * Keeps a number between a low and high bound, the low one winning when they cross.
 *
 * @param value - The number
 * @param low - The smallest it may be
 * @param high - The largest it may be
 * @returns The number, moved inside the bounds
 */
function clamp(value, low, high) {
  return Math.max(low, Math.min(value, high));
}
