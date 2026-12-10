// ============================================================================
// Comments CLI
// ============================================================================
//
// Lists the open comments under `.comments/`, grouped by source, then by
// address, or by board then frame for mockups; resolves one by id with a note
// of what changed; and sets a repo up with `init`. The `comments` bin runs it,
// and starts the channel itself.

import { commentsFolder, listSources } from '../server/comments-root.mjs';
import { listOpenComments, resolveComment } from '../server/comments-store.mjs';
import { initComments, NEXT_STEPS } from '../server/init.mjs';
import { findInitDir, findRepoDir, takeRootOption } from '../server/repo.mjs';

/**
 * Runs the command the arguments name against the repo's `.comments/` folder:
 * the one `--root <dir>` names, else the one found from the working
 * directory, which for `init` is the folder it sets up.
 *
 * @param setup - The arguments, and the repo's root when not the one `--root` names or the working directory gives
 */
export function runCommentsCli({ args, repoDir }) {
  let root;
  let words;
  try {
    ({ root, rest: words } = takeRootOption(args));
  } catch (error) {
    fail(error.message);
  }
  const [command, ...rest] = words;
  repoDir ??= root ?? (command === 'init' ? findInitDir() : findRepoDir());
  switch (command) {
    case undefined:
      printOpenComments(repoDir);
      break;
    case 'list':
      printOpenComments(repoDir, rest[0]);
      break;
    case 'resolve':
      resolveById(rest, repoDir);
      break;
    case 'init':
      printInit(repoDir);
      break;
    case '--help':
    case '-h':
    case 'help':
      console.log(USAGE);
      break;
    default:
      fail(`Unknown command "${command}". Run with --help for usage.`);
  }
}

// ---- Helpers ----------------------------------------------------------------

const HEADING_WIDTH = 48;

const USAGE = `Usage:
  comments [list] [source]                List every open comment, or one source's
  comments resolve <id> "<what changed>"  Resolve a comment with a note;
                                          add --source <name> when two sources share the id
  comments init                           Set the repo up for comments
  comments channel                        Run the channel server for Claude Code
  comments --help                         Show this help

Options:
  --root <dir>   Use <dir>/.comments/, such as one app's in a monorepo. Without it,
                 the nearest folder up with .comments/config.json, else the repo's root

In a repo, run it as npm run comments, or npm run comments -- resolve <id> "<what changed>".`;

const COLOR = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

const CODES = { bold: 1, dim: 2, red: 31, green: 32, blue: 34, magenta: 35 };

/**
 * Prints every open comment, grouped by source, then for each source's layout, with a closing count.
 *
 * @param repoDir - The repo's root
 * @param only - The one source to list, when given
 */
function printOpenComments(repoDir, only) {
  const sources = listSources(repoDir)
    .filter((source) => !only || source === only)
    .map((source) => {
      const folder = commentsFolder(source, repoDir);
      return { source, folder, entries: listOpenComments(folder) };
    })
    .filter(({ entries }) => entries.length > 0);
  if (sources.length === 0) {
    console.log(paint('green', 'No open comments.'));
    return;
  }
  for (const { source, folder, entries } of sources) {
    console.log(formatSource(source));
    const groups =
      folder.layout === 'boards'
        ? groupByBoard(entries).map(formatBoard)
        : entries.map(formatAddress);
    for (const group of groups) console.log(group);
  }
  console.log(formatTotal(sources));
}

/**
 * Formats a source's heading rule, such as `── storybook ─────`.
 *
 * @param source - The source's name
 * @returns The line to print
 */
