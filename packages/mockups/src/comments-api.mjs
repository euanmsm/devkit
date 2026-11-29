// ============================================================================
// Comments API
// ============================================================================
//
// Answers `/_/api/comments` for each method, through the comments store, for
// any comments folder. The mockups version checks the state exists under the
// pages folder and sends new comments to the connected session.

import { relative, sep } from 'node:path';
import {
  addComment,
  deleteComment,
  readComments,
  updateComment,
} from './comments-store.mjs';
import { findState } from './pages.mjs';
import { sendToConnectedSession } from './sessions.mjs';

/**
 * Answers one mockup comments request.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param mockups - The repository's mockups settings
 * @returns The HTTP status and the JSON body, with no body for a delete
 */
export function answerCommentsApi(request, url, { repoDir, pagesDir }) {
  return answerComments(request, url, {
    commentsDir: pagesDir,
    lookUpState: (state) => findState(pagesDir, state),
    onAdded: (state, comment, found) =>
      sendToConnectedSession(
        state,
        comment,
        relative(repoDir, found.htmlFile).split(sep).join('/'),
      ),
  });
}

/**
 * Answers one comments request against any comments folder.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param setup - The comments folder, the check a state exists, and what runs after an add
 * @returns The HTTP status and the JSON body, with no body for a delete
 */
export async function answerComments(
  request,
  url,
  { commentsDir, lookUpState, onAdded },
) {
  const handler = COMMENT_HANDLERS[request.method ?? ''];
  if (!handler) return { status: 405, body: { error: 'method_not_allowed' } };
  const input = await readCommentInput(request, url);
  if (!input) return { status: 400, body: { error: 'invalid_json' } };
  const state = String(input.state ?? '');
  const found = lookUpState(state);
  if (!found) return { status: 404, body: { error: 'state_not_found' } };
  const answer = runHandler(handler, { ...input, state }, commentsDir);
  if (request.method === 'POST' && answer.status === 201) {
    onAdded?.(state, answer.body, found);
  }
  return answer;
}

// ---- Helpers ----------------------------------------------------------------

const COMMENT_HANDLERS = {
  GET: (input, commentsDir) => ({
    status: 200,
    body: readComments(input.state, commentsDir),
  }),
  POST: (input, commentsDir) => ({
    status: 201,
    body: addComment(input.state, pickFields(input), commentsDir),
  }),
  PATCH: (input, commentsDir) => ({
    status: 200,
    body: updateComment(input.state, input.id, pickChanges(input), commentsDir),
  }),
  DELETE: (input, commentsDir) => {
    deleteComment(input.state, input.id, commentsDir);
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
 * @param commentsDir - The comments folder
 * @returns The handler's answer, or the error's message
 */
function runHandler(handler, input, commentsDir) {
  try {
    return handler(input, commentsDir);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { status: 400, body: { error: message } };
  }
}

/**
 * Picks the fields a new comment takes.
 *
 * @param input - The request body
 * @returns The selector, text and note, and the source file when it is a string
 */
function pickFields(input) {
  const file = typeof input.file === 'string' ? input.file : undefined;
  return {
    selector: input.selector,
    text: input.text,
    note: input.note,
    file,
  };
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
