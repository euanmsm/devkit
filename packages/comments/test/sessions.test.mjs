// ============================================================================
// Sessions Tests
// ============================================================================
//
// Covers a channel server listing its session on a held-open stream, the
// sessions API connecting it, a new comment going down its stream with the
// file relative to the repo, and the session dropping when its stream closes.

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  answerSessionsApi,
  listenForComments,
  sendToConnectedSession,
} from '../server/sessions.mjs';

const REPO = '/repo';

let server = null;
let origin = '';

before(async () => {
  server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/_/sessions/listen') {
      listenForComments(response, url);
      return;
    }
    const { status, body } = await answerSessionsApi(request, url.pathname);
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(body));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
});

describe('sessions', () => {
  it('refuses a listen with no id', async () => {
    const response = await fetch(`${origin}/_/sessions/listen`);
    assert.equal(response.status, 400);
  });

  it('lists, connects, sends to and drops a session', async () => {
    const controller = new AbortController();
    const stream = await fetch(
      `${origin}/_/sessions/listen?id=s1&name=my-app%20%C2%B7%20main`,
      { signal: controller.signal },
    );
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
    assert.equal((await reader.read()).value, ': connected\n\n');

    assert.deepEqual(await sessions('GET', '/_/api/sessions'), {
      sessions: [{ id: 's1', name: 'my-app · main' }],
      connected: null,
    });
    const missing = await fetch(`${origin}/_/api/sessions/connected`, {
      method: 'PUT',
      body: JSON.stringify({ id: 'gone' }),
    });
    assert.equal(missing.status, 404);
    assert.equal(
      (await sessions('PUT', '/_/api/sessions/connected', { id: 's1' }))
        .connected,
      's1',
    );

    sendToConnectedSession(
      '/explain-it/start',
      {
        id: 'c_abc123',
        selector: 'h1',
        text: 'Start',
        note: 'Shorter',
        status: 'open',
        created: '2026-01-01T00:00:00.000Z',
      },
      join(REPO, 'boards/explain-it/start.html'),
      REPO,
    );
    const event = (await reader.read()).value;
    assert.equal(
      event,
      `event: comment\ndata: ${JSON.stringify({
        address: '/explain-it/start',
        file: 'boards/explain-it/start.html',
        comment: {
          id: 'c_abc123',
          selector: 'h1',
          text: 'Start',
          note: 'Shorter',
        },
      })}\n\n`,
    );

    controller.abort();
    await waitFor(
      async () =>
        (await sessions('GET', '/_/api/sessions')).sessions.length === 0,
    );
    assert.deepEqual(await sessions('GET', '/_/api/sessions'), {
      sessions: [],
      connected: null,
    });
  });

  it('sends a board note with its point and no element', async () => {
    const controller = new AbortController();
    const stream = await fetch(`${origin}/_/sessions/listen?id=s2`, {
      signal: controller.signal,
    });
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
    await reader.read();
    await sessions('PUT', '/_/api/sessions/connected', { id: 's2' });
    sendToConnectedSession(
      '/explain-it',
      { id: 'c_x', at: { x: 1, y: 2 }, note: 'Move', status: 'open' },
      join(REPO, 'boards/explain-it/board.json'),
      REPO,
    );
    const data = JSON.parse((await reader.read()).value.split('data: ')[1]);
    assert.deepEqual(data.comment, {
      id: 'c_x',
      at: { x: 1, y: 2 },
      note: 'Move',
    });
    controller.abort();
  });
});

/**
 * Calls the sessions API.
 *
 * @param method - The HTTP method
 * @param path - The address
 * @param body - The JSON body, if any
 * @returns The parsed reply
 */
async function sessions(method, path, body) {
  const response = await fetch(`${origin}${path}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
  return response.json();
}

/**
 * Waits until a check passes, for a closed stream to reach the server.
 *
 * @param check - Resolves true once done
 */
async function waitFor(check) {
  for (let tries = 0; tries < 50; tries += 1) {
    if (await check()) return;
    await new Promise((done) => setTimeout(done, 20));
  }
  throw new Error('Timed out');
}