function formatSource(source) {
  const rule = '─'.repeat(Math.max(2, HEADING_WIDTH - source.length - 4));
  return `${paint('dim', '──')} ${paint('bold', source)} ${paint('dim', rule)}`;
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
 * Formats one board's heading, its board notes, then each frame with its HTML file when known.
 *
 * @param group - The board's id and its addresses with open comments
 * @returns The lines to print, joined
 */
function formatBoard({ board, addresses }) {
  const total = addresses.reduce((sum, each) => sum + each.comments.length, 0);
  const heading = `${paint('bold', board.padEnd(HEADING_WIDTH - 1))} ${paint('dim', `${total} open`)}`;
  const lines = addresses.flatMap(({ address, comments }) => {
    const frame = address.split('/')[2];
    const rows = comments.map((comment) => formatComment(comment, '    '));
    if (!frame) return rows;
    const file = comments.find((comment) => comment.file)?.file;
    const fileText = file ? `  ${paint('dim', file)}` : '';
    return [`  ${paint('bold', frame)}${fileText}`, ...rows];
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
 * Formats the closing count of comments, and of the files and boards they are in.
 *
 * @param sources - Each source's folder and its addresses with open comments
 * @returns The line to print
 */
function formatTotal(sources) {
  let total = 0;
  let files = 0;
  let boards = 0;
  for (const { folder, entries } of sources) {
    total += entries.reduce((sum, each) => sum + each.comments.length, 0);
    if (folder.layout === 'boards') boards += groupByBoard(entries).length;
    else files += entries.length;
  }
  const places = [
    files ? plural(files, 'file') : '',
    boards ? plural(boards, 'board') : '',
  ].filter(Boolean);
  return `${plural(total, 'open comment')} in ${places.join(' and ')}.`;
}

/**
 * Resolves the open comment with an id, in whichever source holds it.
 *
 * @param args - The id, the resolution, and `--source <name>` anywhere among them
 * @param repoDir - The repo's root
 */
function resolveById(args, repoDir) {
  const { source, words } = takeSourceFlag(args);
  const [id, ...rest] = words;
  const resolution = rest.join(' ').trim();
  if (!id) fail('Give a comment id: resolve <id> "<what changed>"');
  if (!resolution) fail(`Give a resolution: resolve ${id} "<what changed>"`);
  const match = findCommentById(id, repoDir, source);
  resolveComment(match.address, id, resolution, match.folder);
  console.log(
    `${paint('green', '✓')} Resolved ${id} on ${match.address} in ${match.source}`,
  );
}

/**
 * Takes `--source <name>` out of the arguments.
 *
 * @param args - The words after `resolve`
 * @returns The source named, if any, and the other words
 */
function takeSourceFlag(args) {
  const at = args.indexOf('--source');
  if (at === -1) return { source: undefined, words: args };
  const source = args[at + 1];
  if (!source) fail('Give a source after --source, such as --source storybook');
  return { source, words: [...args.slice(0, at), ...args.slice(at + 2)] };
}

/**
 * Finds the one address, in one source, with an open comment of this id.
 *
 * @param id - The comment's id
 * @param repoDir - The repo's root
 * @param only - The one source to look in, when given
 * @returns The source, its comments folder and the address
 */
function findCommentById(id, repoDir, only) {
  const matches = listSources(repoDir)
    .filter((source) => !only || source === only)
    .flatMap((source) => {
      const folder = commentsFolder(source, repoDir);
      return listOpenComments(folder)
        .filter((entry) => entry.comments.some((each) => each.id === id))
        .map((entry) => ({ source, folder, address: entry.address }));
    });
  if (matches.length === 0) fail(`No open comment with id ${id}.`);
  const sources = [...new Set(matches.map((match) => match.source))];
  if (sources.length > 1) {
    fail(
      `Comment id ${id} is in more than one source: ${sources.join(', ')}. Give --source <name>.`,
    );
  }
  if (matches.length > 1) {
    const addresses = matches.map((match) => match.address).join(', ');
    fail(`Comment id ${id} is at more than one address: ${addresses}`);
  }
  return matches[0];
}

/**
 * Sets the repo up for comments and prints what was made and what comes next.
 *
 * @param repoDir - The repo's root
 */
function printInit(repoDir) {
  let results;
  try {
    results = initComments({ repoDir });
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  for (const { path, outcome } of results) {
    console.log(`${outcome.padEnd(8)} ${path}`);
  }
  console.log(`\n${NEXT_STEPS}`);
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
