// ============================================================================
// Boards Frame Commands
// ============================================================================
//
// The boards CLI's commands for a board's frames. Each write goes through the
// boards module's validator and writer.

import { editItem } from '../server/board-changes.mjs';
import { runAddFrame } from './boards-add-frame.mjs';
import { parseHeight, parseWidth } from './boards-args.mjs';
import {
  changeBoard,
  definedFields,
  FLAG,
  removeItem,
  REQUIRED_TEXT,
  requireSomeChange,
  TEXT,
} from './boards-command-steps.mjs';
import { editFrame, moveFrame } from './boards-edits.mjs';

/** The frame commands by name, in the order the help lists them. */
export const FRAME_COMMANDS = {
  'add-frame': {
    usage:
      'add-frame <board> <frame> --title <t> [--section <s>] [--after <frame>] [--route <r>] [--description <d>] [--notes <n>] [--width <n|fit>] [--height <n>] [--shell <name>]',
    summary: 'Add a frame and make its HTML file from a shell',
    args: ['board', 'id'],
    options: {
      title: REQUIRED_TEXT,
      section: TEXT,
      after: TEXT,
      route: TEXT,
      description: TEXT,
      notes: TEXT,
      width: TEXT,
      height: TEXT,
      shell: TEXT,
    },
    run: runAddFrame,
  },
  'edit-frame': {
    usage:
      'edit-frame <board> <frame> [--title <t>] [--description <d>] [--notes <n>] [--route <r>] [--width <n|fit>] [--height <n>]',
    summary:
      "Change a frame's title, description, notes, route, width or height",
    args: ['board', 'id'],
    options: {
      title: TEXT,
      description: TEXT,
      notes: TEXT,
      route: TEXT,
      width: TEXT,
      height: TEXT,
    },
    run: runEditFrame,
  },
  'move-frame': {
    usage:
      'move-frame <board> <frame> [--section <s> | --no-section] [--after <frame> | --first]',
    summary: 'Move a frame to another section or place in order',
    args: ['board', 'id'],
    options: { section: TEXT, 'no-section': FLAG, after: TEXT, first: FLAG },
    run: runMoveFrame,
  },
  'delete-frame': {
    usage: 'delete-frame <board> <frame>',
    summary: 'Delete a frame with its HTML and comments',
    args: ['board', 'id'],
    run: ({ board, id }, context) => removeItem(context, board, 'frame', id),
  },
};

// ---- Helpers ----------------------------------------------------------------

const WORDS = ['title', 'description', 'notes'];
const LOOKS = ['route', 'width', 'height'];

/**
 * Changes a frame's title, description and notes, then its route and size.
 *
 * @param values - The frame's id and the fields to change
 * @param context - The boards folder and the output
 */
function runEditFrame(values, context) {
  const { board, id, route, width, height } = values;
  requireSomeChange(values, [...WORDS, ...LOOKS]);
  if (WORDS.some((key) => values[key] !== undefined)) {
    const words = Object.fromEntries(WORDS.map((key) => [key, values[key]]));
    editItem(
      context.boardsDir,
      board,
      definedFields({ kind: 'frame', id, ...words }),
    );
  }
  if (LOOKS.every((key) => values[key] === undefined)) return;
  changeBoard(context, board, (current) =>
    editFrame(current, {
      id,
      route,
      width: parseWidth(width),
      height: parseHeight(height),
    }),
  );
}

/**
 * Moves a frame, checking it was given one section choice and one place at most.
 *
 * @param values - The frame's id, section and place
 * @param context - The boards folder and the output
 * @throws When both a section and `--no-section` are given
 */
function runMoveFrame(values, context) {
  const noSection = values['no-section'];
  if (values.section && noSection) {
    throw new Error('Give --section or --no-section, not both.');
  }
  if (values.after && values.first) {
    throw new Error('Give --after or --first, not both.');
  }
  requireSomeChange(values, ['section', 'no-section', 'after', 'first']);
  changeBoard(context, values.board, (board) =>
    moveFrame(board, { ...values, noSection }),
  );
}
