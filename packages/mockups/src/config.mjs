// ============================================================================
// Config
// ============================================================================
//
// Finds the repository's `.mockups/` folder and reads its `config.json` into
// the absolute paths and settings every command shares.

import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

/** The folder at the repository root holding mockups, comments and settings. */
export const MOCKUPS_DIR_NAME = '.mockups';

/** The port variable the mockups server reads when the config names none. */
export const DEFAULT_PORT_ENV = 'MOCKUPS_PORT';

/**
 * Finds the nearest `.mockups/config.json` at or above a folder and reads it.
 *
 * @param start - The folder to search up from
 * @returns The repository's mockups settings, every path absolute
 * @throws When no `.mockups/config.json` sits at or above the folder, or it is invalid
 */
export function loadMockups(start = process.cwd()) {
  const repoDir = findRepoDir(start);
  if (!repoDir) {
    throw new Error(
      `No ${MOCKUPS_DIR_NAME}/config.json in ${resolve(start)} or any folder above it. Run \`npx mockups init\` at the repository root.`,
    );
  }
  return buildContext(repoDir, readConfig(repoDir));
}

/**
 * Finds the nearest folder at or above another that holds `.mockups/config.json`.
 *
 * @param start - The folder to search up from
 * @returns The folder, or null when there is none
 */
export function findRepoDir(start) {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, MOCKUPS_DIR_NAME, 'config.json'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Reads the port a server listens on, from its variable or its fixed number.
 *
 * @param server - The `portEnv` and `port` the config gives it
 * @returns The port, or null when neither is set
 */
export function resolvePort({ portEnv, port }) {
  const fromEnv = Number(process.env[portEnv]);
  if (fromEnv) return fromEnv;
  return port ?? null;
}

/**
 * Loads the repository's `.env` into the process, leaving set variables alone.
 *
 * @param repoDir - The repository root
 */
export function loadEnvFile(repoDir) {
  const file = join(repoDir, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Reads and parses `.mockups/config.json`.
 *
 * @param repoDir - The repository root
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
 * Turns the raw config into absolute paths and checked settings.
 *
 * @param repoDir - The repository root
 * @param config - The parsed config
 * @returns The settings every command shares
 * @throws When a setting has the wrong type
 */
function buildContext(repoDir, config) {
  const mockupsDir = join(repoDir, MOCKUPS_DIR_NAME);
  const localDir = join(mockupsDir, '.local');
  return {
    repoDir,
    mockupsDir,
    pagesDir: join(mockupsDir, 'pages'),
    shellsDir: join(mockupsDir, 'shells'),
    localDir,
    optionsFile: join(localDir, 'options.json'),
    name: optionalString(config, 'name') ?? basename(repoDir),
    server: readServer(config, 'the mockups server'),
    stylesheets: readStylesheets(config),
    cssModules: readCssModules(repoDir, config.cssModules),
    sources: readSources(mockupsDir, config.sources),
  };
}

/**
 * Reads a server's port variable and fixed port.
 *
 * @param entry - The config object holding `portEnv` and `port`
 * @param what - What the server is, for error messages
 * @returns The variable's name and the fixed port, which may be undefined
 * @throws When either has the wrong type
 */
function readServer(entry, what) {
  const portEnv = optionalString(entry, 'portEnv') ?? DEFAULT_PORT_ENV;
  const port = entry.port;
  if (port !== undefined && !(Number.isInteger(port) && port > 0)) {
    throw new Error(`The port for ${what} must be a positive whole number.`);
  }
  return { portEnv, port };
}

/**
 * Reads the stylesheets every state links, in order.
 *
 * @param config - The parsed config
 * @returns Each stylesheet's path from the repository root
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
 * Reads where the component CSS modules live, when the repository has them.
 *
 * @param repoDir - The repository root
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
 * Reads the other dev servers whose comment bar saves into `.mockups/comments/`.
 *
 * @param mockupsDir - The `.mockups` folder
 * @param entry - The raw `sources` setting
 * @returns Each source's name, port, noun and comments folder
 * @throws When the setting or a source is not an object, or a name is unsafe
 */
function readSources(mockupsDir, entry) {
  if (entry === undefined) return [];
  if (!isObject(entry)) throw new Error('"sources" must be an object.');
  return Object.entries(entry).map(([name, source]) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || name === 'resolve') {
      throw new Error(
        `The source name "${name}" must be lowercase letters, digits and dashes, and not "resolve".`,
      );
    }
    if (!isObject(source))
      throw new Error(`Source "${name}" must be an object.`);
    return {
      name,
      ...readServer({ portEnv: '', ...source }, `source "${name}"`),
      noun: optionalString(source, 'noun') ?? 'page',
      commentsDir: join(mockupsDir, 'comments', name),
    };
  });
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
 * Normalises a path from the repository root, refusing ones that leave it.
 *
 * @param path - The path as written in the config
 * @returns The path with forward slashes and no leading `./`
 * @throws When the path is absolute or climbs out of the repository
 */
function toRepoPath(path) {
  const clean = path.replaceAll('\\', '/').replace(/^\.\//, '');
  if (clean.startsWith('/') || clean.split('/').includes('..')) {
    throw new Error(`"${path}" must be a path inside the repository.`);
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
