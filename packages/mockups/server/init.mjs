// ============================================================================
// Init
// ============================================================================
//
// Sets a repo up for mockups: first the comments setup, from the comments
// package (the `.comments/` folder, the `comments` npm script and the channel
// server in `.mcp.json`), then the `.mockups/` folder with a starter config,
// the empty shell and an example board, the npm scripts and the Claude Code
// skill. Never overwrites a file, server or script that exists, except a skill
// file the package itself manages.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initComments } from '@euanmsm/comments/init';
import { commentsFolder } from '@euanmsm/comments/server';
import { runBoardsCli } from '../scripts/boards-cli.mjs';
import { frameFile } from './boards.mjs';
import { COMMENTS_SOURCE, MOCKUPS_DIR_NAME } from './config.mjs';
import { syncSkill } from './skill.mjs';

/** The `package.json` scripts init adds, each only when absent. */
export const PACKAGE_SCRIPTS = {
  mockups: 'mockups dev',
  boards: 'mockups boards',
};

/**
 * Writes the comments setup, then the starter files, into a repo, keeping any that exist.
 *
 * @param repoDir - The repo's root
 * @returns Each file's path from the root, and whether it was written, updated, kept or skipped
 */
export async function initMockups(repoDir) {
  const comments = initComments({ repoDir });
  const mockupsDir = join(repoDir, MOCKUPS_DIR_NAME);
  const results = [
    writeNew(join(mockupsDir, 'config.json'), starterConfig(repoDir)),
    copyNew(
      join(TEMPLATES_DIR, 'shells/none.html'),
      join(mockupsDir, 'shells/none.html'),
    ),
    await addExampleBoard(repoDir, mockupsDir),
    addScripts(join(repoDir, 'package.json')),
  ].map(({ file, outcome }) => ({ path: relative(repoDir, file), outcome }));
  return mergeByPath([...comments, ...results, addSkill(repoDir)]);
}

/**
 * Runs `mockups init` in a folder and prints what it did and what comes next.
 *
 * @param repoDir - The repo's root
 */
export async function runInit(repoDir) {
  let results;
  try {
    results = await initMockups(repoDir);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
    return;
  }
  for (const { path, outcome } of results) {
    console.log(`${outcome.padEnd(8)} ${path}`);
  }
  console.log(`
Next:
  1. List your global stylesheets under "stylesheets" in .mockups/config.json
  2. npm run mockups, and open the address it prints
  3. Commit .comments/, .mockups/, .mcp.json, package.json and
     .claude/skills/mockups/

The setup guide, node_modules/@euanmsm/mockups/docs/setup.md, covers each step,
and sending comments straight to a Claude session with the comments channel.
The package's README explains boards, frames and the canvas.`);
}

// ---- Helpers ----------------------------------------------------------------

/** Init outcomes from least to most change, so a merge keeps the biggest. */
const OUTCOME_RANK = ['skipped', 'kept', 'updated', 'wrote'];

/**
 * Lists each path once, where comments' init and this one both touched it,
 * such as `package.json`, keeping its first place and its biggest change.
 *
 * @param results - Each path and its outcome, possibly repeated
 * @returns Each path once, in first-seen order
 */
function mergeByPath(results) {
  const merged = new Map();
  for (const { path, outcome } of results) {
    const earlier = merged.get(path);
    if (
      !earlier ||
      OUTCOME_RANK.indexOf(outcome) > OUTCOME_RANK.indexOf(earlier.outcome)
    ) {
      merged.set(path, { path, outcome });
    }
  }
  return [...merged.values()];
}

const TEMPLATES_DIR = fileURLToPath(new URL('../templates/', import.meta.url));

const EXAMPLE_BOARD = 'example';

/** The example board's frames' HTML, after the shell line `add-frame` writes. */
const EXAMPLE_FRAMES = {
  welcome: `<!-- note: The first page someone sees. Copy this board, then delete it. -->
<main class="welcome">
  <h1>Welcome</h1>
  <p>Each frame is a plain HTML file in .mockups/boards/example/.</p>
  <button class="welcome-button">Get started</button>
</main>
`,
  card: `<article class="card">
  <h2>A card</h2>
  <p>A fit frame shrinks to its content's size.</p>
</article>
`,
};

const EXAMPLE_CSS = `/* The example board's own styles. Every frame on the board links them. */
body {
  margin: 0;
  font-family: system-ui, sans-serif;
  color: #1f2328;
  background: #ffffff;
}
.welcome {
  padding: 64px;
}
.welcome-button {
  padding: 8px 16px;
  border: 0;
  border-radius: 6px;
  color: #ffffff;
  background: #0969da;
  font: inherit;
}
.card {
  width: 320px;
  padding: 16px 24px;
  border: 1px solid #d0d7de;
  border-radius: 8px;
}
`;

