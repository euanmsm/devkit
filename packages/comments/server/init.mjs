// ============================================================================
// Init
// ============================================================================
//
// Sets a repo up for comments: the `.comments/` folder with its config and
// `.gitignore`, the `comments` npm script, and the channel server in
// `.mcp.json`. Never overwrites a file, script or server that exists, so it is
// safe to run again. Mockups' own init calls it first.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import {
  commentsRoot,
  configFileOf,
  DEFAULT_CONFIG,
  localDir,
} from './comments-root.mjs';
import { findInitDir } from './repo.mjs';

/** The `.mcp.json` entry that starts the comments channel server. */
export const MCP_SERVER = {
  command: 'npx',
  args: ['--no-install', 'comments', 'channel'],
};

/** The `package.json` script init adds when absent. */
export const PACKAGE_SCRIPTS = { comments: 'comments' };

/** What to do once init has run: Storybook, an app, and the channel. */
export const NEXT_STEPS = `Next:
  Storybook: add '@euanmsm/comments/storybook' to "addons" in .storybook/main.
  An app:    add commentsPlugin() from '@euanmsm/comments/vite' to vite.config,
             and call startPageComments() from '@euanmsm/comments/app' in dev.
  Channels:  add this to ~/.zshrc, so comments reach a connected Claude session:

${indent(zshrcSnippet(), 4)}

  Commit .comments/, .mcp.json and package.json. The README in
  node_modules/@euanmsm/comments covers each step.`;

/**
 * Writes the comments setup into a repo, keeping anything that exists.
 *
 * @param setup - The folder to set up, when not the one `findInitDir` finds from the working directory
 * @returns Each path from the folder, and whether it was `wrote`, `updated`, `kept` or `skipped`
 * @throws When `.mcp.json` or `package.json` exists but is not a JSON object
 */
export function initComments({ repoDir = findInitDir() } = {}) {
  const config = `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`;
  return [
    writeNew(configFileOf(repoDir), config),
    writeNew(join(commentsRoot(repoDir), '.gitignore'), '.local/\n'),
    makeFolder(localDir(repoDir)),
    addScripts(join(repoDir, 'package.json')),
    addMcpServer(join(repoDir, '.mcp.json')),
  ].map(({ file, outcome }) => ({ path: relative(repoDir, file), outcome }));
}

/**
 * The `~/.zshrc` function that starts `claude` with the comments channel in
 * any repo whose `.mcp.json` lists it, and plainly everywhere else.
 *
 * @returns The shell function's lines, joined
 */
export function zshrcSnippet() {
  return `claude() {
  local root=$(git rev-parse --show-toplevel 2>/dev/null)
  if [[ -n $root ]] && grep -q '"comments"' "$root/.mcp.json" 2>/dev/null; then
    COMMENTS_CHANNEL=1 MCP_PROTOCOL_NEGOTIATION=legacy \\
      command claude --dangerously-load-development-channels server:comments "$@"
  else
    command claude "$@"
  fi
}`;
}

// ---- Helpers ----------------------------------------------------------------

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
 * Makes a folder unless it already exists.
 *
 * @param dir - The folder's path
 * @returns The folder and whether it was written or kept
 */
function makeFolder(dir) {
  if (existsSync(dir)) return { file: dir, outcome: 'kept' };
  mkdirSync(dir, { recursive: true });
  return { file: dir, outcome: 'wrote' };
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
  const indentText = /^[ \t]+/m.exec(readFileSync(file, 'utf8'))?.[0] ?? '  ';
  writeFileSync(file, `${JSON.stringify(pkg, null, indentText)}\n`);
  return { file, outcome: 'updated' };
}

/**
 * Adds the channel server to `.mcp.json`, creating the file when it is missing.
 *
 * @param file - The `.mcp.json` path
 * @returns The file and whether it was written, updated or kept
 * @throws When the file exists but is not a JSON object
 */
function addMcpServer(file) {
  const exists = existsSync(file);
  const config = exists ? readJsonObject(file) : {};
  if (config.mcpServers?.comments) return { file, outcome: 'kept' };
  config.mcpServers = { ...config.mcpServers, comments: MCP_SERVER };
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
  return { file, outcome: exists ? 'updated' : 'wrote' };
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

/**
 * Indents every line of a text.
 *
 * @param text - The text
 * @param spaces - How many spaces go before each line
 * @returns The indented text
 */
function indent(text, spaces) {
  const pad = ' '.repeat(spaces);
  return text
    .split('\n')
    .map((line) => pad + line)
    .join('\n');
}
