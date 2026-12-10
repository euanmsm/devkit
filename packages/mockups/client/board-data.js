// ============================================================================
// Board Data
// ============================================================================
//
// Loads the open board from the API, and its board notes, and redraws.

import { fetchBoard, fetchComments } from './api.js';
import { drawBoardNotes } from './board-notes.js';
import { renderBoard } from './board-render.js';
import { canvas } from './canvas.js';

/**
 * Fetches the open board and redraws it, keeping loaded frames.
 */
export async function refreshBoard() {
  canvas.board = await fetchBoard(canvas.boardId);
  canvas.openCounts.clear();
  document.title = `${canvas.board.title} · Mockups`;
  renderBoard();
}

/**
 * Fetches the board's notes and redraws their pins.
 */
export async function refreshBoardNotes() {
  canvas.boardNotes = await fetchComments(`/${canvas.boardId}`);
  drawBoardNotes();
}
