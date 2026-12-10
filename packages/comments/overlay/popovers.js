// ============================================================================
// Popovers
// ============================================================================
//
// The one popover open at a time, the note box or a thread, kept beside its
// element, and the close that clears it along with the panel and picker lists.

import { barInsets } from './bar-place.js';
import { overlay } from './shared.js';

/**
 * Opens a popover beside an element, closing whatever was open.
 *
 * @param target - The element it belongs to
 * @param html - The popover's inner HTML
 * @param options - Whether to draw a dashed outline round the element
 * @returns The popover element
 */
export function showPopover(target, html, { outlined }) {
  closePopovers();
  anchor = target;
  const pop = document.createElement('div');
  pop.className = 'mk-pop';
  pop.innerHTML = html;
  if (outlined) {
    const outline = document.createElement('div');
    outline.className = 'mk-outline';
    overlay.root.append(outline);
  }
  overlay.root.append(pop);
  placePopover();
  return pop;
}

/**
 * Keeps the open popover and its outline on their element.
 */
export function placePopover() {
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const outline = overlay.root.querySelector('.mk-outline');
  const pop = overlay.root.querySelector('.mk-pop');
  if (outline) coverRect(outline, rect);
  if (pop) placeBeside(pop, rect);
}

/**
 * Closes any popover, panel and picker list, then runs a reload held back by typing.
 */
export function closePopovers() {
  overlay.root
    .querySelectorAll('.mk-pop, .mk-panel, .mk-outline, .mk-menu')
    .forEach((el) => el.remove());
  overlay.root
    .querySelectorAll('.mk-pin[aria-expanded="true"]')
    .forEach((pin) => pin.removeAttribute('aria-expanded'));
  anchor = null;
  overlay.typing = false;
  if (overlay.reloadPending) location.reload();
}

/**
 * Sets an element's fixed position and size to cover a rectangle with a small margin.
 *
 * @param el - The element to move
 * @param rect - The rectangle to cover
 */
export function coverRect(el, rect) {
  el.style.left = `${rect.left - 3}px`;
  el.style.top = `${rect.top - 3}px`;
  el.style.width = `${rect.width + 6}px`;
  el.style.height = `${rect.height + 6}px`;
}

// ---- Helpers ----------------------------------------------------------------

let anchor = null;

/**
 * Places a popover under a rectangle's right edge, where its pin sits, or above it near the bottom,
 * keeping clear of the bar on whichever edge it is.
 *
 * @param pop - The popover
 * @param rect - The rectangle it belongs to
 */
function placeBeside(pop, rect) {
  const height = pop.offsetHeight;
  const width = pop.offsetWidth;
  const clear = barInsets();
  const below = rect.bottom + 10 + height < window.innerHeight - clear.bottom;
  const left = Math.min(
    Math.max(rect.right - width, clear.left),
    window.innerWidth - width - clear.right,
  );
  const top = below ? rect.bottom + 10 : rect.top - height - 10;
  pop.style.left = `${left}px`;
  pop.style.top = `${Math.min(Math.max(top, clear.top), window.innerHeight - height - clear.bottom)}px`;
}
