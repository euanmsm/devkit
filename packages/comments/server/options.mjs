// ============================================================================
// Options
// ============================================================================
//
// Answers `/_/api/options` from the gitignored `options.json` holding every
// saved choice, and pins served pages to the saved theme. A missing file or
// key reads as its default.

import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/** Every known option and its default value. */
export const DEFAULT_OPTIONS = {
  showResolved: true,
  theme: 'system',
  toolbarSide: 'bottom',
  overlayBarSide: 'bottom',
  overlayBarMinimised: false,
  overlayDotCorner: 'bottom-right',
};

/** The values allowed for each option limited to a list. */
export const OPTION_CHOICES = {
  theme: ['system', 'light', 'dark'],
  toolbarSide: ['bottom', 'right', 'top', 'left'],
  overlayBarSide: ['bottom', 'left', 'top', 'right'],
  overlayDotCorner: ['bottom-right', 'bottom-left', 'top-left', 'top-right'],
};

/**
 * Answers one options request: GET reads them, PATCH merges known keys and saves.
 *
 * @param request - The incoming request
 * @param optionsFile - The options file's path
 * @returns The HTTP status and the JSON body, the merged options on success
 */
export async function answerOptionsApi(request, optionsFile) {
  if (request.method === 'GET') {
    return { status: 200, body: readOptions(optionsFile) };
  }
  if (request.method !== 'PATCH') {
    return { status: 405, body: { error: 'method_not_allowed' } };
  }
  const changes = await readJsonObject(request);
  if (!changes) return { status: 400, body: { error: 'invalid_json' } };
  return { status: 200, body: writeOptions(optionsFile, changes) };
}

/**
 * Reads the saved options over the defaults.
 *
 * @param file - The options file's path
 * @returns Every known option
 */
export function readOptions(file) {
  if (!existsSync(file)) return { ...DEFAULT_OPTIONS };
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  return { ...DEFAULT_OPTIONS, ...pickKnownOptions(saved) };
}

/**
 * Pins a page to the saved theme by setting it on the `<html>` tag.
 *
 * @param html - The page's HTML
 * @param file - The options file's path
 * @returns The HTML, unchanged when the theme follows the system
 */
export function pinSavedTheme(html, file) {
  const { theme } = readOptions(file);
  if (theme === 'system') return html;
  return html.replace(/<html\b/, `<html data-theme="${theme}"`);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Merges changes into the saved options and writes them through a temporary file.
 *
 * @param file - The options file's path
 * @param changes - The options to change
 * @returns Every known option after the change
 */
function writeOptions(file, changes) {
  const options = { ...readOptions(file), ...pickKnownOptions(changes) };
  const temporary = join(
    dirname(file),
    `.${basename(file)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );
  writeFileSync(temporary, `${JSON.stringify(options, null, 2)}\n`);
  renameSync(temporary, file);
  return options;
}

/**
 * Keeps the known options whose value has the default's type and is an allowed choice.
 *
 * @param input - Any JSON object
 * @returns The known options it sets
 */
function pickKnownOptions(input) {
  const keys = Object.keys(DEFAULT_OPTIONS).filter(
    (key) =>
      typeof input?.[key] === typeof DEFAULT_OPTIONS[key] &&
      (OPTION_CHOICES[key]?.includes(input[key]) ?? true),
  );
  return Object.fromEntries(keys.map((key) => [key, input[key]]));
}

/**
 * Reads a request's body as a JSON object.
 *
 * @param request - The incoming request
 * @returns The parsed object, or null when the body is not a JSON object
 */
async function readJsonObject(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return body && typeof body === 'object' && !Array.isArray(body)
      ? body
      : null;
  } catch {
    return null;
  }
}
