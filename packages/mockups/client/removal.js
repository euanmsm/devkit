// ============================================================================
// Removal
// ============================================================================
//
// Deletes the selected item, or the whole board, asking first for a frame
// and for the board.

import { deleteFromBoard } from './api.js';
import { refreshBoard } from './board-data.js';
import { canvas, findFrame } from './canvas.js';
import { select } from './selection.js';

/**
 * Deletes the selected frame or section.
 */
export async function deleteSelected() {
  const item = canvas.selected;
  if (!item) return;
  if (item.kind === 'frame' && !confirmFrameDelete(item.id)) return;
  select(null);
  await deleteFromBoard(canvas.boardId, { kind: item.kind, id: item.id });
  await refreshBoard();
}

/**
 * Deletes the whole board after a confirm, then goes back to the index.
 */
export async function deleteBoard() {
  const sure = confirm(
    `Delete the board "${canvas.board.title}" with all ${canvas.board.frames.length} frames and their comments?`,
  );
  if (!sure) return;
  await deleteFromBoard(canvas.boardId, null);
  location.assign('/');
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Asks before deleting a frame's HTML and comments.
 *
 * @param id - The frame's id
 * @returns Whether to go ahead
 */
function confirmFrameDelete(id) {
  const frame = findFrame(id);
  return confirm(
    `Delete the frame "${frame?.title ?? id}" with its HTML and comments?`,
  );
}
