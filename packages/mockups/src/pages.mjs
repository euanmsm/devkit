// ============================================================================
// Pages
// ============================================================================
//
// Reads the pages folder: each `page.json` is a page at its folder's path, and
// each state it lists is a `<name>.html` beside it.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { readComments } from './comments-store.mjs';

/**
 * Lists every page and its states, sorted by path, with open-comment counts.
 *
 * @param pagesDir - The pages folder
 * @returns Each page's path and its states that have a file
 */
export function listMockups(pagesDir) {
  return listPagePaths(pagesDir).map((pagePath) => ({
    path: pagePath,
    states: readPage(pagesDir, pagePath)
      .states.filter((name) => existsSync(stateFile(pagesDir, pagePath, name)))
      .map((name) => toStateEntry(pagesDir, pagePath, name)),
  }));
}

/**
 * Finds the state an address opens, such as `/classes/[classId]/recall/loaded`.
 *
 * @param pagesDir - The pages folder
 * @param address - The decoded address
 * @returns The page path, state name and HTML file, or null when there is none
 */
export function findState(pagesDir, address) {
  const segments = address.split('/').filter(Boolean);
  if (segments.length === 0 || segments.some(isUnsafeSegment)) return null;
  const stateName = segments.pop();
  const pagePath = `/${segments.join('/')}`;
  if (!existsSync(join(pagesDir, pagePath, 'page.json'))) return null;
  if (!readPage(pagesDir, pagePath).states.includes(stateName)) return null;
  const htmlFile = stateFile(pagesDir, pagePath, stateName);
  return existsSync(htmlFile) ? { pagePath, stateName, htmlFile } : null;
}

/**
 * Lists the states a `page.json` names that have no HTML file.
 *
 * @param pagesDir - The pages folder
 * @returns Each missing state's path
 */
export function listMissingStates(pagesDir) {
  return listPagePaths(pagesDir).flatMap((pagePath) =>
    readPage(pagesDir, pagePath)
      .states.filter((name) => !existsSync(stateFile(pagesDir, pagePath, name)))
      .map((name) => joinStatePath(pagePath, name)),
  );
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Finds every folder under the pages folder holding a `page.json`.
 *
 * @param pagesDir - The pages folder
 * @returns Each page's path, sorted
 */
function listPagePaths(pagesDir) {
  if (!existsSync(pagesDir)) return [];
  return readdirSync(pagesDir, { recursive: true })
    .map((file) => String(file).split(sep).join('/'))
    .filter((file) => file === 'page.json' || file.endsWith('/page.json'))
    .map((file) => `/${dirname(file)}`.replace(/^\/\.$/, '/'))
    .sort();
}

/**
 * Reads one page's `page.json`.
 *
 * @param pagesDir - The pages folder
 * @param pagePath - The page's path
 * @returns The page's states, in order
 */
function readPage(pagesDir, pagePath) {
  const page = JSON.parse(
    readFileSync(join(pagesDir, pagePath, 'page.json'), 'utf8'),
  );
  return { states: Array.isArray(page.states) ? page.states.map(String) : [] };
}

/**
 * Builds one state's entry in the mockups list.
 *
 * @param pagesDir - The pages folder
 * @param pagePath - The page's path
 * @param name - The state's name
 * @returns The state's name, path and open-comment count
 */
function toStateEntry(pagesDir, pagePath, name) {
  const path = joinStatePath(pagePath, name);
  const open = readComments(path, pagesDir).filter(
    (comment) => comment.status === 'open',
  ).length;
  return { name, path, open };
}

/**
 * Gives the HTML file for one state.
 *
 * @param pagesDir - The pages folder
 * @param pagePath - The page's path
 * @param name - The state's name
 * @returns The file's path
 */
function stateFile(pagesDir, pagePath, name) {
  return join(pagesDir, pagePath, `${name}.html`);
}

/**
 * Joins a page path and a state name into the state's path.
 *
 * @param pagePath - The page's path
 * @param name - The state's name
 * @returns The state's path
 */
function joinStatePath(pagePath, name) {
  return pagePath === '/' ? `/${name}` : `${pagePath}/${name}`;
}

/**
 * Tells whether an address segment could leave the pages folder.
 *
 * @param segment - One segment of an address
 * @returns True for `.`, `..` and segments holding a backslash or null byte
 */
function isUnsafeSegment(segment) {
  return segment === '.' || segment === '..' || /[\\\0]/.test(segment);
}
