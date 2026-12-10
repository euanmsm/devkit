// ============================================================================
// CSS Imports
// ============================================================================
//
// Points a stylesheet's `@import` of a bare npm package, such as
// `@fontsource/roboto/400.css`, at a server address, since a browser can't
// resolve a package name, and finds the file such an address names.

import { existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';

/**
 * Rewrites each `@import` of a bare package to an address under a prefix.
 *
 * `@import "fonts/x.css"` is relative in CSS, but reads like a package, so an
 * import is only taken for a package when `isPackage` finds it as one.
 *
 * @param css - The stylesheet's text
 * @param prefix - The address packages are served under, such as `/_/modules/`
 * @param isPackage - Tells whether a bare import names a package file that exists
 * @returns The stylesheet, its relative, absolute and remote imports unchanged
 */
export function rewriteBareImports(css, prefix, isPackage) {
  return css.replaceAll(IMPORT_PATTERN, (match, url, quote, specifier) =>
    isBare(specifier) && isPackage(specifier)
      ? `@import ${url ?? ''}${quote}${prefix}${specifier}${quote}`
      : match,
  );
}

/**
 * Finds the file a package path names in a repo, from its `node_modules`.
 *
 * @param repoDir - The repo's root
 * @param specifier - The package path, such as `@fontsource/roboto/400.css`
 * @returns The file's absolute path, or null when there is none
 */
export function resolveRepoModule(repoDir, specifier) {
  if (!isBare(specifier) || specifier.split('/').includes('..')) return null;
  const modulesDir = join(repoDir, 'node_modules');
  const direct = resolve(modulesDir, specifier);
  if (direct.startsWith(modulesDir + sep) && isFile(direct)) return direct;
  try {
    return createRequire(join(repoDir, 'package.json')).resolve(specifier);
  } catch {
    return null;
  }
}

// ---- Helpers ----------------------------------------------------------------

/** `@import "x"`, `@import 'x'` and `@import url("x")`, capturing `url(`, the quote and `x`. */
const IMPORT_PATTERN = /@import\s+(url\(\s*)?(["'])([^"']+)\2/g;

/**
 * Tells whether an import names a package rather than a path or a URL.
 *
 * @param specifier - The imported address
 * @returns True for `pkg/file.css` and `@scope/pkg/file.css`, false for `./x.css`, `/x.css` and `https:…`
 */
function isBare(specifier) {
  return (
    !/^[./]/.test(specifier) &&
    !/^[a-z][a-z0-9+.-]*:/i.test(specifier) &&
    /^(@[\w.-]+\/)?[\w.-]+(\/|$)/.test(specifier)
  );
}

/**
 * Tells whether a path is a file.
 *
 * @param path - The path
 * @returns True when it exists and is a file
 */
function isFile(path) {
  return existsSync(path) && statSync(path).isFile();
}
