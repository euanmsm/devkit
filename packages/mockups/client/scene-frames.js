// ============================================================================
// Scene Frames
// ============================================================================
//
// Draws each frame on the canvas: the label above it with its title, open
// count, route and description, the iframe showing its page, and its notes.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { isFitFrame } from './frame-size.js';

/**
 * Draws a board's frames into their layer, keeping loaded iframes where they are.
 *
 * @param layer - The frames layer
 * @param board - The board
 * @param options - Whether iframes load only near the window, and the hook each new iframe is passed to
 * @returns Each frame's element by id
 */
export function drawFrames(layer, board, { lazy, onFrame }) {
  const drawn = new Map([...layer.children].map((el) => [el.dataset.id, el]));
  const elements = new Map();
  for (const frame of board.frames) {
    const src = frameSource(board.id, frame);
    const existing = drawn.get(frame.id);
    const keep = existing?.querySelector('iframe').getAttribute('src') === src;
    const el = keep ? existing : newFrameElement(frame, { src, lazy, onFrame });
    if (!keep) existing?.remove();
    fillFrameText(el, frame);
    fillFrameNotes(el, frame);
    if (!el.isConnected) layer.append(el);
    elements.set(frame.id, el);
  }
  for (const [id, el] of drawn) if (!elements.has(id)) el.remove();
  return elements;
}

/**
 * Shows a frame's open comment count on its label, hiding it at zero.
 *
 * @param el - The frame's element
 * @param open - The count
 */
export function showFrameCount(el, open) {
  const count = el.querySelector('.cv-count');
  count.textContent = String(open);
  count.hidden = !open;
}

/**
 * Builds a frame's page address.
 *
 * @param board - The board's id
 * @param frame - The frame
 * @returns The address, asking the page to shrink to its content for a `fit` frame
 */
export function frameSource(board, frame) {
  const path = `/_/boards/${encodeURIComponent(board)}/${encodeURIComponent(frame.id)}`;
  return isFitFrame(frame) ? `${path}?fit=1` : path;
}

/**
 * Measures the height each frame's label takes above it.
 *
 * @param elements - Each frame's element by id, already sized
 * @returns Each label's height in canvas pixels by frame id
 */
export function measureLabelRooms(elements) {
  const rooms = new Map();
  for (const [id, el] of elements)
    rooms.set(id, el.querySelector('.cv-label').offsetHeight);
  return rooms;
}

/**
 * Measures the height each frame's notes take below it.
 *
 * @param elements - Each frame's element by id, already sized
 * @returns Each frame's notes height in canvas pixels by id, zero for a frame with none
 */
export function measureNotesRooms(elements) {
  const rooms = new Map();
  for (const [id, el] of elements) {
    const notes = el.querySelector('.cv-frame-notes');
    rooms.set(id, notes.hidden ? 0 : notes.offsetHeight);
  }
  return rooms;
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds a frame's element and starts loading its page.
 *
 * @param frame - The frame
 * @param load - The page's address, whether it loads lazily, and the hook its iframe is passed to
 * @returns The element
 */
function newFrameElement(frame, { src, lazy, onFrame }) {
  const el = document.createElement('div');
  el.className = 'cv-frame';
  el.dataset.kind = 'frame';
  el.dataset.id = frame.id;
  el.innerHTML = `
    <div class="cv-label">
      <div class="cv-label-head"><span class="cv-label-title" data-field="title"></span><span class="cv-count" hidden></span></div>
      <code class="cv-label-route"></code>
      <p class="cv-label-desc" data-field="description"></p>
    </div>
    <iframe tabindex="-1" ${lazy ? 'loading="lazy"' : ''} src="${escapeHtml(src)}"></iframe>
    <p class="cv-frame-notes" data-field="notes" hidden></p>`;
  onFrame(el.querySelector('iframe'), frame.id);
  return el;
}

/**
 * Writes a frame's title, route and description into its label.
 *
 * @param el - The frame's element
 * @param frame - The frame
 */
function fillFrameText(el, frame) {
  const title = el.querySelector('.cv-label-title');
  if (title !== document.activeElement) title.textContent = frame.title;
  el.querySelector('iframe').title = frame.title;
  const route = el.querySelector('.cv-label-route');
  route.textContent = frame.route ?? '';
  route.hidden = !frame.route;
  const description = el.querySelector('.cv-label-desc');
  if (description === document.activeElement) return;
  description.textContent = frame.description ?? '';
  description.hidden = !frame.description;
}

/**
 * Writes a frame's notes under it, hiding the block when there are none.
 *
 * @param el - The frame's element
 * @param frame - The frame
 */
function fillFrameNotes(el, frame) {
  const notes = el.querySelector('.cv-frame-notes');
  if (notes === document.activeElement) return;
  notes.textContent = frame.notes ?? '';
  notes.hidden = !frame.notes;
}
