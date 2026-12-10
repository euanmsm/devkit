// ============================================================================
// Boards API
// ============================================================================
//
// Answers `/_/api/boards` and `/_/api/boards/<board>`: list and read boards,
// apply one edit, and delete a board or one item on it.

import { deleteBoard, deleteItem, editItem } from './board-changes.mjs';
import { listBoards, readBoardWithComments } from './boards.mjs';

/**
 * Answers one boards request.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param folders - The boards folder, and the boards' comments folder, `.comments/mockups/`
 * @returns The HTTP status and the JSON body, with no body for a board delete
 */
export async function answerBoardsApi(
  request,
  url,
  { boardsDir, commentsDir },
) {
  const boardId = readBoardId(url.pathname);
  if (boardId === null) return { status: 404, body: { error: 'not_found' } };
  if (boardId === '') {
    if (request.method !== 'GET') return METHOD_NOT_ALLOWED;
    return { status: 200, body: listBoards(boardsDir, commentsDir) };
  }
  const handler = BOARD_HANDLERS[request.method ?? ''];
  if (!handler) return METHOD_NOT_ALLOWED;
  try {
    return await handler({ request, url, boardsDir, commentsDir, boardId });
  } catch (error) {
    return toErrorAnswer(error);
  }
}

// ---- Helpers ----------------------------------------------------------------

const PREFIX = '/_/api/boards';
const METHOD_NOT_ALLOWED = {
  status: 405,
  body: { error: 'method_not_allowed' },
};
const ERROR_STATUSES = {
  board_not_found: 404,
  not_found: 404,
  invalid_board: 400,
  invalid_change: 400,
};
const BOARD_HANDLERS = {
  GET: ({ boardsDir, commentsDir, boardId }) => ({
    status: 200,
    body: readBoardWithComments(boardsDir, boardId, commentsDir),
  }),
  PATCH: applyPatch,
  DELETE: applyDelete,
};

/**
 * Reads the board id from an address under the boards API.
 *
 * @param pathname - The request's path
 * @returns The board id, empty for the list, or null for any other address
 */
function readBoardId(pathname) {
  if (pathname === PREFIX) return '';
  if (!pathname.startsWith(`${PREFIX}/`)) return null;
  const rest = pathname.slice(PREFIX.length + 1);
  return rest && !rest.includes('/') ? decodeURIComponent(rest) : null;
}

/**
 * Applies the one edit a PATCH body holds.
 *
 * @param context - The request, boards folder and board id
 * @returns The saved board, or the reason the body was refused
 */
async function applyPatch({ request, boardsDir, boardId }) {
  const body = (await readJsonObject(request)) ?? {};
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== 'edit' || !body.edit) {
    return { status: 400, body: { error: 'expected one edit' } };
  }
  return { status: 200, body: editItem(boardsDir, boardId, body.edit) };
}

/**
 * Deletes one item when the query names it, or else the whole board, with their comments.
 *
 * @param context - The URL, boards and comments folders and board id
 * @returns The saved board after an item delete, or no body after a board delete
 */
function applyDelete({ url, boardsDir, commentsDir, boardId }) {
  const kind = url.searchParams.get('kind');
  const id = url.searchParams.get('id');
  if (kind || id) {
    const board = deleteItem(boardsDir, boardId, { kind, id }, commentsDir);
    return { status: 200, body: board };
  }
  deleteBoard(boardsDir, boardId, commentsDir);
  return { status: 204 };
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

/**
 * Turns a board error into its HTTP answer, rethrowing anything else.
 *
 * @param error - The thrown error
 * @returns The status and the error's code, message and problems
 * @throws When the error is not a board error
 */
function toErrorAnswer(error) {
  const status = ERROR_STATUSES[error?.code];
  if (!status) throw error;
  return {
    status,
    body: {
      error: error.code,
      message: error.message,
      problems: error.problems,
    },
  };
}
