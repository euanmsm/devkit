// ============================================================================
// Boards Command Steps
// ============================================================================
//
// The steps the boards CLI's commands share: flag specs, reading and saving a
// board through the validator, and refusing flags given wrongly.

import { deleteItem, editItem } from '../server/board-changes.mjs';
import { readBoard, writeBoard } from '../server/boards.mjs';

/** A flag that takes text. */
export const TEXT = { type: 'string' };

/** A flag that takes no value. */
export const FLAG = { type: 'boolean' };

/** A flag that takes text and must be given. */
export const REQUIRED_TEXT = { type: 'string', required: true };

/**
 * Reads a board, changes it, and writes it back through the validator.
 *
 * @param context - The boards folder and the output
 * @param boardId - The board's id
 * @param change - Turns the board into its changed copy
 */
export function changeBoard(context, boardId, change) {
  const board = change(readBoard(context.boardsDir, boardId));
  writeBoard(context.boardsDir, boardId, board);
  context.log(`Saved ${boardId}.`);
}

/**
 * Changes a titled item's title or description through the boards module.
 *
 * @param context - The boards folder and the output
 * @param boardId - The board's id
 * @param change - The item's kind and id and the new title and description
 */
export function editTitled(context, boardId, change) {
  requireSomeChange(change, ['title', 'description']);
  editItem(context.boardsDir, boardId, definedFields(change));
  context.log(`Saved ${boardId}.`);
}

/**
 * Deletes one section or frame through the boards module, a frame with its comments.
 *
 * @param context - The boards and comments folders and the output
 * @param boardId - The board's id
 * @param kind - The item's kind
 * @param id - The item's id
 */
export function removeItem(context, boardId, kind, id) {
  deleteItem(context.boardsDir, boardId, { kind, id }, context.commentsDir);
  context.log(`Deleted ${kind} ${id} from ${boardId}.`);
}

/**
 * Drops the fields a command was not given.
 *
 * @param fields - The fields, some undefined
 * @returns The fields that have a value
 */
export function definedFields(fields) {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  );
}

/**
 * Refuses a move given both `--after` and `--first`, or neither.
 *
 * @param values - The parsed flags
 * @throws When the place is missing or doubled
 */
export function requireOnePlace({ after, first }) {
  if (Boolean(after) === Boolean(first)) {
    throw new Error('Give one of --after <id> or --first.');
  }
}

/**
 * Refuses an edit with none of its flags.
 *
 * @param values - The parsed flags
 * @param names - The flags that make a change
 * @throws When none is given
 */
export function requireSomeChange(values, names) {
  if (names.every((name) => values[name] === undefined)) {
    throw new Error(
      `Give at least one of ${names.map((n) => `--${n}`).join(', ')}.`,
    );
  }
}
