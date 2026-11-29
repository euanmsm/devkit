// ============================================================================
// Comments CLI
// ============================================================================
//
// Lists the open comments in one comments folder grouped by state path, or
// resolves one by id with a note of what changed. The mockups and every other
// source share it, as `mockups comments [<source>]`.

import { listOpenComments, resolveComment } from './comments-store.mjs';

/**
 * Runs `mockups comments`, picking the folder from an optional source name.
 *
 * @param args - The arguments after `comments`
 * @param mockups - The repository's mockups settings
 */
export function runComments(args, mockups) {
  const source = mockups.sources.find((each) => each.name === args[0]);
  const isFlag = args[0]?.startsWith('-');
  if (!source && args[0] && args[0] !== 'resolve' && !isFlag) {
    const names = mockups.sources.map((each) => each.name).join(', ');
    fail(
      `No source named "${args[0]}" in .mockups/config.json${names ? `. Sources: ${names}` : ''}.`,
    );
  }
  runCommentsCli({
    args: source ? args.slice(1) : args,
    commentsDir: source ? source.commentsDir : mockups.pagesDir,
    command: source
      ? `npx mockups comments ${source.name}`
      : 'npx mockups comments',
  });
}

/**
 * Runs the command the arguments name against one comments folder.
 *
 * @param setup - The command-line arguments, the comments folder, and the command for the help text
 */
export function runCommentsCli({ args, commentsDir, command: fullCommand }) {
  const [command, ...rest] = args;
  switch (command) {
    case undefined:
      printOpenComments(commentsDir);
      break;
    case 'resolve':
      resolveById(rest, commentsDir);
      break;
    case '--help':
    case '-h':
      console.log(usage(fullCommand));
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
 * Prints every open comment, grouped by state path, with a closing count.
 *
 * @param commentsDir - The comments folder
 */
function printOpenComments(commentsDir) {
  const states = listOpenComments(commentsDir);
  if (states.length === 0) {
    console.log(paint('green', 'No open comments.'));
    return;
  }
  for (const state of states) console.log(formatState(state));
  console.log(formatTotal(states));
}

/**
 * Formats one state's heading, its source file when known, and its comments.
 *
 * @param state - The state path and its open comments
 * @returns The lines to print, joined
 */
function formatState({ statePath, comments }) {
  const path = paint('bold', statePath.padEnd(HEADING_WIDTH - 1));
  const count = paint('dim', `${comments.length} open`);
  const file = comments.find((comment) => comment.file)?.file;
  const fileLine = file ? [`  ${paint('dim', file)}`] : [];
  return [`${path} ${count}`, ...fileLine, ...comments.map(formatComment)].join(
    '\n',
  );
}

/**
 * Formats one comment as its id, selector and text, then its note.
 *
 * @param comment - The comment
 * @returns The two lines to print, joined
 */
function formatComment({ id, selector, text, note }) {
  const indent = ' '.repeat(id.length + 4);
  const element = `${paint('blue', selector)}  "${text}"`;
  return `  ${paint('magenta', id)}  ${element}\n${indent}${note}`;
}

/**
 * Formats the closing count of comments and states.
 *
 * @param states - Each state with open comments
 * @returns The line to print
 */
function formatTotal(states) {
  const total = states.reduce((sum, state) => sum + state.comments.length, 0);
  return `${plural(total, 'open comment')} on ${plural(states.length, 'state')}.`;
}

/**
 * Resolves the open comment with an id, wherever it is.
 *
 * @param args - The id and the resolution
 * @param commentsDir - The comments folder
 */
function resolveById([id, ...words], commentsDir) {
  const resolution = words.join(' ').trim();
  if (!id) fail('Give a comment id: resolve <id> "<resolution>"');
  if (!resolution) fail(`Give a resolution: resolve ${id} "<what changed>"`);
  const statePath = findStateOf(id, commentsDir);
  resolveComment(statePath, id, resolution, commentsDir);
  console.log(`${paint('green', '✓')} Resolved ${id} on ${statePath}`);
}

/**
 * Finds the one state with an open comment of this id.
 *
 * @param id - The comment's id
 * @param commentsDir - The comments folder
 * @returns The state path
 */
function findStateOf(id, commentsDir) {
  const matches = listOpenComments(commentsDir).filter((state) =>
    state.comments.some((comment) => comment.id === id),
  );
  if (matches.length === 0) fail(`No open comment with id ${id}.`);
  if (matches.length > 1) {
    const paths = matches.map((state) => state.statePath).join(', ');
    fail(`Comment id ${id} is on more than one state: ${paths}`);
  }
  return matches[0].statePath;
}

/**
 * Builds the help text for a comments command.
 *
 * @param command - The command, such as `npx mockups comments storybook`
 * @returns The usage lines
 */
function usage(command) {
  return `Usage:
  ${command}                              List every open comment
  ${command} resolve <id> "<resolution>"  Resolve a comment with a note
  ${command} --help                       Show this help`;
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
