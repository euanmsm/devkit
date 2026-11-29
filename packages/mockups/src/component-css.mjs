// ============================================================================
// Component CSS
// ============================================================================
//
// Builds one stylesheet from the components' CSS modules with Lightning CSS,
// each class and keyframes name in `name.module.css` renamed to `name__<class>`.

import { readFileSync, readdirSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { transform } from 'lightningcss';

/**
 * Builds one stylesheet from every `*.module.css` under the components folder.
 *
 * @param componentsDir - The folder searched for CSS modules
 * @param stylesDir - The folder holding the global stylesheets modules compose, or null
 * @returns The combined CSS, composed global styles first
 * @throws When two modules share a name, or a module composes from another file
 */
export function buildComponentsCss(componentsDir, stylesDir) {
  const files = findModuleFiles(componentsDir);
  assertUniqueNames(files);
  const modules = files.map((file) => compileModule(file, componentsDir));
  const compositions = modules.flatMap((module) => module.compositions);
  const globals = composeGlobals(compositions, stylesDir);
  return [...globals, ...modules.map((module) => module.css)].join('\n');
}

// ---- Helpers ----------------------------------------------------------------

const MODULE_SUFFIX = '.module.css';

/**
 * Lists every CSS module under a folder, a name before the names it prefixes.
 *
 * @param dir - The folder to search
 * @returns The modules' full paths
 */
function findModuleFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((entry) => entry.endsWith(MODULE_SUFFIX))
    .map((entry) => entry.slice(0, -MODULE_SUFFIX.length))
    .sort()
    .map((entry) => join(dir, `${entry}${MODULE_SUFFIX}`));
}

/**
 * Checks no two modules share a name, so no two get the same class prefix.
 *
 * @param files - The modules' paths
 * @throws When two modules share a name
 */
function assertUniqueNames(files) {
  const seen = new Map();
  for (const file of files) {
    const name = basename(file, MODULE_SUFFIX);
    if (seen.has(name))
      throw new Error(
        `Two CSS modules are named ${name}: ${seen.get(name)}, ${file}`,
      );
    seen.set(name, file);
  }
}

/**
 * Compiles one module, renaming its classes and keyframes to `name__<local>`.
 *
 * @param file - The module's path
 * @param componentsDir - The components folder, for the module's label
 * @returns The module's CSS and the global classes its rules compose
 */
function compileModule(file, componentsDir) {
  const { code, exports } = transform({
    filename: `${basename(file, MODULE_SUFFIX)}.css`,
    code: readFileSync(file),
    cssModules: { pattern: '[name]__[local]' },
  });
  return {
    css: `/* ${relative(componentsDir, file)} */\n${code}`,
    compositions: Object.values(exports).flatMap((entry) =>
      toCompositions(entry, file),
    ),
  };
}

/**
 * Reads which global classes one exported class composes.
 *
 * @param entry - The class's entry in Lightning CSS's exports
 * @param file - The module's path, for the error
 * @returns One entry per global class, each with the class that composes it
 * @throws When the class composes from anywhere but `global`
 */
function toCompositions(entry, file) {
  return entry.composes.map((composed) => {
    if (composed.type !== 'global')
      throw new Error(`Only composes … from global is supported, in ${file}`);
    return { global: composed.name, className: entry.name };
  });
}

/**
 * Copies each composed global stylesheet with its class swapped for the classes composing it.
 *
 * @param compositions - Each global class and a class that composes it
 * @param stylesDir - The folder holding the global stylesheets, or null when none is configured
 * @returns One stylesheet per composed global class
 * @throws When a module composes a global class and no folder is configured
 */
function composeGlobals(compositions, stylesDir) {
  if (compositions.length > 0 && !stylesDir) {
    throw new Error(
      'A CSS module composes from global, so set "cssModules.globals" in .mockups/config.json.',
    );
  }
  const byGlobal = Map.groupBy(
    compositions,
    (composition) => composition.global,
  );
  return [...byGlobal].map(([global, entries]) => {
    const classNames = [
      ...new Set(entries.map((entry) => `.${entry.className}`)),
    ];
    const css = readFileSync(join(stylesDir, `${global}.css`), 'utf8');
    const composers = `:is(${classNames.join(', ')})`;
    return `/* ${global}.css, composed by ${classNames.join(', ')} */\n${css.replace(classPattern(global), composers)}`;
  });
}

/**
 * Matches a class in a selector, but not a longer class it begins.
 *
 * @param name - The class name
 * @returns A pattern matching `.name` not followed by a name character
 */
function classPattern(name) {
  return new RegExp(`\\.${name}(?![\\w-])`, 'g');
}
