// ============================================================================
// Config
// ============================================================================
//
// Finds the repo's `.mockups/` folder and reads its `config.json` into the
// absolute paths and settings the server and every command share. The boards'
// comments and the saved options live in the `.comments/` folder the comments
// package finds from the same place, so `comments` and mockups always agree.

import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import {
  commentsFolder,
  findRepoDir,
  optionsFileOf,
} from '@euanmsm/comments/server';

/** The folder at the repo's root holding the boards, shells and settings. */
export const MOCKUPS_DIR_NAME = '.mockups';

/** The source mockups' comments are saved under, in `.comments/<source>/`. */
export const COMMENTS_SOURCE = 'mockups';

/** The port the server listens on when `MOCKUPS_PORT` is unset. */
export const DEFAULT_PORT = 6008;

/**
 * Finds the nearest `.mockups/config.json` at or above a folder and reads it.
 *
 * @param start - The folder to search up from
 * @returns The repo's mockups settings, every path absolute
 * @throws When no `.mockups/config.json` sits at or above the folder, or it is invalid
 */
export function loadMockups(start = process.cwd()) {
  const repoDir = findMockupsRepo(start);
  if (!repoDir) {
    throw new Error(
      `No ${MOCKUPS_DIR_NAME}/config.json in ${resolve(start)} or any folder above it. Run \`npx mockups init\` at the repo's root.`,
    );
  }
  return buildMockups(repoDir, readConfig(repoDir));
}

/**
 * Finds the nearest folder at or above another that holds `.mockups/config.json`.
 *
 * @param start - The folder to search up from
 * @returns The folder, or null when there is none
 */
export function findMockupsRepo(start = process.cwd()) {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (existsSync(join(dir, MOCKUPS_DIR_NAME, 'config.json'))) return dir;
    if (dirname(dir) === dir) return null;
  }
}

/**
 * Turns a parsed config into absolute paths and checked settings. The
 * comments go in the `.comments/` that `findRepoDir` finds from the folder
 * holding `.mockups/`: the nearest with a `.comments/config.json`, else the
 * repo's root, the same one `comments` uses from there.
 *
 * @param repoDir - The folder holding `.mockups/`
 * @param config - The parsed `config.json`
 * @returns The settings: folders, the folder holding `.comments/`, the comments folder, the options file, the name, the stylesheets and the CSS modules
 * @throws When a setting has the wrong type
 */
export function buildMockups(repoDir, config) {
  const mockupsDir = join(repoDir, MOCKUPS_DIR_NAME);
  const commentsRepoDir = findRepoDir(repoDir);
  return {
    repoDir,
    commentsRepoDir,
    mockupsDir,
    boardsDir: process.env.MOCKUPS_BOARDS_DIR
      ? resolve(process.env.MOCKUPS_BOARDS_DIR)
      : join(mockupsDir, 'boards'),
    shellsDir: join(mockupsDir, 'shells'),
    commentsDir: commentsFolder(COMMENTS_SOURCE, commentsRepoDir).dir,
    optionsFile: optionsFileOf(commentsRepoDir),
    name: optionalString(config, 'name') ?? basename(repoDir),
    stylesheets: readStylesheets(config),
    cssModules: readCssModules(repoDir, config.cssModules),
  };
}

/**
 * Reads the port the server listens on.
 *
 * @returns `MOCKUPS_PORT`, or 6008 when it is unset
 */
export function readPort() {
  return Number(process.env.MOCKUPS_PORT) || DEFAULT_PORT;
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Reads and parses `.mockups/config.json`.
 *
 * @param repoDir - The repo's root
 * @returns The parsed config
 * @throws When the file is not a JSON object
 */
function readConfig(repoDir) {
  const file = join(repoDir, MOCKUPS_DIR_NAME, 'config.json');
  let config;
  try {
    config = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`);
  }
  if (!isObject(config)) throw new Error(`${file} must hold a JSON object.`);
  return config;
}

/**
 * Reads the stylesheets every frame links, in order.
 *
 * @param config - The parsed config
 * @returns Each stylesheet's path from the repo's root
 * @throws When the setting is not a list of strings
 */
function readStylesheets(config) {
  const list = config.stylesheets ?? [];
  if (!Array.isArray(list) || !list.every((each) => typeof each === 'string')) {
    throw new Error('"stylesheets" must be a list of paths.');
  }
  return list.map(toRepoPath);
}

/**
 * Reads where the component CSS modules live, when the repo has them.
 *
 * @param repoDir - The repo's root
 * @param entry - The raw `cssModules` setting
 * @returns The modules folder and the folder they compose from, or null
 * @throws When the setting is not an object with a `dir`
 */
function readCssModules(repoDir, entry) {
  if (entry === undefined || entry === null) return null;
  if (!isObject(entry) || typeof entry.dir !== 'string') {
    throw new Error('"cssModules" must be an object with a "dir".');
  }
  const globals = optionalString(entry, 'globals');
  return {
    dir: join(repoDir, toRepoPath(entry.dir)),
    globals: globals ? join(repoDir, toRepoPath(globals)) : null,
  };
}

/**
 * Reads an optional string setting.
 *
 * @param entry - The object holding it
 * @param key - The setting's name
 * @returns The string, or undefined when it is not set
 * @throws When it is set to something other than a string
 */
function optionalString(entry, key) {
  const value = entry[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw new Error(`"${key}" must be a string.`);
  return value;
}

/**
 * Normalises a path from the repo's root, refusing ones that leave it.
 *
 * @param path - The path as written in the config
 * @returns The path with forward slashes and no leading `./`
 * @throws When the path is absolute or climbs out of the repo
 */
function toRepoPath(path) {
  const clean = path.replaceAll('\\', '/').replace(/^\.\//, '');
  if (clean.startsWith('/') || clean.split('/').includes('..')) {
    throw new Error(`"${path}" must be a path inside the repo.`);
  }
  return clean;
}

/**
 * Tells whether a value is a JSON object.
 *
 * @param value - Any value
 * @returns True for an object that is not an array or null
 */
function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
