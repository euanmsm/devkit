// ============================================================================
// Frame Page
// ============================================================================
//
// Builds the page a frame's iframe loads: the frame's HTML inside the shell its
// first line names, with the repo's styles, the board's styles and the overlay.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findAddress } from './boards.mjs';

/**
 * Builds one frame's page.
 *
 * @param setup - The boards and shells folders, and the addresses of the repo's stylesheets in order
 * @param boardId - The board's id
 * @param frameId - The frame's id
 * @returns The page's HTML, or null when the board has no such frame
 * @throws When the frame names a shell that does not exist
 */
export function renderFrame(
  { boardsDir, shellsDir, stylesheets = [] },
  boardId,
  frameId,
) {
  const found = findAddress(boardsDir, `/${boardId}/${frameId}`);
  if (!found?.frame) return null;
  const content = readFileSync(found.file, 'utf8');
  const shellName = readShellName(content);
  const shellFile = join(shellsDir, `${shellName}.html`);
  if (!existsSync(shellFile)) throw new Error(`No shell named ${shellName}`);
  const tags = headTags([
    ...stylesheets,
    ...PACKAGE_STYLESHEETS,
    ...boardStylesheets(boardsDir, boardId),
  ]);
  return readFileSync(shellFile, 'utf8')
    .replace('</head>', () => `${tags}</head>`)
    .replace('<!-- content -->', () => content);
}

// ---- Helpers ----------------------------------------------------------------

/** The stylesheets every frame links after the repo's own. */
const PACKAGE_STYLESHEETS = ['/_/components.css', '/_/overlay/overlay.css'];

/**
 * Reads the shell a frame names on its first line.
 *
 * @param content - The frame file's HTML
 * @returns The shell's name, or `none` when the frame names none
 */
function readShellName(content) {
  return /^\s*<!--\s*shell:\s*([\w-]+)\s*-->/.exec(content)?.[1] ?? 'none';
}

/**
 * Lists the board's own stylesheet address, when it has one.
 *
 * @param boardsDir - The boards folder
 * @param boardId - The board's id
 * @returns The address of `board.css` in a list, or an empty list
 */
function boardStylesheets(boardsDir, boardId) {
  return existsSync(join(boardsDir, boardId, 'board.css'))
    ? [`/_/boards/${boardId}/board.css`]
    : [];
}

/**
 * Builds the tags every frame gets before `</head>`.
 *
 * @param sheets - Every stylesheet address, in order
 * @returns The stylesheet and overlay script tags
 */
function headTags(sheets) {
  return [
    ...sheets.map(
      (href) => `<link rel="stylesheet" href="${escapeAttribute(href)}" />`,
    ),
    `<script src="/_/overlay/overlay.js" defer></script>`,
    '',
  ].join('\n');
}

/**
 * Escapes text for a double-quoted HTML attribute.
 *
 * @param text - The raw text
 * @returns The escaped text
 */
function escapeAttribute(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');
}
