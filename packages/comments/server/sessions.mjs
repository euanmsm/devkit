// ============================================================================
// Sessions
// ============================================================================
//
// Keeps the Claude sessions listening for comments, and the one connected, in
// memory. New comments go down the connected session's held-open stream.

import { relative } from 'node:path';
import { sendEvent } from './events.mjs';
import { findRepoDir } from './repo.mjs';

/**
 * Holds a channel server's request open and lists its session until it closes.
 *
 * @param response - The response to stream on
 * @param url - The parsed request URL, with `id` and `name` in its query
 */
export function listenForComments(response, url) {
  const id = url.searchParams.get('id');
  if (!id) {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Missing id');
    return;
  }
  const name = url.searchParams.get('name') || id;
  openStream(response);
  const session = { id, name, response };
  sessions.get(id)?.response.end();
  sessions.set(id, session);
  sendEvent('session', '');
  response.on('close', () => dropSession(session));
}

/**
 * Answers `/_/api/sessions` and `/_/api/sessions/connected`.
 *
 * @param request - The incoming request
 * @param address - The decoded address
 * @returns The HTTP status and the JSON body
 */
export async function answerSessionsApi(request, address) {
  if (request.method === 'GET' && address === '/_/api/sessions') {
    return { status: 200, body: describeSessions() };
  }
  if (request.method === 'PUT' && address === '/_/api/sessions/connected') {
    return connectSession(await readJson(request));
  }
  return { status: 404, body: { error: 'not_found' } };
}

/**
 * Sends a new comment down the connected session's stream, when one is connected.
 *
 * @param address - The address the comment is on, such as a frame, board, story or route pattern
 * @param comment - The saved comment
 * @param filePath - The file to edit for the comment, absolute
 * @param repoDir - The repo's root, which the sent file path is relative to, when not the one found from the working directory
 * @param hint - A line telling Claude how to act on this comment, which wins over the source's hint in the config
 */
export function sendToConnectedSession(
  address,
  comment,
  filePath,
  repoDir = findRepoDir(),
  hint = '',
) {
  const session = sessions.get(connectedId);
  if (!session) return;
  const data = JSON.stringify({
    address,
    file: relative(repoDir, filePath),
    comment: pickSentFields(comment),
    ...(hint ? { hint } : {}),
  });
  session.response.write(`event: comment\ndata: ${data}\n\n`);
}

// ---- Helpers ----------------------------------------------------------------

const HEARTBEAT_MS = 30_000;
const sessions = new Map();
let connectedId = null;

/**
 * Starts a server-sent event stream with a heartbeat that stops when it closes.
 *
 * @param response - The response to stream on
 */
function openStream(response) {
  response.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  response.write(': connected\n\n');
  const timer = setInterval(() => response.write(': ping\n\n'), HEARTBEAT_MS);
  response.on('close', () => clearInterval(timer));
}

/**
 * Removes a closed session, unless a reconnect with its id has replaced it.
 *
 * @param session - The session whose request closed
 */
function dropSession(session) {
  if (sessions.get(session.id) !== session) return;
  sessions.delete(session.id);
  if (connectedId === session.id) connectedId = null;
  sendEvent('session', '');
}

/**
 * Lists the sessions and the connected one's id.
 *
 * @returns The sessions and the connected id, or null
 */
function describeSessions() {
  const list = [...sessions.values()].map(({ id, name }) => ({ id, name }));
  return { sessions: list, connected: connectedId };
}

/**
 * Connects the session a PUT body names, or disconnects for a null id.
 *
 * @param body - The parsed body, or undefined when it was not JSON
 * @returns The HTTP status and the JSON body
 */
function connectSession(body) {
  const id = body?.id;
  if (id === undefined) return { status: 400, body: { error: 'invalid_json' } };
  if (id !== null && !sessions.has(id)) {
    return { status: 404, body: { error: 'session_not_found' } };
  }
  connectedId = id;
  sendEvent('session', '');
  return { status: 200, body: describeSessions() };
}

/**
 * Reads a request's JSON body.
 *
 * @param request - The incoming request
 * @returns The parsed body, or undefined when it is not JSON
 */
async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}

/**
 * Picks the comment fields a session needs: a board note's point, or the element's selector and text.
 *
 * @param comment - The saved comment
 * @returns The id and note with the point or the element
 */
function pickSentFields({ id, at, selector, text, note }) {
  return at ? { id, at, note } : { id, selector, text, note };
}
