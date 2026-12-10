// ============================================================================
// Board Menu
// ============================================================================
//
// The header's menu under the board's title: its title and description,
// edited in place, and the button that deletes the whole board.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { canvas } from './canvas.js';
import { toggleDropdown } from './dropdown.js';
import { ICONS } from './icons.js';
import { editInPlace } from './inline-edit.js';
import { deleteBoard } from './removal.js';

/**
 * Opens the board menu under its header button, or closes it when open.
 */
export function toggleBoardMenu() {
  const button = document.querySelector('[data-header="board"]');
  const menu = toggleDropdown(button, {
    className: 'cv-board-menu',
    html: boardMenuHtml(),
  });
  if (!menu) return;
  menu.onclick = (event) => {
    const pick = event.target.closest('[data-pick]')?.dataset.pick;
    if (pick) PICKS[pick](menu);
  };
  menu.ondblclick = (event) => {
    const field = event.target.closest('[data-field]');
    if (field) editInPlace(field);
  };
}

// ---- Helpers ----------------------------------------------------------------

const PICKS = {
  rename: (menu) => editInPlace(menu.querySelector('[data-field="title"]')),
  describe: (menu) =>
    editInPlace(menu.querySelector('[data-field="description"]')),
  delete: deleteBoard,
};

/**
 * Builds the menu: the board's title and description, then its actions.
 *
 * @returns The menu's HTML
 */
function boardMenuHtml() {
  const board = canvas.board;
  return `
    <div class="cv-board-menu-head" data-kind="board">
      <h2 class="cv-board-menu-title" data-field="title" title="Double-click to rename">${escapeHtml(board.title)}</h2>
      <p class="cv-board-menu-desc" data-field="description" title="Double-click to edit">${escapeHtml(board.description ?? '')}</p>
    </div>
    <button data-item role="menuitem" data-pick="rename">Rename</button>
    <button data-item role="menuitem" data-pick="describe">Edit description</button>
    <hr class="cv-menu-sep" />
    <button data-item role="menuitem" data-pick="delete" class="cv-menu-danger">${ICONS.trash}Delete board</button>`;
}
