// ============================================================================
// Board Changes
// ============================================================================
//
// The changes the canvas makes to a board: edit an item's words, and delete an
// item or the whole board, along with the files that go with it, its comments
// files under `.comments/mockups/` included.

import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import {
  BoardError,
  commentsFile,
  frameFile,
  readBoard,
  writeBoard,
} from './boards.mjs';

/**
 * Changes the title or description of the board, a section or a frame, or a frame's notes.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param change - The item's `kind` and `id`, and the fields to change
 * @returns The saved board
 * @throws When the board or item does not exist, or a field is not allowed
 */
export function editItem(boardsDir, boardId, { kind, id, ...fields }) {
  const allowed = EDITABLE_FIELDS[kind];
  if (!allowed) {
    throw new BoardError('invalid_change', `A ${kind} cannot be edited`);
  }
  const unknown = Object.keys(fields).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    throw new BoardError(
      'invalid_change',
      `A ${kind} has no ${unknown.join(', ')}`,
    );
  }
  const board = readBoard(boardsDir, boardId);
  const changed =
    kind === 'board'
      ? applyFields(board, fields)
      : replaceItem(board, kind, id, (item) => applyFields(item, fields));
  return saveChange(boardsDir, boardId, changed);
}

/**
 * Deletes a section or frame, and anything that depends on it: a frame's HTML
 * and comments files go with it, while a section's frames stay on the board.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param target - The item's `kind` and `id`
 * @param commentsDir - The boards' comments folder, `.comments/mockups/`
 * @returns The saved board
 * @throws When the board or item does not exist
 */
export function deleteItem(boardsDir, boardId, { kind, id }, commentsDir) {
  const remove = REMOVERS[kind];
  if (!remove) {
    throw new BoardError('invalid_change', `A ${kind} cannot be deleted`);
  }
  const board = readBoard(boardsDir, boardId);
  findItem(board, kind, id);
  const saved = saveChange(boardsDir, boardId, remove(board, id));
  if (kind === 'frame') removeFrameFiles(boardsDir, commentsDir, boardId, id);
  return saved;
}

/**
 * Deletes a board's folder with its frames and styles, and its comments folder.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param commentsDir - The boards' comments folder, `.comments/mockups/`
 * @throws When the board does not exist
 */
export function deleteBoard(boardsDir, boardId, commentsDir) {
  readBoard(boardsDir, boardId);
  rmSync(join(boardsDir, boardId), { recursive: true });
  rmSync(join(commentsDir, boardId), { recursive: true, force: true });
}

// ---- Helpers ----------------------------------------------------------------

const EDITABLE_FIELDS = {
  board: ['title', 'description'],
  section: ['title', 'description'],
  frame: ['title', 'description', 'notes'],
};
const CLEARABLE_FIELDS = ['description', 'notes'];
const LISTS = { section: 'sections', frame: 'frames' };
const REMOVERS = { section: removeSection, frame: removeFrame };

/**
 * Finds an item on a board by kind and id.
 *
 * @param board - The board
 * @param kind - `section` or `frame`
 * @param id - The item's id
 * @returns The item
 * @throws When the board has no such item
 */
function findItem(board, kind, id) {
  const item = board[LISTS[kind]]?.find((each) => each.id === id);
  if (!item) throw new BoardError('not_found', `No ${kind} ${id}`);
  return item;
}

/**
 * Gives a board with one item swapped for a changed copy.
 *
 * @param board - The board
 * @param kind - The item's kind
 * @param id - The item's id
 * @param change - Builds the changed item from the old one
 * @returns The changed board
 * @throws When the board has no such item
 */
function replaceItem(board, kind, id, change) {
  const item = findItem(board, kind, id);
  const list = LISTS[kind];
  return {
    ...board,
    [list]: board[list].map((each) => (each === item ? change(item) : each)),
  };
}

/**
 * Copies an item with new fields, dropping a description or notes set to empty.
 *
 * @param item - The board or item
 * @param fields - The fields to set
 * @returns The changed copy
 */
function applyFields(item, fields) {
  const changed = { ...item, ...fields };
  for (const key of CLEARABLE_FIELDS)
    if (changed[key] === '') delete changed[key];
  return changed;
}

/**
 * Writes a changed board, reporting a rule it breaks as an invalid change.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param board - The changed board
 * @returns The saved board
 * @throws When the change breaks a rule
 */
function saveChange(boardsDir, boardId, board) {
  try {
    writeBoard(boardsDir, boardId, board);
  } catch (error) {
    if (error.code !== 'invalid_board') throw error;
    throw new BoardError('invalid_change', error.message, error.problems);
  }
  return board;
}

/**
 * Removes a section, moving its frames out.
 *
 * @param board - The board
 * @param id - The section's id
 * @returns The changed board
 */
function removeSection(board, id) {
  const frames = board.frames.map((frame) => {
    if (frame.section !== id) return frame;
    const { section: _section, ...rest } = frame;
    return rest;
  });
  return { ...without(board, 'sections', id), frames };
}

/**
 * Removes a frame.
 *
 * @param board - The board
 * @param id - The frame's id
 * @returns The changed board
 */
function removeFrame(board, id) {
  return without(board, 'frames', id);
}

/**
 * Gives a board with one item left out of a list.
 *
 * @param board - The board
 * @param list - The list's key, such as `frames`
 * @param id - The item's id
 * @returns The changed board
 */
function without(board, list, id) {
  return { ...board, [list]: board[list].filter((each) => each.id !== id) };
}

/**
 * Deletes a frame's HTML and comments files.
 *
 * @param boardsDir - The boards folder
 * @param commentsDir - The boards' comments folder
 * @param boardId - The board's id
 * @param frameId - The frame's id
 */
function removeFrameFiles(boardsDir, commentsDir, boardId, frameId) {
  for (const file of [
    frameFile(boardsDir, boardId, frameId),
    commentsFile(commentsDir, boardId, frameId),
  ]) {
    if (existsSync(file)) rmSync(file);
  }
}
