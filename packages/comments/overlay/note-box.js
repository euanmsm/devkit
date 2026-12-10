// ============================================================================
// Note Box
// ============================================================================
//
// The box for typing a new comment on a picked element, saved to this
// address's comments file with Save or ⌘↵.

import { addComment } from './api.js';
import { escapeHtml } from './escape-html.js';
import { refreshComments } from './pins.js';
import { closePopovers, showPopover } from './popovers.js';
import { overlay } from './shared.js';
import { selectorFor, snippetOf } from './target.js';

/**
 * Opens the note box beside an element.
 *
 * @param el - The element being commented on
 */
export function openNoteBox(el) {
  const selector = selectorFor(el);
  const pop = showPopover(el, noteBoxHtml(selector), { outlined: true });
  overlay.typing = true;
  const textarea = pop.querySelector('textarea');
  pop.querySelector('[data-act="cancel"]').onclick = closePopovers;
  pop.querySelector('[data-act="save"]').onclick = () =>
    saveNote(pop, { selector, text: snippetOf(el), note: textarea.value });
  textarea.focus();
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds the note box's HTML.
 *
 * @param selector - The element's selector, shown in the header
 * @returns The note box's inner HTML
 */
function noteBoxHtml(selector) {
  return `
    <div class="mk-pop-head"><span class="mk-badge open">New</span><code>${escapeHtml(selector)}</code></div>
    <div class="mk-pop-body">
      <textarea placeholder="What should change?"></textarea>
      <div class="mk-pop-foot">
        <span class="mk-status">Saves to comments.json · ⌘↵</span>
        <span class="mk-actions"><button class="mk-btn" data-act="cancel">Cancel</button><button class="mk-btn primary" data-act="save">Save</button></span>
      </div>
    </div>`;
}

/**
 * Saves a new comment, then closes the box and redraws the pins.
 *
 * @param pop - The note box
 * @param draft - The element's selector and text, and the note typed
 */
async function saveNote(pop, { selector, text, note }) {
  if (!note.trim()) return;
  const save = pop.querySelector('[data-act="save"]');
  save.disabled = true;
  try {
    await addComment({
      ...overlay.commentFields,
      address: overlay.address,
      selector,
      text,
      note: note.trim(),
    });
  } catch {
    pop.querySelector('.mk-status').textContent =
      "Couldn't save. Is the server running?";
    save.disabled = false;
    return;
  }
  closePopovers();
  await refreshComments();
}
