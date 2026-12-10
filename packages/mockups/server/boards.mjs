// ============================================================================
// Boards
// ============================================================================
//
// Reads the boards folder: each `<board>/board.json` is a board, each frame it
// lists is a `<frame>.html` beside it, and every write goes through a temp file.
// A board's comments sit apart, in `<board>/` under the comments folder.

import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { isId, listBoardProblems } from './board-rules.mjs';

/** A board that is missing, an item that is missing, or a change that breaks the rules. */
export class BoardError extends Error {
  /**
   * Makes an error with a code and the problems behind it.
   *
   * @param code - `board_not_found`, `not_found`, `invalid_board` or `invalid_change`
   * @param message - What went wrong
   * @param problems - Each rule the board breaks
   */
  constructor(code, message, problems = []) {
    super(message);
    /** The kind of failure. */
    this.code = code;
    /** Each rule the board breaks. */
    this.problems = problems;
  }
}

/**
 * Lists every board, sorted by id, with frame and open-comment counts.
 *
 * @param boardsDir - The boards folder
 * @param commentsDir - The boards' comments folder, `.comments/mockups/`
 * @returns Each board's id, title, description, frame count and open comments
 */
export function listBoards(boardsDir, commentsDir) {
  return listBoardIds(boardsDir).map((id) => {
    const board = readBoard(boardsDir, id);
    const open = countBoardComments(commentsDir, id, board);
    return {
      id,
      title: board.title,
      description: board.description ?? '',
      frames: board.frames.length,
      open: open.board + Object.values(open.frames).reduce(sum, 0),
    };
  });
}

/**
 * Reads one board's `board.json`.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @returns The parsed board
 * @throws When the id is not kebab-case or the board has no `board.json`
 */
export function readBoard(boardsDir, boardId) {
  const file = boardFile(boardsDir, boardId);
  if (!existsSync(file)) {
    throw new BoardError('board_not_found', `No board ${boardId}`);
  }
  return JSON.parse(readFileSync(file, 'utf8'));
}

/**
 * Lists every rule a board breaks, including frames with no HTML file.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param board - The board to check
 * @returns Each problem, empty when the board is valid
 */
export function validateBoard(boardsDir, boardId, board) {
  if (!isId(boardId)) return [`Board id "${boardId}" is not kebab-case`];
  const problems = listBoardProblems(board);
  if (problems.length > 0) return problems;
  return board.frames
    .filter((frame) => !existsSync(frameFile(boardsDir, boardId, frame.id)))
    .map((frame) => `Frame "${frame.id}" has no file ${frame.id}.html`);
}

/**
 * Validates a board and writes its `board.json` through a temporary file.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param board - The board to save
 * @throws When the board breaks a rule
 */
export function writeBoard(boardsDir, boardId, board) {
  const problems = validateBoard(boardsDir, boardId, board);
  if (problems.length > 0) {
    throw new BoardError('invalid_board', problems.join('\n'), problems);
  }
  const dir = join(boardsDir, boardId);
  const temporary = join(
    dir,
    `.board.json.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );
  mkdirSync(dir, { recursive: true });
  writeFileSync(temporary, `${JSON.stringify(board, null, 2)}\n`);
  renameSync(temporary, boardFile(boardsDir, boardId));
}

/**
 * Reads a board with its open-comment counts.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param commentsDir - The boards' comments folder, `.comments/mockups/`
 * @returns The board, its id, and open comments for the board and per frame
 * @throws When the board does not exist
 */
export function readBoardWithComments(boardsDir, boardId, commentsDir) {
  const board = readBoard(boardsDir, boardId);
  const open = countBoardComments(commentsDir, boardId, board);
  return { id: boardId, ...board, open };
}

/**
 * Finds what a comment address names: `/<board>/<frame>` or `/<board>`.
 *
 * @param boardsDir - The boards folder
 * @param address - The address
 * @returns The board id, frame id or null, and the file, or null when nothing is there
 */
export function findAddress(boardsDir, address) {
  const [boardId, frameId, ...rest] = String(address).slice(1).split('/');
  if (!address.startsWith('/') || rest.length > 0 || !isId(boardId)) {
    return null;
  }
  if (!existsSync(boardFile(boardsDir, boardId))) return null;
  if (frameId === undefined) {
    return { board: boardId, frame: null, file: boardFile(boardsDir, boardId) };
  }
  const board = readBoard(boardsDir, boardId);
  if (!board.frames.some((frame) => frame.id === frameId)) return null;
  const file = frameFile(boardsDir, boardId, frameId);
  return existsSync(file) ? { board: boardId, frame: frameId, file } : null;
}

/**
 * Gives a frame's HTML file.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param frameId - The frame's id
 * @returns The file's path
 */
export function frameFile(boardsDir, boardId, frameId) {
  return join(boardsDir, boardId, `${frameId}.html`);
}

/**
 * Gives the comments file for a frame, or for the board's own notes.
 *
 * @param commentsDir - The boards' comments folder, `.comments/mockups/`
 * @param boardId - The board's id
 * @param frameId - The frame's id, or `board` for the board's notes
 * @returns The file's path
 */
export function commentsFile(commentsDir, boardId, frameId) {
  return join(commentsDir, boardId, `${frameId}${COMMENTS_SUFFIX}`);
}

// ---- Helpers ----------------------------------------------------------------

const COMMENTS_SUFFIX = '.comments.json';

/**
 * Finds every folder in the boards folder that holds a `board.json`.
 *
 * @param boardsDir - The boards folder
 * @returns Each board's id, sorted
 */
function listBoardIds(boardsDir) {
  if (!existsSync(boardsDir)) return [];
  return readdirSync(boardsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && isId(entry.name))
    .map((entry) => entry.name)
    .filter((id) => existsSync(boardFile(boardsDir, id)))
    .sort();
}

/**
 * Gives a board's `board.json` path.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @returns The file's path
 * @throws When the id is not kebab-case
 */
function boardFile(boardsDir, boardId) {
  if (!isId(boardId)) {
    throw new BoardError('board_not_found', `Bad board id "${boardId}"`);
  }
  return join(boardsDir, boardId, 'board.json');
}

/**
 * Counts open comments on the board itself and on each of its frames.
 *
 * @param commentsDir - The boards' comments folder
 * @param boardId - The board's id
 * @param board - The parsed board
 * @returns The board's own count and a count per frame id
 */
function countBoardComments(commentsDir, boardId, board) {
  const frames = Object.fromEntries(
    board.frames.map((frame) => [
      frame.id,
      countOpen(commentsFile(commentsDir, boardId, frame.id)),
    ]),
  );
  return {
    board: countOpen(commentsFile(commentsDir, boardId, 'board')),
    frames,
  };
}

/**
 * Counts the open comments in one comments file.
 *
 * @param file - The comments file's path
 * @returns How many are open, zero when there is no file
 */
function countOpen(file) {
  if (!existsSync(file)) return 0;
  const comments = JSON.parse(readFileSync(file, 'utf8'));
  return comments.filter((comment) => comment.status === 'open').length;
}

/**
 * Adds two numbers, for `reduce`.
 *
 * @param total - The running total
 * @param count - The next count
 * @returns Their sum
 */
function sum(total, count) {
  return total + count;
}
