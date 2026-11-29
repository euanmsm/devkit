// ============================================================================
// Overlay API
// ============================================================================
//
// The overlay's calls to the mockups server: the page list, one state's
// comments, which it reads, adds, changes and deletes, and the saved options.

/**
 * Fetches every page and its states.
 *
 * @returns The pages, sorted by path
 */
export function fetchMockups() {
  return requestJson('GET', '/_/api/mockups');
}

/**
 * Fetches one state's comments.
 *
 * @param statePath - The state's path
 * @returns The state's comments
 */
export function fetchComments(statePath) {
  return requestJson(
    'GET',
    `/_/api/comments?state=${encodeURIComponent(statePath)}`,
  );
}

/**
 * Adds a comment to a state.
 *
 * @param body - The state, selector, text and note
 * @returns The new comment
 */
export function addComment(body) {
  return requestJson('POST', '/_/api/comments', body);
}

/**
 * Changes a comment's note or status.
 *
 * @param body - The state, the comment's id, and the note or status to set
 * @returns The changed comment
 */
export function changeComment(body) {
  return requestJson('PATCH', '/_/api/comments', body);
}

/**
 * Deletes a comment.
 *
 * @param statePath - The state the comment belongs to
 * @param id - The comment's id
 * @returns Nothing useful once the comment is gone
 */
export function deleteComment(statePath, id) {
  const query = new URLSearchParams({ state: statePath, id });
  return requestJson('DELETE', `/_/api/comments?${query}`);
}

/**
 * Fetches the saved options.
 *
 * @returns Every option, with defaults for those never saved
 */
export function fetchOptions() {
  return requestJson('GET', '/_/api/options');
}

/**
 * Saves some options.
 *
 * @param changes - The options to change
 * @returns Every option after the change
 */
export function changeOptions(changes) {
  return requestJson('PATCH', '/_/api/options', changes);
}

/**
 * Fetches the running Claude sessions and which one is connected.
 *
 * @returns The sessions, each with an id and name, and the connected session's id or null
 */
export function fetchSessions() {
  return requestJson('GET', '/_/api/sessions');
}

/**
 * Connects a Claude session, or disconnects with null.
 *
 * @param id - The session's id, or null to disconnect
 * @returns The sessions and the connected session's id after the change
 */
export function connectSession(id) {
  return requestJson('PUT', '/_/api/sessions/connected', { id });
}

// ---- Helpers ----------------------------------------------------------------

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
