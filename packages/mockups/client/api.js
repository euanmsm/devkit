// ============================================================================
// Boards API
// ============================================================================
//
// The canvas's calls to the mockups server: boards, the moves, edits and
// deletes made on them, and the board notes left on empty canvas.

/**
 * Fetches every board's summary.
 *
 * @returns Each board's id, title, description, frame count and open comments
 */
export function fetchBoards() {
  return requestJson('GET', '/_/api/boards');
}

/**
 * Fetches one board with its open comment counts.
 *
 * @param board - The board's id
 * @returns The board's `board.json`, its id, and `open` counts for the board and each frame
 */
export function fetchBoard(board) {
  return requestJson('GET', boardUrl(board));
}

/**
 * Saves a new title, description or frame notes.
 *
 * @param board - The board's id
 * @param edit - The kind, the id and the fields to change
 * @returns The server's reply
 */
export function editOnBoard(board, edit) {
  return requestJson('PATCH', boardUrl(board), { edit });
}

/**
 * Deletes a section or frame from a board, or the board itself.
 *
 * @param board - The board's id
 * @param item - The kind and id to delete, or null for the whole board
 * @returns The server's reply
 */
export function deleteFromBoard(board, item) {
  const query = item ? `?${new URLSearchParams(item)}` : '';
  return requestJson('DELETE', `${boardUrl(board)}${query}`);
}

/**
 * Fetches the comments at one address.
 *
 * @param address - The address, such as `/explain-it` for board notes
 * @returns The comments
 */
export function fetchComments(address) {
  return requestJson(
    'GET',
    `/_/api/comments?${new URLSearchParams({ address })}`,
  );
}

/**
 * Adds a board note at a canvas point.
 *
 * @param board - The board's id
 * @param note - The canvas point and the note's text
 * @returns The new comment
 */
export function addBoardNote(board, { at, note }) {
  return requestJson('POST', '/_/api/comments', {
    address: `/${board}`,
    at,
    note,
  });
}

/**
 * Changes a comment's status.
 *
 * @param address - The comment's address
 * @param change - The comment's id and its new status
 * @returns The changed comment
 */
export function changeComment(address, { id, status }) {
  return requestJson('PATCH', '/_/api/comments', { address, id, status });
}

/**
 * Deletes a comment.
 *
 * @param address - The comment's address
 * @param id - The comment's id
 * @returns Nothing useful once the comment is gone
 */
export function deleteComment(address, id) {
  return requestJson(
    'DELETE',
    `/_/api/comments?${new URLSearchParams({ address, id })}`,
  );
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds a board's API address.
 *
 * @param board - The board's id
 * @returns The address
 */
function boardUrl(board) {
  return `/_/api/boards/${encodeURIComponent(board)}`;
}

/**
 * Sends a request and reads the JSON reply.
 *
 * @param method - The HTTP method
 * @param url - The address
 * @param body - The JSON body to send, if any
 * @returns The reply's JSON, or null when it has no body
 * @throws When the server replies with an error status
 */
async function requestJson(method, url, body) {
  const response = await fetch(url, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok)
    throw new Error(`${method} ${url} failed with ${response.status}`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
