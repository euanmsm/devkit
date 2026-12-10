// ============================================================================
// Comments CLI
// ============================================================================
//
// Lists the open comments in one comments folder grouped by address, or by
// board then frame for the boards folder, or resolves one by id with a note.

import { join, relative } from 'node:path';
import {
  listOpenComments,
  plainFolder,
  resolveComment,
} from '../server/comments-store.mjs';
import { findRepoDir } from '../server/repo.mjs';

/**
 * Runs the command the arguments name against one comments folder.
 *
 * @param setup - The arguments, a plain comments folder or a `folder` with its layout, the npm command for the help text, and the repo's root, which printed paths are relative to, when not the one found from the working directory
 */
export function runCommentsCli({
  args,
  commentsDir = '',
  folder = plainFolder(commentsDir),
  command: npm,
  repoDir = findRepoDir(),
}) {
  const [command, ...rest] = args;
  switch (command) {
    case undefined:
      printOpenComments(folder, repoDir);
      break;
    case 'resolve':
      resolveById(rest, folder);
      break;
    case '--help':
    case '-h':
      console.log(usage(npm));
      break;
    default:
      fail(`Unknown command "${command}". Run with --help for usage.`);
  }
}

// ---- Helpers ----------------------------------------------------------------

const HEADING_WIDTH = 48;

const COLOR = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

const CODES = { bold: 1, dim: 2, red: 31, green: 32, blue: 34, magenta: 35 };

/**
 * Prints every open comment, grouped for the folder's layout, with a closing count.
 *
 * @param folder - The comments folder
 * @param repoDir - The repo's root
 */
function printOpenComments(folder, repoDir) {
  const entries = listOpenComments(folder);
  if (entries.length === 0) {
    console.log(paint('green', 'No open comments.'));
    return;
  }
  const groups =
    folder.layout === 'boards'
      ? groupByBoard(entries).map((board) =>
          formatBoard(board, folder, repoDir),
        )
      : entries.map(formatAddress);
  for (const group of groups) console.log(group);
  console.log(formatTotal(entries, folder));
}

/**
 * Gathers each frame and board note under its board.
 *
 * @param entries - Each address with open comments, sorted
 * @returns Each board's id and its addresses with open comments
 */
function groupByBoard(entries) {
  const boards = new Map();
  for (const entry of entries) {
    const board = entry.address.split('/')[1];
    boards.set(board, [...(boards.get(board) ?? []), entry]);
  }
  return [...boards].map(([board, addresses]) => ({ board, addresses }));
}

/**
 * Formats one board's heading, its board notes, then each frame with its HTML file.
 *
 * @param group - The board's id and its addresses with open comments
 * @param folder - The boards folder
 * @param repoDir - The repo's root, which the HTML file's path is relative to
 * @returns The lines to print, joined
 */
function formatBoard({ board, addresses }, folder, repoDir) {
  const total = addresses.reduce((sum, each) => sum + each.comments.length, 0);
  const heading = `${paint('bold', board.padEnd(HEADING_WIDTH - 1))} ${paint('dim', `${total} open`)}`;
  const lines = addresses.flatMap(({ address, comments }) => {
    const frame = address.split('/')[2];
    const rows = comments.map((comment) => formatComment(comment, '    '));
    if (!frame) return rows;
    const file = relative(repoDir, join(folder.dir, board, `${frame}.html`));
    return [`  ${paint('bold', frame)}  ${paint('dim', file)}`, ...rows];
  });
  return [heading, ...lines].join('\n');
}

/**
 * Formats one address's heading, its source file when known, and its comments.
 *
 * @param entry - The address and its open comments
 * @returns The lines to print, joined
 */
function formatAddress({ address, comments }) {
  const heading = paint('bold', address.padEnd(HEADING_WIDTH - 1));
  const count = paint('dim', `${comments.length} open`);
  const file = comments.find((comment) => comment.file)?.file;
  const fileLine = file ? [`  ${paint('dim', file)}`] : [];
  const rows = comments.map((comment) => formatComment(comment, '  '));
  return [`${heading} ${count}`, ...fileLine, ...rows].join('\n');
}

/**
 * Formats one comment as its id and where it was left, then its note.
 *
 * @param comment - The comment
 * @param indent - The spaces before the id
 * @returns The two lines to print, joined
 */
function formatComment(comment, indent) {
  const under = ' '.repeat(indent.length + comment.id.length + 2);
  const place = paint('blue', describePlace(comment));
  return `${indent}${paint('magenta', comment.id)}  ${place}\n${under}${comment.note}`;
}

/**
 * Says where a comment was left: a board note's point, or its element.
 *
 * @param comment - The comment
 * @returns Words such as `board note at 120, 40` or `.button  "Save"`
 */
function describePlace({ at, selector, text }) {
  return at ? `board note at ${at.x}, ${at.y}` : `${selector}  "${text}"`;
}

/**
 * Formats the closing count of comments, and of boards or files.
 *
 * @param entries - Each address with open comments
 * @param folder - The comments folder
 * @returns The line to print
 */
function formatTotal(entries, folder) {
  const total = entries.reduce((sum, each) => sum + each.comments.length, 0);
  const places =
    folder.layout === 'boards'
      ? plural(groupByBoard(entries).length, 'board')
      : plural(entries.length, 'file');
  return `${plural(total, 'open comment')} in ${places}.`;
}

/**
 * Resolves the open comment with an id, wherever it is.
 *
 * @param args - The id and the resolution
 * @param folder - The comments folder
 */
function resolveById([id, ...words], folder) {
  const resolution = words.join(' ').trim();
  if (!id) fail('Give a comment id: resolve <id> "<resolution>"');
  if (!resolution) fail(`Give a resolution: resolve ${id} "<what changed>"`);
  const address = findAddressOf(id, folder);
  resolveComment(address, id, resolution, folder);
  console.log(`${paint('green', '✓')} Resolved ${id} on ${address}`);
}

/**
 * Finds the one address with an open comment of this id.
 *
 * @param id - The comment's id
 * @param folder - The comments folder
 * @returns The address
 */
function findAddressOf(id, folder) {
  const matches = listOpenComments(folder).filter((entry) =>
    entry.comments.some((comment) => comment.id === id),
  );
  if (matches.length === 0) fail(`No open comment with id ${id}.`);
  if (matches.length > 1) {
    const addresses = matches.map((entry) => entry.address).join(', ');
    fail(`Comment id ${id} is at more than one address: ${addresses}`);
  }
  return matches[0].address;
}

/**
 * Builds the help text for an npm command.
 *
 * @param npm - The command, such as `npm run comments:mockups`
 * @returns The usage lines
 */
function usage(npm) {
  return `Usage:
  ${npm}                                 List every open comment
  ${npm} -- resolve <id> "<resolution>"  Resolve a comment with a note
  ${npm} -- --help                       Show this help`;
}

/**
 * Prints an error and exits with a failure code.
 *
 * @param message - What went wrong
 */
function fail(message) {
  console.error(paint('red', message));
  process.exit(1);
}

/**
 * Wraps text in a terminal colour when stdout is a terminal.
 *
 * @param color - The colour's name in `CODES`
 * @param text - The text
 * @returns The text, coloured or as it was
 */
function paint(color, text) {
  return COLOR ? `\u001b[${CODES[color]}m${text}\u001b[0m` : text;
}

/**
 * Counts a noun, adding an "s" for any count but one.
 *
 * @param count - The count
 * @param noun - The singular noun
 * @returns The count and the noun
 */
function plural(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
