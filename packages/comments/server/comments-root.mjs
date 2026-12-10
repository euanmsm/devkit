// ============================================================================
// Comments Root
// ============================================================================
//
// Finds the `.comments/` folder at the repo's root and the paths inside it:
// each source's comments folder, the shared options file, the registry of
// running servers, and the optional `config.json` with each source's hint.
//
//   .comments/
//     config.json            optional settings, tracked
//     .gitignore             ignores `.local/`
//     .local/options.json    the bar's saved choices, shared by every host
//     .local/servers/        the running servers, one `<source>.json` each
//     <source>/...           each source's comments files

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { boardsFolder, plainFolder } from './comments-store.mjs';
import { findRepoDir } from './repo.mjs';

/** The folder's name at the repo's root. */
export const COMMENTS_DIR_NAME = '.comments';

/** What applies when `config.json` is missing, or leaves a setting out. */
export const DEFAULT_CONFIG = {
  sources: {
    storybook: {
      hint: 'The file is the story; the change usually belongs in the component or page it shows.',
    },
    app: {
      hint: 'The file is the page file, and the address is its route pattern.',
    },
  },
};

/**
 * The `.comments/` folder.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The folder's absolute path
 */
export function commentsRoot(repoDir = findRepoDir()) {
  return join(repoDir, COMMENTS_DIR_NAME);
}

/**
 * The gitignored `.comments/.local/` folder, holding the options and the registry.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The folder's absolute path
 */
export function localDir(repoDir = findRepoDir()) {
  return join(commentsRoot(repoDir), '.local');
}

/**
 * The options file every host shares.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The file's absolute path
 */
export function optionsFileOf(repoDir = findRepoDir()) {
  return join(localDir(repoDir), 'options.json');
}

/**
 * The registry of running servers: a folder with one file for each.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The folder's absolute path
 */
export function registryDirOf(repoDir = findRepoDir()) {
  return join(localDir(repoDir), 'servers');
}

/**
 * One source's file in the registry, which only that source's server writes.
 *
 * @param source - The source's name, such as `storybook`, `app` or `mockups`
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The file's absolute path
 * @throws When the name is not a plain folder name
 */
export function serverFileOf(source, repoDir = findRepoDir()) {
  if (!isSourceName(source)) throw new Error(`Bad source: "${source}"`);
  return join(registryDirOf(repoDir), `${source}.json`);
}

/**
 * Tells whether a name is a valid source's: lower-case letters, digits and dashes, starting with a letter.
 *
 * @param name - Any value
 * @returns True for a valid source name
 */
export function isSourceName(name) {
  return typeof name === 'string' && SOURCE_NAME.test(name);
}

/**
 * The optional config file.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The file's absolute path
 */
export function configFileOf(repoDir = findRepoDir()) {
  return join(commentsRoot(repoDir), 'config.json');
}

/**
 * One source's comments folder: the boards layout for `mockups`, the plain one for every other source.
 *
 * @param source - The source's name, such as `storybook`, `app` or `mockups`
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The folder and its layout, for the comments store
 * @throws When the name is not a plain folder name
 */
export function commentsFolder(source, repoDir = findRepoDir()) {
  if (!SOURCE_NAME.test(source)) throw new Error(`Bad source: "${source}"`);
  const dir = join(commentsRoot(repoDir), source);
  return source === BOARDS_SOURCE ? boardsFolder(dir) : plainFolder(dir);
}

/**
 * Lists the sources with a folder under `.comments/`, sorted.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns Each source's name
 */
export function listSources(repoDir = findRepoDir()) {
  const root = commentsRoot(repoDir);
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && SOURCE_NAME.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

/**
 * Reads `config.json` over the defaults, each source's settings over its defaults.
 *
 * @param repoDir - The repo's root, when not the one found from the working directory
 * @returns The config, with a `sources` object
 * @throws When the file exists but is not a JSON object
 */
export function readConfig(repoDir = findRepoDir()) {
  const file = configFileOf(repoDir);
  const saved = existsSync(file) ? parseObject(file) : {};
  const savedSources = isObject(saved.sources) ? saved.sources : {};
  const names = new Set([
    ...Object.keys(DEFAULT_CONFIG.sources),
    ...Object.keys(savedSources),
  ]);
  const sources = Object.fromEntries(
    [...names].map((name) => [
      name,
      {
        ...DEFAULT_CONFIG.sources[name],
        ...(isObject(savedSources[name]) ? savedSources[name] : {}),
      },
    ]),
  );
  return { sources };
}

/**
 * The hint a source's comments carry to Claude, from the config.
 *
 * @param config - The config `readConfig` returns
 * @param source - The source's name
 * @returns The hint, or an empty string when it has none
 */
export function sourceHint(config, source) {
  const hint = config.sources?.[source]?.hint;
  return typeof hint === 'string' ? hint.trim() : '';
}

// ---- Helpers ----------------------------------------------------------------

/** The source whose comments use the boards layout. */
const BOARDS_SOURCE = 'mockups';

/** A source's name: lower-case letters, digits and dashes, starting with a letter. */
const SOURCE_NAME = /^[a-z][a-z0-9-]*$/;

/**
 * Reads a JSON file that must hold an object.
 *
 * @param file - The file's path
 * @returns The parsed object
 * @throws When the file is not valid JSON or not an object
 */
function parseObject(file) {
  let value;
  try {
    value = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`);
  }
  if (!isObject(value)) throw new Error(`${file} must hold a JSON object.`);
  return value;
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
