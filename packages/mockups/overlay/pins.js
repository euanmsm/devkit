// ============================================================================
// Comment Pins
// ============================================================================
//
// The numbered pin on each commented element, kept on its element as the page
// scrolls or resizes, and the refresh that follows any change to the comments.

import { fetchComments } from './api.js';
import { updateCount } from './bar-buttons.js';
import { refreshPanel } from './panel.js';
import { placePopover } from './popovers.js';
import { overlay } from './state.js';
import { findTarget } from './target.js';
import { openThread } from './thread.js';

/**
 * Draws a pin on every shown comment whose element can be found.
 */
export function drawPins() {
  overlay.root.querySelectorAll('.mk-pin').forEach((pin) => pin.remove());
  pinTargets.clear();
  overlay.comments.forEach((comment, i) => {
    if (comment.status === 'resolved' && !overlay.options.showResolved) return;
    const target = findTarget(comment);
    if (!target) return;
    const pin = document.createElement('button');
    pin.className = `mk-pin ${comment.status}`;
    pin.dataset.id = comment.id;
    pin.textContent = String(i + 1);
    pin.onclick = () => openThread(comment);
    pinTargets.set(pin, target);
    overlay.root.append(pin);
  });
  placePins();
}

/**
 * Moves the pins and any open popover with their elements on scroll, resize and layout changes.
 */
export function keepPinsOnTheirElements() {
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      placePins();
      placePopover();
    });
  };
  document.addEventListener('scroll', schedule, {
    capture: true,
    passive: true,
  });
  window.addEventListener('resize', schedule);
  new ResizeObserver(schedule).observe(document.body);
}

/**
 * Fetches this state's comments again and redraws everything that shows them.
 */
export async function refreshComments() {
  overlay.comments = await fetchComments(overlay.statePath);
  drawPins();
  updateCount();
  refreshPanel();
}

/**
 * Finds the pin drawn for a comment.
 *
 * @param comment - The comment
 * @returns Its pin, or null when it has none
 */
export function pinFor(comment) {
  return overlay.root.querySelector(
    `.mk-pin[data-id="${CSS.escape(comment.id)}"]`,
  );
}

// ---- Helpers ----------------------------------------------------------------

const pinTargets = new Map();

/**
 * Puts each pin at its element's top right corner, hiding it while the element has no box.
 */
function placePins() {
  for (const [pin, target] of pinTargets) {
    const rect = target.getBoundingClientRect();
    pin.hidden = !target.isConnected || (rect.width === 0 && rect.height === 0);
    pin.style.left = `${rect.right - 8}px`;
    pin.style.top = `${rect.top}px`;
  }
}
