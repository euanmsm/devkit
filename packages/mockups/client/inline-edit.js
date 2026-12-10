// ============================================================================
// Inline Edit
// ============================================================================
//
// Edits a title, description or frame's notes where it sits: Enter or a click
// away saves, Esc puts the old text back. Text past its cap is cut off.

import { editOnBoard } from './api.js';
import { refreshBoard } from './board-data.js';
import { canvas } from './canvas.js';

/** Caps on description length, by the kind of item described. */
export const DESCRIPTION_CAPS = { board: 300, section: 160, frame: 160 };

/**
 * Makes a field editable in place, saving its new text to the board.
 *
 * @param field - The element with `data-field`, inside an element with `data-kind`
 */
export function editInPlace(field) {
  const item = field.closest('[data-kind]');
  if (!item || field.isContentEditable) return;
  const target = {
    kind: item.dataset.kind,
    id: item.dataset.id ?? canvas.boardId,
    name: field.dataset.field,
  };
  const before = field.textContent;
  field.contentEditable = 'true';
  field.dataset.editing = '';
  field.focus();
  document.getSelection().selectAllChildren(field);
  const finish = (save) => endEditing(field, { target, before, save });
  field.onkeydown = (event) =>
    onEditKey(event, { field, finish, multiline: target.name !== 'title' });
  field.oninput = () => capLength(field, capOf(target));
  field.onblur = () => finish(true);
}

// ---- Helpers ----------------------------------------------------------------

const TITLE_CAP = 120;
const NOTES_CAP = 1000;

/**
 * Finds the most characters a field may hold.
 *
 * @param target - The item's kind and the field's name
 * @returns The cap
 */
function capOf({ kind, name }) {
  if (name === 'description') return DESCRIPTION_CAPS[kind];
  if (name === 'title') return TITLE_CAP;
  return NOTES_CAP;
}

/**
 * Saves on Enter, adds a line on shift+Enter where lines are allowed, and cancels on Esc.
 *
 * @param event - The key press
 * @param editing - The field, the function that ends editing, and whether it takes several lines
 */
function onEditKey(event, { field, finish, multiline }) {
  event.stopPropagation();
  if (event.key === 'Escape') {
    event.preventDefault();
    finish(false);
    field.blur();
  }
  if (event.key === 'Enter' && !(multiline && event.shiftKey)) {
    event.preventDefault();
    field.blur();
  }
}

/**
 * Cuts a field's text back to its cap, leaving the caret at the end.
 *
 * @param field - The editable element
 * @param cap - The most characters it may hold
 */
function capLength(field, cap) {
  if (field.textContent.length <= cap) return;
  field.textContent = field.textContent.slice(0, cap);
  document.getSelection().selectAllChildren(field);
  document.getSelection().collapseToEnd();
}

/**
 * Stops editing, saving the text when it changed or putting the old text back.
 *
 * @param field - The editable element
 * @param edit - The item and field, the text before editing, and whether to save
 */
async function endEditing(field, { target, before, save }) {
  if (!field.isContentEditable) return;
  field.contentEditable = 'false';
  delete field.dataset.editing;
  field.onkeydown = field.oninput = field.onblur = null;
  const text = field.innerText.trim();
  if (!save || text === before.trim() || (target.name === 'title' && !text)) {
    field.textContent = before;
    return;
  }
  await editOnBoard(canvas.boardId, {
    kind: target.kind,
    id: target.id,
    [target.name]: text,
  });
  await refreshBoard();
}
