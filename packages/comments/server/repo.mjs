// ============================================================================
// Repo
// ============================================================================
//
// Finds the repo the package runs in, once installed in its `node_modules`,
// and loads the repo's `.env`. Every module finds the repo the same way: the
// folder holding `.comments/`, which a sub-folder of a monorepo can have of
// its own.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Finds the repo's root folder, the one holding `.comments/`: the nearest
 * folder at or above a start with a `.comments/config.json`, else the nearest
 * with a `.git`, else the nearest with a `package.json`, else the start itself.
 *
 * @param from - The folder to start from, when not the working directory
 * @returns The repo's absolute root folder
 */
export function findRepoDir(from = process.cwd()) {
  const start = resolve(from);
  return (
    findUp(start, CONFIG_MARK) ??
    findUp(start, '.git') ??
    findUp(start, 'package.json') ??
    start
  );
}

/**
 * Finds the folder `comments init` sets up: the nearest folder at or above a
 * start with a `.comments/config.json`, so running it again changes nothing
 * elsewhere, else the nearest with a `package.json`, whose scripts it adds
 * to, else the nearest with a `.git`, else the start itself. A sub-folder
 * with a `package.json` of its own, such as one package of a monorepo, so
 * gets its own `.comments/`, which `findRepoDir` then finds from inside it.
 *
 * @param from - The folder to start from, when not the working directory
 * @returns The absolute folder to write `.comments/` into
 */
export function findInitDir(from = process.cwd()) {
  const start = resolve(from);
  return (
    findUp(start, CONFIG_MARK) ??
    findUp(start, 'package.json') ??
    findUp(start, '.git') ??
    start
  );
}

/**
 * Finds the folder whose `.comments/` a `--root <dir>` option names.
 *
 * @param dir - The folder as given, absolute or relative to `base`
 * @param base - The folder a relative `dir` is taken from
 * @returns The absolute folder
 * @throws When the folder doesn't exist
 */
export function rootFromOption(dir, base = process.cwd()) {
  const root = resolve(base, dir);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`--root ${dir}: no folder at ${root}`);
  }
  return root;
}

/**
 * Takes `--root <dir>` out of a command's arguments, wherever it sits.
 *
 * @param args - The command's arguments
 * @param base - The folder a relative `dir` is taken from
 * @returns The folder it names, absolute, or undefined without one; and the other arguments
 * @throws When `--root` has no folder after it, or the folder doesn't exist
 */
export function takeRootOption(args, base = process.cwd()) {
  const at = args.indexOf('--root');
  if (at === -1) return { root: undefined, rest: args };
  const dir = args[at + 1];
  if (!dir || dir.startsWith('--')) {
    throw new Error('Give a folder after --root, such as --root apps/web');
  }
  return {
    root: rootFromOption(dir, base),
    rest: [...args.slice(0, at), ...args.slice(at + 2)],
  };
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

/** The file that marks a folder's `.comments/` as set up. */
const CONFIG_MARK = join('.comments', 'config.json');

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
