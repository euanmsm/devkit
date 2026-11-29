// ============================================================================
// Comment Thread
// ============================================================================
//
// The popover a pin opens: the note, Claude's resolution once resolved, and
// Edit and Delete for an open comment or Reopen for a resolved one.

import { changeComment, deleteComment } from './api.js';
import { escapeHtml } from './escape-html.js';
import { openPanel } from './panel.js';
import { pinFor, refreshComments } from './pins.js';
import { closePopovers, showPopover } from './popovers.js';
import { overlay } from './state.js';
import { findTarget } from './target.js';
import { timeAgo } from './time-ago.js';

/**
 * Opens a comment's thread beside its element, or the panel when the element is gone.
 *
 * @param comment - The comment to show
 */
export function openThread(comment) {
  const target = findTarget(comment);
  if (!target) {
    openPanel();
    return;
  }
  const pop = showPopover(target, threadHtml(comment), { outlined: false });
  pop.querySelector('[data-act="close"]').onclick = closePopovers;
  pop
    .querySelector('[data-act="edit"]')
    ?.addEventListener('click', () => startEditing(pop, comment));
  pop
    .querySelector('[data-act="delete"]')
    ?.addEventListener('click', () => removeComment(comment));
  pop
    .querySelector('[data-act="reopen"]')
    ?.addEventListener('click', () => reopenComment(comment));
  pinFor(comment)?.setAttribute('aria-expanded', 'true');
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds a thread's HTML.
 *
 * @param comment - The comment to show
 * @returns The thread's inner HTML
 */
function threadHtml(comment) {
  const number = overlay.comments.indexOf(comment) + 1;
  const open = comment.status === 'open';
  const actions = open
    ? '<button class="mk-btn" data-act="edit">Edit</button><button class="mk-btn" data-act="delete">Delete</button>'
    : '<button class="mk-btn" data-act="reopen">Reopen</button>';
  const reply = comment.resolution
    ? `<div class="mk-reply"><b>Claude · resolved ${timeAgo(comment.resolved)}</b>${escapeHtml(comment.resolution)}</div>`
    : '';
  return `
    <div class="mk-pop-head"><span class="mk-badge ${comment.status}">#${number} ${open ? 'Open' : 'Resolved'}</span><code>${escapeHtml(comment.selector)}</code></div>
    <div class="mk-pop-body">
      <p class="mk-note">${escapeHtml(comment.note)}</p>
      <span class="mk-meta">You · ${timeAgo(comment.created)} · ${escapeHtml(comment.id)}</span>
      ${reply}
      <div class="mk-pop-foot"><span class="mk-status"></span><span class="mk-actions">${actions}<button class="mk-btn" data-act="close">Close</button></span></div>
    </div>`;
}

/**
 * Turns the thread's body into a box for editing the note.
 *
 * @param pop - The thread popover
 * @param comment - The comment being edited
 */
function startEditing(pop, comment) {
  overlay.typing = true;
  pop.querySelector('.mk-pop-body').innerHTML = `
    <textarea>${escapeHtml(comment.note)}</textarea>
    <div class="mk-pop-foot">
      <span class="mk-status">⌘↵ to save</span>
      <span class="mk-actions"><button class="mk-btn" data-act="cancel">Cancel</button><button class="mk-btn primary" data-act="save">Save</button></span>
    </div>`;
  const textarea = pop.querySelector('textarea');
  pop.querySelector('[data-act="cancel"]').onclick = () => openThread(comment);
  pop.querySelector('[data-act="save"]').onclick = () =>
    runAndReopen(pop, comment, { note: textarea.value.trim() });
  textarea.focus();
  textarea.setSelectionRange(textarea.value.length, textarea.value.length);
}

/**
 * Opens a resolved comment again.
 *
 * @param comment - The comment to reopen
 */
function reopenComment(comment) {
  runAndReopen(overlay.root.querySelector('.mk-pop'), comment, {
    status: 'open',
  });
}

/**
 * Saves a change to a comment, then shows its thread again.
 *
 * @param pop - The thread popover
 * @param comment - The comment to change
 * @param changes - The note or status to set
 */
async function runAndReopen(pop, comment, changes) {
  if (changes.note === '') return;
  try {
    await changeComment({
      state: overlay.statePath,
      id: comment.id,
      ...changes,
    });
  } catch {
    showFailure(pop);
    return;
  }
  closePopovers();
  await refreshComments();
  const fresh = overlay.comments.find((c) => c.id === comment.id);
  if (fresh) openThread(fresh);
}

/**
 * Deletes a comment and closes its thread.
 *
 * @param comment - The comment to delete
 */
async function removeComment(comment) {
  try {
    await deleteComment(overlay.statePath, comment.id);
  } catch {
    showFailure(overlay.root.querySelector('.mk-pop'));
    return;
  }
  closePopovers();
  await refreshComments();
}

/**
 * Says in the popover's footer that the server didn't take the change.
 *
 * @param pop - The popover
 */
function showFailure(pop) {
  const status = pop?.querySelector('.mk-status');
  if (status) status.textContent = "Couldn't save. Is the server running?";
}
