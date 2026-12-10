// ============================================================================
// Board Notes
// ============================================================================
//
// Comments on empty canvas: a numbered pin at each note's point, the box for
// writing a new one, and the popover a pin opens to resolve or delete it.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { timeAgo } from '/_/overlay/time-ago.js';
import { addBoardNote, changeComment, deleteComment } from './api.js';
import { refreshBoardNotes } from './board-data.js';
import { canvas } from './canvas.js';
import { setCommentMode } from './comment-mode.js';
import { showBoardNoteCount } from './header.js';
import { closePopover, openPopover, popoverOpen } from './popover.js';

/**
 * Draws a pin for every shown board note.
 */
export function drawBoardNotes() {
  const layer = pinLayer();
  layer.innerHTML = canvas.boardNotes
    .map((note, i) => ({ note, number: i + 1 }))
    .filter(({ note }) => note.status === 'open' || canvas.showResolved)
    .map(
      ({ note, number }) =>
        `<button class="cv-pin ${note.status}" data-note="${escapeHtml(note.id)}" title="${escapeHtml(note.note)}">${number}</button>`,
    )
    .join('');
  for (const pin of layer.children)
    pin.onclick = () => openThread(pin.dataset.note);
  placeBoardNotes();
  showBoardNoteCount(
    canvas.boardNotes.filter((note) => note.status === 'open').length,
  );
}

/**
 * Puts each pin on its note's canvas point.
 */
export function placeBoardNotes() {
  for (const pin of pinLayer().children) {
    const note = canvas.boardNotes.find((n) => n.id === pin.dataset.note);
    if (note?.at) pin.style.translate = `${note.at.x}px ${note.at.y}px`;
  }
}

/**
 * Opens the box for a new board note at a canvas point.
 *
 * @param at - The canvas point
 */
export function openNewBoardNote(at) {
  setCommentMode(false);
  const pop = openPopover(at, NEW_NOTE_HTML);
  const textarea = pop.querySelector('textarea');
  const save = pop.querySelector('[data-act="save"]');
  textarea.focus();
  textarea.oninput = () => {
    save.disabled = !textarea.value.trim();
  };
  textarea.onkeydown = (event) => {
    event.stopPropagation();
    if (event.key === 'Escape') closePopover();
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) save.click();
  };
  pop.querySelector('[data-act="cancel"]').onclick = closePopover;
  save.onclick = async () => {
    save.disabled = true;
    await addBoardNote(canvas.boardId, {
      at: roundPoint(at),
      note: textarea.value.trim(),
    });
    closePopover();
    await refreshBoardNotes();
  };
}

/**
 * Closes an open board note box or popover.
 *
 * @returns True when one was open
 */
export function closeBoardNotePopover() {
  if (!popoverOpen()) return false;
  closePopover();
  return true;
}

// ---- Helpers ----------------------------------------------------------------

const NEW_NOTE_HTML = `
  <div class="cv-pop-head">Board note</div>
  <textarea rows="3" placeholder="Leave a note on the board"></textarea>
  <div class="cv-pop-foot">
    <span class="cv-pop-hint">⌘↵ to save</span>
    <button class="mk-button__button mk-button__ghost mk-button__sm" data-act="cancel">Cancel</button>
    <button class="mk-button__button mk-button__primary mk-button__sm" data-act="save" disabled>Comment</button>
  </div>`;

/**
 * Finds the layer the pins sit in, adding it the first time.
 *
 * @returns The layer
 */
function pinLayer() {
  let layer = canvas.world.querySelector('.cv-pins');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'cv-layer cv-pins';
    canvas.world.append(layer);
  }
  return layer;
}

/**
 * Opens a board note's popover beside its pin.
 *
 * @param id - The note's id
 */
function openThread(id) {
  const note = canvas.boardNotes.find((n) => n.id === id);
  if (!note) return;
  const pop = openPopover(note.at, threadHtml(note));
  const address = `/${canvas.boardId}`;
  const status = note.status === 'open' ? 'resolved' : 'open';
  pop.querySelector('[data-act="status"]').onclick = async () => {
    await changeComment(address, { id, status });
    closePopover();
    await refreshBoardNotes();
  };
  pop.querySelector('[data-act="delete"]').onclick = async () => {
    await deleteComment(address, id);
    closePopover();
    await refreshBoardNotes();
  };
}

/**
 * Builds a board note's popover.
 *
 * @param note - The note
 * @returns The popover's inner HTML
 */
function threadHtml(note) {
  const open = note.status === 'open';
  const reply = note.resolution
    ? `<div class="cv-pop-reply"><b>Claude · resolved ${timeAgo(note.resolved)}</b>${escapeHtml(note.resolution)}</div>`
    : '';
  return `
    <div class="cv-pop-head"><span class="cv-badge ${note.status}">${open ? 'Open' : 'Resolved'}</span><span>${timeAgo(note.created)}</span></div>
    <p class="cv-pop-note">${escapeHtml(note.note)}</p>
    ${reply}
    <div class="cv-pop-foot">
      <button class="mk-button__button mk-button__ghost mk-button__sm" data-act="delete">Delete</button>
      <button class="mk-button__button mk-button__secondary mk-button__sm" data-act="status">${open ? 'Resolve' : 'Reopen'}</button>
    </div>`;
}

/**
 * Rounds a canvas point to whole pixels.
 *
 * @param point - The point
 * @returns The rounded point
 */
function roundPoint(point) {
  return { x: Math.round(point.x), y: Math.round(point.y) };
}
