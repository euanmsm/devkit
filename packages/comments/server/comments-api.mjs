// ============================================================================
// Comments API
// ============================================================================
//
// Answers `/_/api/comments` for each method, through the comments store, for
// any comments folder. The mockups version saves under `.comments/mockups/`,
// checks the address names a board or frame through the `findAddress` its
// caller passes, and sends new comments to the connected session.

import { relative } from 'node:path';
import { commentsFolder } from './comments-root.mjs';
import {
  addComment,
  deleteComment,
  readComments,
  updateComment,
} from './comments-store.mjs';
import { findRepoDir } from './repo.mjs';
import { sendToConnectedSession } from './sessions.mjs';

/**
 * Answers one mockup comments request, saving under `.comments/mockups/`.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param setup - The boards folder; `findAddress`, finding the board or frame an address names as `(boardsDir, address) => ({ file }) | null`, `file` being its absolute path; the repo's root when not the one found from the working directory; and `hintFor`, an optional `(address, found) => string` giving the line Claude gets with a new comment
 * @returns The HTTP status and the JSON body, with no body for a delete
 */
export function answerCommentsApi(
  request,
  url,
  { boardsDir, findAddress, repoDir = findRepoDir(), hintFor },
) {
  return answerComments(request, url, {
    folder: commentsFolder('mockups', repoDir),
    lookUpAddress: (address) => findAddress(boardsDir, address),
    fileOf: (found) => relative(repoDir, found.file),
    onAdded: (address, comment, found) =>
      sendToConnectedSession(
        address,
        comment,
        found.file,
        repoDir,
        hintFor?.(address, found) ?? '',
      ),
  });
}

/**
 * Answers one comments request against any comments folder.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param setup - The comments folder; the check an address exists, returning what it found or null; optionally `fileOf(found)`, the repo-relative file saved with a new comment the browser sent none for; optionally `toFile(file)`, turning a file the browser sent into the one saved; and what runs after an add
 * @returns The HTTP status and the JSON body, with no body for a delete
 */
export async function answerComments(
  request,
  url,
  { folder, lookUpAddress, fileOf, toFile, onAdded },
) {
  const handler = COMMENT_HANDLERS[request.method ?? ''];
  if (!handler) return { status: 405, body: { error: 'method_not_allowed' } };
  const input = await readCommentInput(request, url);
  if (!input) return { status: 400, body: { error: 'invalid_json' } };
  const address = String(input.address ?? '');
  const found = lookUpAddress(address);
  if (!found) return { status: 404, body: { error: 'address_not_found' } };
  const file =
    typeof input.file === 'string'
      ? (toFile?.(input.file) ?? input.file)
      : fileOf?.(found);
  const answer = runHandler(handler, { ...input, address, file }, folder);
  if (request.method === 'POST' && answer.status === 201) {
    onAdded?.(address, answer.body, found);
  }
  return answer;
}

// ---- Helpers ----------------------------------------------------------------

const COMMENT_HANDLERS = {
  GET: (input, folder) => ({
    status: 200,
    body: readComments(input.address, folder),
  }),
  POST: (input, folder) => ({
    status: 201,
    body: addComment(input.address, pickFields(input), folder),
  }),
  PATCH: (input, folder) => ({
    status: 200,
    body: updateComment(input.address, input.id, pickChanges(input), folder),
  }),
  DELETE: (input, folder) => {
    deleteComment(input.address, input.id, folder);
    return { status: 204 };
  },
};

/**
 * Reads a comments request's input from its query or its JSON body.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @returns The input fields, or null when the body is not a JSON object
 */
async function readCommentInput(request, url) {
  if (request.method === 'GET' || request.method === 'DELETE') {
    return Object.fromEntries(url.searchParams);
  }
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return isPlainObject(body) ? body : null;
  } catch {
    return null;
  }
}

/**
 * Tells whether a parsed body is a JSON object.
 *
 * @param value - The parsed body
 * @returns True for an object that is not an array or null
 */
function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Runs a handler, answering a store error with a 400.
 *
 * @param handler - The handler for the request's method
 * @param input - The request's fields
 * @param folder - The comments folder
 * @returns The handler's answer, or the error's message
 */
function runHandler(handler, input, folder) {
  try {
    return handler(input, folder);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { status: 400, body: { error: message } };
  }
}

/**
 * Picks the fields a new comment takes: a board note's point, or an element's selector and text.
 *
 * @param input - The request body
 * @returns The note with its point or element, and the source file when it is a string
 */
function pickFields(input) {
  const file = typeof input.file === 'string' ? input.file : undefined;
  const place = isPoint(input.at)
    ? { at: input.at }
    : { selector: input.selector, text: input.text };
  return { ...place, note: input.note, file };
}

/**
 * Tells whether a value is a point with numeric `x` and `y`.
 *
 * @param value - The body's `at` field
 * @returns True for a point
 */
function isPoint(value) {
  return (
    isPlainObject(value) && Number.isFinite(value.x) && Number.isFinite(value.y)
  );
}

/**
 * Picks the fields a PATCH may change.
 *
 * @param input - The request body
 * @returns The note and status, each only when given
 */
function pickChanges(input) {
  const keys = ['note', 'status'].filter((key) => input[key] !== undefined);
  return Object.fromEntries(keys.map((key) => [key, input[key]]));
}
