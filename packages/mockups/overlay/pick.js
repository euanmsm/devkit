// ============================================================================
// Pick Mode
// ============================================================================
//
// Choosing the element to comment on: a box follows the pointer over the
// mockup, and a click opens the note box on that element.

import { setCommentButtonPressed } from './bar-buttons.js';
import { openNoteBox } from './note-box.js';
import { closePopovers, coverRect } from './popovers.js';
import { isOverlayNode, overlay } from './state.js';
import { describeElement } from './target.js';

/**
 * Turns pick mode on.
 */
export function startPicking() {
  closePopovers();
  overlay.picking = true;
  document.documentElement.setAttribute('data-mk-picking', '');
  setCommentButtonPressed(true);
  const banner = document.createElement('div');
  banner.className = 'mk-banner';
  banner.textContent = 'Click anything to comment on it · Esc to cancel';
  overlay.root.append(banner);
  document.addEventListener('mousemove', onPickMove, true);
  document.addEventListener('click', onPickClick, true);
}

/**
 * Turns pick mode off and removes its banner and hover box.
 */
export function stopPicking() {
  overlay.picking = false;
  document.documentElement.removeAttribute('data-mk-picking');
  setCommentButtonPressed(false);
  overlay.root
    .querySelectorAll('.mk-banner, .mk-hover-box')
    .forEach((el) => el.remove());
  hovered = null;
  document.removeEventListener('mousemove', onPickMove, true);
  document.removeEventListener('click', onPickClick, true);
}

// ---- Helpers ----------------------------------------------------------------

let hovered = null;

/**
 * Moves the hover box to the mockup element under the pointer.
 *
 * @param event - The mouse move
 */
function onPickMove(event) {
  const el = pickable(event.target);
  if (!el) {
    overlay.root.querySelector('.mk-hover-box')?.remove();
    hovered = null;
    return;
  }
  if (el !== hovered) showHoverBox(el);
}

/**
 * Opens the note box on the clicked mockup element, leaving clicks on the overlay alone.
 *
 * @param event - The click
 */
function onPickClick(event) {
  const el = pickable(event.target);
  if (!el) return;
  event.preventDefault();
  event.stopPropagation();
  stopPicking();
  openNoteBox(el);
}

/**
 * Accepts an event target as a pick when it is a mockup element.
 *
 * @param target - The event's target
 * @returns The element, or null for the overlay, the body and the page itself
 */
function pickable(target) {
  if (!(target instanceof Element) || isOverlayNode(target)) return null;
  if (target === document.body || target === document.documentElement)
    return null;
  return target;
}

/**
 * Draws the hover box and its label over an element.
 *
 * @param el - The element under the pointer
 */
function showHoverBox(el) {
  hovered = el;
  overlay.root.querySelector('.mk-hover-box')?.remove();
  const box = document.createElement('div');
  box.className = 'mk-hover-box';
  const label = document.createElement('span');
  label.className = 'mk-hover-label';
  label.textContent = describeElement(el);
  box.append(label);
  coverRect(box, el.getBoundingClientRect());
  overlay.root.append(box);
}
