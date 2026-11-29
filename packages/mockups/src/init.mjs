// ============================================================================
// Init
// ============================================================================
//
// Sets a repository up for mockups: the `.mockups/` folder with a starter
// config, the empty shell and an example page, and the channel server in
// `.mcp.json`. Never overwrites a file that already exists.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOCKUPS_DIR_NAME } from './config.mjs';

/** The `.mcp.json` entry that starts the channel server. */
export const MCP_SERVER = {
  command: 'npx',
  args: ['--no-install', 'mockups', 'channel'],
};

/**
 * Writes the starter files into a repository, keeping any that exist.
 *
 * @param repoDir - The repository root
 * @returns Each file's path from the root, and whether it was written or kept
 */
export function initMockups(repoDir) {
  const mockupsDir = join(repoDir, MOCKUPS_DIR_NAME);
  const results = [
    writeNew(join(mockupsDir, 'config.json'), starterConfig(repoDir)),
    writeNew(join(mockupsDir, '.gitignore'), '.local/\n'),
    ...TEMPLATE_FILES.map((path) =>
      copyNew(join(TEMPLATES_DIR, path), join(mockupsDir, path)),
    ),
    addMcpServer(join(repoDir, '.mcp.json')),
  ];
  return results.map(({ file, outcome }) => ({
    path: relative(repoDir, file),
    outcome,
  }));
}

/**
 * Runs `mockups init` in the current folder and prints what it did.
 *
 * @param repoDir - The repository root
 */
export function runInit(repoDir) {
  for (const { path, outcome } of initMockups(repoDir)) {
    console.log(`${outcome.padEnd(8)} ${path}`);
  }
  console.log(`
Next:
  1. List your global stylesheets under "stylesheets" in .mockups/config.json
  2. npx mockups serve
  3. Commit .mockups/ and .mcp.json`);
}

// ---- Helpers ----------------------------------------------------------------

const TEMPLATES_DIR = fileURLToPath(new URL('../templates/', import.meta.url));

const TEMPLATE_FILES = [
  'shells/none.html',
  'pages/example/page.json',
  'pages/example/default.html',
];

/**
 * Builds the starter config for a repository.
 *
 * @param repoDir - The repository root
 * @returns The config's JSON text
 */
function starterConfig(repoDir) {
  const config = {
    name: basename(repoDir),
    port: 4700,
    stylesheets: [],
    sources: {},
  };
  return `${JSON.stringify(config, null, 2)}\n`;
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
 * Adds the channel server to `.mcp.json`, creating the file when it is missing.
 *
 * @param file - The `.mcp.json` path
 * @returns The file and whether it was written, updated or kept
 * @throws When the file exists but is not a JSON object
 */
function addMcpServer(file) {
  const exists = existsSync(file);
  const config = exists ? JSON.parse(readFileSync(file, 'utf8')) : {};
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error(`${file} must hold a JSON object.`);
  }
  if (config.mcpServers?.mockups) return { file, outcome: 'kept' };
  config.mcpServers = { ...config.mcpServers, mockups: MCP_SERVER };
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
  return { file, outcome: exists ? 'updated' : 'wrote' };
}
