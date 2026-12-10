// ============================================================================
// Readable Class Names
// ============================================================================
//
// Names each CSS module class `name__class`, as the mockups do, so comment
// selectors read the same in both. Classes outside the component library,
// where names like `page` repeat, also carry a short hash.

import { createHash } from 'node:crypto';
import { basename, relative } from 'node:path';
import { findRepoDir } from './repo.mjs';

/**
 * Names one CSS module class.
 *
 * @param local - The class as written, such as `title`
 * @param filename - The module's path, possibly with a query
 * @param setup - The component library's folder from the repo root, such as `packages/components`, and the repo's root when not the one found from the working directory
 * @returns `button__title` in the component library, `page__title__1a2b3` elsewhere
 */
export function readableClassName(
  local,
  filename,
  { componentsDir, repoDir = findRepoDir() } = {},
) {
  const file = filename.split('?')[0] ?? filename;
  const name = basename(file, '.module.css');
  if (componentsDir && file.includes(`/${trimSlashes(componentsDir)}/`)) {
    return `${name}__${local}`;
  }
  return `${name}__${local}__${shortHash(file, repoDir)}`;
}

/**
 * Builds a namer for Vite's `css.modules.generateScopedName`.
 *
 * @param setup - The component library's folder from the repo root, and the repo's root when not the one found from the working directory
 * @returns A function from a class and its module's path to the class's name
 */
export function readableClassNames({ componentsDir, repoDir = findRepoDir() }) {
  return (local, filename) =>
    readableClassName(local, filename, { componentsDir, repoDir });
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Hashes a module's path from the repo root, for module names used more than once.
 *
 * @param file - The module's path
 * @param repoDir - The repo's root
 * @returns Five hex characters
 */
function shortHash(file, repoDir) {
  return createHash('sha256')
    .update(relative(repoDir, file))
    .digest('hex')
    .slice(0, 5);
}

/**
 * Drops a folder's leading and trailing slashes.
 *
 * @param dir - A folder such as `packages/components/`
 * @returns The folder, such as `packages/components`
 */
function trimSlashes(dir) {
  return dir.replace(/^\/+|\/+$/g, '');
}
