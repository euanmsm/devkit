// ============================================================================
// Boards Commands
// ============================================================================
//
// Every command the boards CLI runs: its words, flags, help line, and what it
// does. This file holds the board, section and render commands.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { deleteBoard } from '../server/board-changes.mjs';
import { listBoards, readBoard, writeBoard } from '../server/boards.mjs';
import {
  changeBoard,
  editTitled,
  FLAG,
  removeItem,
  REQUIRED_TEXT,
  requireOnePlace,
  TEXT,
} from './boards-command-steps.mjs';
import { addSection, createBoard, moveSection } from './boards-edits.mjs';
import { FRAME_COMMANDS } from './boards-frame-commands.mjs';
import { formatBoard, formatBoardList } from './boards-print.mjs';

/** Each command by name, in the order the help lists them. */
export const COMMANDS = {
  list: {
    usage: 'list',
    summary: 'List every board',
    run: (_values, context) =>
      context.log(
        formatBoardList(listBoards(context.boardsDir, context.commentsDir)),
      ),
  },
  show: {
    usage: 'show <board>',
    summary: "Print a board's sections and frames",
    args: ['board'],
    run: ({ board }, context) =>
      context.log(formatBoard(board, readBoard(context.boardsDir, board))),
  },
  'new-board': {
    usage: 'new-board <board> --title <t> [--description <d>]',
    summary: 'Make an empty board',
    args: ['board'],
    options: { title: REQUIRED_TEXT, description: TEXT },
    run: runNewBoard,
  },
  'edit-board': {
    usage: 'edit-board <board> [--title <t>] [--description <d>]',
    summary: "Change a board's title or description",
    args: ['board'],
    options: { title: TEXT, description: TEXT },
    run: ({ board, title, description }, context) =>
      editTitled(context, board, {
        kind: 'board',
        id: board,
        title,
        description,
      }),
  },
  'delete-board': {
    usage: 'delete-board <board>',
    summary: 'Delete a board with every frame and comment on it',
    args: ['board'],
    run: ({ board }, context) => {
      deleteBoard(context.boardsDir, board, context.commentsDir);
      context.log(`Deleted board ${board}.`);
    },
  },
  'add-section': {
    usage:
      'add-section <board> <section> --title <t> [--description <d>] [--after <section>]',
    summary: 'Add a section, at the end or after another',
    args: ['board', 'id'],
    options: { title: REQUIRED_TEXT, description: TEXT, after: TEXT },
    run: (values, context) =>
      changeBoard(context, values.board, (board) => addSection(board, values)),
  },
  'edit-section': {
    usage: 'edit-section <board> <section> [--title <t>] [--description <d>]',
    summary: "Change a section's title or description",
    args: ['board', 'id'],
    options: { title: TEXT, description: TEXT },
    run: ({ board, id, title, description }, context) =>
      editTitled(context, board, { kind: 'section', id, title, description }),
  },
  'move-section': {
    usage: 'move-section <board> <section> (--after <section> | --first)',
    summary: 'Reorder a section',
    args: ['board', 'id'],
    options: { after: TEXT, first: FLAG },
    run: (values, context) => {
      requireOnePlace(values);
      changeBoard(context, values.board, (board) => moveSection(board, values));
    },
  },
  'delete-section': {
    usage: 'delete-section <board> <section>',
    summary: 'Delete a section, moving its frames onto the board',
    args: ['board', 'id'],
    run: ({ board, id }, context) => removeItem(context, board, 'section', id),
  },
  ...FRAME_COMMANDS,
  render: {
    usage: 'render <board> [frame] [--out <file.png>]',
    summary: 'Save a PNG of the board, or of one frame full screen',
    args: ['board', 'frame?'],
    options: { out: TEXT },
    run: runRender,
  },
};

// ---- Helpers ----------------------------------------------------------------

/**
 * Makes a board, refusing one that already exists.
 *
 * @param values - The board's id, title and description
 * @param context - The boards folder and the output
 * @throws When the board exists
 */
function runNewBoard({ board: boardId, title, description }, context) {
  if (existsSync(join(context.boardsDir, boardId, 'board.json'))) {
    throw new Error(`Board ${boardId} already exists.`);
  }
  writeBoard(context.boardsDir, boardId, createBoard({ title, description }));
  context.log(`Made board ${boardId}.`);
}

/**
 * Renders a board or frame to a PNG and prints its path.
 *
 * @param values - The board, the frame, and the PNG's path
 * @param context - The boards folder, the renderer and the output
 * @throws When the frame is not on the board
 */
async function runRender({ board, frame, out }, context) {
  const { frames } = readBoard(context.boardsDir, board);
  if (frame && !frames.some((item) => item.id === frame)) {
    throw new Error(`No frame "${frame}" on ${board}.`);
  }
  const file = await context.render({
    boardsDir: context.boardsDir,
    board,
    frame,
    out,
  });
  context.log(file);
}
