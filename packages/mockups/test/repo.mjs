// ============================================================================
// Test Repository
// ============================================================================
//
// Builds a throwaway repository with a `.mockups/` folder for the tests.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * Makes a temporary repository holding a config and any other files given.
 *
 * @param config - The `.mockups/config.json` contents
 * @param files - Other files by their path from the root
 * @returns The root and a function that deletes it
 */
export function makeRepo(config = {}, files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'mockups-'));
  writeFiles(root, {
    '.mockups/config.json': JSON.stringify(config),
    ...files,
  });
  return { root, remove: () => rmSync(root, { recursive: true, force: true }) };
}

/**
 * Writes files under a folder, making their parent folders.
 *
 * @param root - The folder
 * @param files - Each file's text by its path from the folder
 */
export function writeFiles(root, files) {
  for (const [path, text] of Object.entries(files)) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}
