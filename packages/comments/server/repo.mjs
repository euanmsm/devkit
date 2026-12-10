// ============================================================================
// Repo
// ============================================================================
//
// Finds the repo the package runs in, once installed in its `node_modules`,
// and loads the repo's `.env`. Every module finds the repo the same way.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Finds the repo's root folder: the nearest folder at or above a start with a
 * `.git`, else the nearest with a `package.json`, else the start itself.
 *
 * @param from - The folder to start from, when not the working directory
 * @returns The repo's absolute root folder
 */
export function findRepoDir(from = process.cwd()) {
  const start = resolve(from);
  return findUp(start, '.git') ?? findUp(start, 'package.json') ?? start;
}

/**
 * Loads the repo's `.env` into `process.env`, leaving set variables alone, as
 * `process.loadEnvFile` does on current Node but not on every supported one.
 *
 * @param repoDir - The repo's root folder, when not the one found from the working directory
 * @returns True when a `.env` was loaded
 */
export function loadRepoEnv(repoDir = findRepoDir()) {
  const file = join(repoDir, '.env');
  if (!existsSync(file)) return false;
  const values = parseEnv(readFileSync(file, 'utf8'));
  for (const [key, value] of Object.entries(values)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
  return true;
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Finds the nearest folder at or above a start that holds an entry.
 *
 * @param start - The absolute folder to start from
 * @param entry - The file or folder name to look for
 * @returns The folder, or null when no folder up to the root holds it
 */
function findUp(start, entry) {
  for (let dir = start; ; dir = dirname(dir)) {
    if (existsSync(join(dir, entry))) return dir;
    if (dirname(dir) === dir) return null;
  }
}
