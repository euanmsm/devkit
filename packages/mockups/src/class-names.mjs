// ============================================================================
// Readable Class Names
// ============================================================================
//
// Names each CSS module class `name__class` in a dev server, as the mockups
// do, so comment selectors read the same in both. Classes outside the
// configured components folder, where names like `page` repeat, also carry a
// short hash.

import { createHash } from 'node:crypto';
import { basename, relative, sep } from 'node:path';
import { loadMockups } from './config.mjs';

/**
 * Builds a `generateScopedName` for Vite's `css.modules` setting.
 *
 * @param cwd - The folder to search for `.mockups/` from
 * @returns A function naming one class from its local name and module path
 */
export function readableClassNames(cwd = process.cwd()) {
  const { repoDir, cssModules } = loadMockups(cwd);
  const componentsDir = cssModules ? cssModules.dir + sep : null;
  return (local, filename) => {
    const file = filename.split('?')[0] ?? filename;
    const name = basename(file, '.module.css');
    if (componentsDir && file.startsWith(componentsDir)) {
      return `${name}__${local}`;
    }
    return `${name}__${local}__${shortHash(relative(repoDir, file))}`;
  };
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Hashes a module's path from the repository root.
 *
 * @param path - The module's path from the repository root
 * @returns Five hex characters
 */
function shortHash(path) {
  return createHash('sha256')
    .update(path.split(sep).join('/'))
    .digest('hex')
    .slice(0, 5);
}
