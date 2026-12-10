// ============================================================================
// Repository Root and Config
// ============================================================================
//
// Finds the consuming repository's root and reads this tool's config file out
// of it. The tool runs from inside node_modules, so neither can be derived
// from its own location.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/**
 * Walks up from a directory to the nearest one holding a `.git` entry.
 *
 * @param start - Directory to search from, defaulting to the process cwd
 * @returns The repository root
 * @throws When no ancestor holds a `.git` entry
 */
export function repoRoot(start = process.cwd()) {
  let dir = resolve(start);

  for (;;) {
    if (existsSync(join(dir, '.git'))) return dir;

    const up = dirname(dir);
    if (up === dir) throw new Error(`No git repository above ${start}`);
    dir = up;
  }
}

/**
 * Reads a JSON config file from the repository's .devkit directory.
 *
 * @param name - Config file name, such as `dead-code.json`
 * @param fallback - Value to return when the file is absent
 * @param root - Repository root, defaulting to a discovered one
 * @returns The parsed config, or the fallback
 * @throws When the file exists but does not parse
 */
export function loadConfig(name, fallback = null, root = repoRoot()) {
  const path = join(root, '.devkit', name);
  if (!existsSync(path)) return fallback;

  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`${path} is not valid JSON — ${error.message}`);
  }
}
