// ============================================================================
// Repository Root
// ============================================================================
//
// Finds the consuming repository's root. The tool runs from inside
// node_modules, so the root cannot be derived from its own location.

import { existsSync } from 'node:fs';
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
