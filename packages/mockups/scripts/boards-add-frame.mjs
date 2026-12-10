// ============================================================================
// Add Frame
// ============================================================================
//
// The boards CLI's `add-frame`: writes the frame's HTML file with its shell
// line, then saves the board, removing the file again if the board is refused.

import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { isId } from '../server/board-rules.mjs';
import { frameFile, readBoard, writeBoard } from '../server/boards.mjs';
import { parseHeight, parseWidth } from './boards-args.mjs';
import { addFrame } from './boards-edits.mjs';

/**
 * Adds a frame and makes its HTML file from a shell.
 *
 * @param values - The frame's fields and its shell
 * @param context - The boards and shells folders and the output
 * @throws When the board refuses the frame
 */
export function runAddFrame(
  { shell = 'none', width, height, ...values },
  context,
) {
  const board = readBoard(context.boardsDir, values.board);
  const next = addFrame(board, {
    ...values,
    width: parseWidth(width),
    height: parseHeight(height),
  });
  const file = newFrameFile(context.boardsDir, values.board, values.id);
  requireShell(context.shellsDir, shell);
  writeFileSync(file, `<!-- shell: ${shell} -->\n`);
  try {
    writeBoard(context.boardsDir, values.board, next);
  } catch (error) {
    rmSync(file);
    throw error;
  }
  context.log(`Added frame ${values.id}. Write its HTML in ${file}`);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Gives the HTML file a new frame gets, refusing a bad id or an existing file.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @param frameId - The frame's id
 * @returns The file's path
 * @throws When the id is not kebab-case or the file exists
 */
function newFrameFile(boardsDir, boardId, frameId) {
  if (!isId(frameId)) {
    throw new Error(`Frame id "${frameId}" is not kebab-case.`);
  }
  const file = frameFile(boardsDir, boardId, frameId);
  if (existsSync(file)) throw new Error(`${basename(file)} already exists.`);
  return file;
}

/**
 * Refuses a shell with no file in the shells folder.
 *
 * @param shellsDir - The shells folder
 * @param shell - The shell's name
 * @throws When there is no such shell
 */
function requireShell(shellsDir, shell) {
  const shells = readdirSync(shellsDir)
    .filter((file) => file.endsWith('.html'))
    .map((file) => file.replace(/\.html$/, ''));
  if (!shells.includes(shell)) {
    throw new Error(`No shell "${shell}". Shells: ${shells.join(', ')}.`);
  }
}
