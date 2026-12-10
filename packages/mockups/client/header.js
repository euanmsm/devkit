// ============================================================================
// Header
// ============================================================================
//
// The thin bar across the top of the board page: back to boards, the board
// menu, the frames menu, and the selection or comment mode hint.

import { toggleBoardMenu } from './board-menu.js';
import { canvas } from './canvas.js';
import { toggleFramesMenu } from './frames-menu.js';

/**
 * Fills the header from the open board.
 */
export function drawHeader() {
  const header = document.querySelector('.cv-header');
  header.querySelector('.cv-header-title').textContent = canvas.board.title;
  header.querySelector('.cv-header-total').textContent = String(
    canvas.board.frames.length,
  );
  showBoardNoteCount(canvas.board.open?.board ?? 0);
}

/**
 * Shows how many board notes are open on the board menu's button, hiding the count at zero.
 *
 * @param open - The count
 */
export function showBoardNoteCount(open) {
  const button = document.querySelector('[data-header="board"]');
  const count = button.querySelector('.cv-count');
  count.textContent = String(open);
  count.hidden = !open;
  button.title = open ? `Board · ${open} open board notes` : 'Board';
}

/**
 * Wires the header's menu buttons.
 */
export function listenToHeader() {
  const header = document.querySelector('.cv-header');
  header.querySelector('[data-header="board"]').onclick = toggleBoardMenu;
  header.querySelector('[data-header="frames"]').onclick = toggleFramesMenu;
}