/**
 * Builds the starter config for a repo: its name and no stylesheets yet.
 *
 * @param repoDir - The repo's root
 * @returns The config's JSON text
 */
function starterConfig(repoDir) {
  const config = { name: basename(repoDir), stylesheets: [] };
  return `${JSON.stringify(config, null, 2)}\n`;
}

/**
 * Makes the example board with the boards CLI, so it is valid, unless the folder exists.
 *
 * @param repoDir - The repo's root
 * @param mockupsDir - The `.mockups` folder
 * @returns The board's folder and whether it was written or kept
 * @throws When the boards CLI refuses a step
 */
async function addExampleBoard(repoDir, mockupsDir) {
  const boardsDir = join(mockupsDir, 'boards');
  const boardDir = join(boardsDir, EXAMPLE_BOARD);
  if (existsSync(boardDir)) return { file: boardDir, outcome: 'kept' };
  mkdirSync(boardsDir, { recursive: true });
  const context = {
    boardsDir,
    commentsDir: commentsFolder(COMMENTS_SOURCE, repoDir).dir,
    shellsDir: join(mockupsDir, 'shells'),
    log: () => {},
    error: (text) => {
      throw new Error(text);
    },
  };
  for (const words of EXAMPLE_STEPS) {
    await runBoardsCli(words, context);
  }
  for (const [frameId, html] of Object.entries(EXAMPLE_FRAMES)) {
    const file = frameFile(boardsDir, EXAMPLE_BOARD, frameId);
    writeFileSync(file, `${readFileSync(file, 'utf8')}${html}`);
  }
  writeFileSync(join(boardDir, 'board.css'), EXAMPLE_CSS);
  return { file: boardDir, outcome: 'wrote' };
}

/** The boards commands that make the example board. */
const EXAMPLE_STEPS = [
  [
    'new-board',
    EXAMPLE_BOARD,
    '--title',
    'Example',
    '--description',
    'A board to copy, then delete.',
  ],
  ['add-section', EXAMPLE_BOARD, 'pages', '--title', 'Pages'],
  ['add-section', EXAMPLE_BOARD, 'parts', '--title', 'Parts'],
  [
    'add-frame',
    EXAMPLE_BOARD,
    'welcome',
    '--title',
    'Welcome',
    '--section',
    'pages',
    '--route',
    '/',
    '--notes',
    'A page frame is a 1440 × 900 window, and its page scrolls inside it.',
  ],
  [
    'add-frame',
    EXAMPLE_BOARD,
    'card',
    '--title',
    'Card',
    '--section',
    'parts',
    '--width',
    'fit',
    '--description',
    'One component on its own',
  ],
];

/**
 * Writes the Claude Code skill, keeping a copy someone took over by hand.
 *
 * @param repoDir - The repo's root
 * @returns The skill's path and whether it was written, updated or kept
 */
function addSkill(repoDir) {
  const { path, outcome } = syncSkill(repoDir);
  const outcomes = { wrote: 'wrote', updated: 'updated' };
  return { path, outcome: outcomes[outcome] ?? 'kept' };
}

/**
 * Writes a file unless it already exists.
 *
 * @param file - The file's path
 * @param text - What to write
 * @returns The file and whether it was written or kept
 */
function writeNew(file, text) {
  if (existsSync(file)) return { file, outcome: 'kept' };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return { file, outcome: 'wrote' };
}

/**
 * Copies a template unless the target already exists.
 *
 * @param from - The template's path
 * @param to - The target's path
 * @returns The target and whether it was written or kept
 */
function copyNew(from, to) {
  if (existsSync(to)) return { file: to, outcome: 'kept' };
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  return { file: to, outcome: 'wrote' };
}

/**
 * Adds each npm script the repo lacks to `package.json`.
 *
 * @param file - The `package.json` path
 * @returns The file and whether it was updated or kept, or skipped when there is none
 * @throws When the file is not a JSON object
 */
function addScripts(file) {
  if (!existsSync(file)) return { file, outcome: 'skipped' };
  const pkg = readJsonObject(file);
  const scripts = { ...pkg.scripts };
  const missing = Object.entries(PACKAGE_SCRIPTS).filter(
    ([name]) => !(name in scripts),
  );
  if (missing.length === 0) return { file, outcome: 'kept' };
  pkg.scripts = { ...scripts, ...Object.fromEntries(missing) };
  const indent = /^[ \t]+/m.exec(readFileSync(file, 'utf8'))?.[0] ?? '  ';
  writeFileSync(file, `${JSON.stringify(pkg, null, indent)}\n`);
  return { file, outcome: 'updated' };
}

/**
 * Reads a JSON file that must hold an object.
 *
 * @param file - The file's path
 * @returns The parsed object
 * @throws When the file is not valid JSON or not an object
 */
function readJsonObject(file) {
  let value;
  try {
    value = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${file} must hold a JSON object.`);
  }
  return value;
}
