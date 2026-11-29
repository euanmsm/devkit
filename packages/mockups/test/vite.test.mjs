// ============================================================================
// Comments Plugin — Tests
// ============================================================================
//
// Covers the plugin's middleware saving comments under its source's folder,
// refusing state paths its pattern rejects, checking loopback only when asked,
// and refusing a source the config does not list.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { commentsPlugin } from '../src/vite.mjs';
import { makeRepo } from './repo.mjs';

const ROUTE_PATTERN = /^(\/([a-z0-9-]+|\[[A-Za-z]+\]))+$/;

let repo;

beforeEach(() => {
  repo = makeRepo({ sources: { app: { portEnv: 'WEB_PORT' } } });
});

afterEach(() => repo.remove());

describe('commentsPlugin', () => {
  test('saves a comment under .mockups/comments/<source> and reads it back', async () => {
    const handle = serve({ loopbackOnly: false });
    const added = await call(handle, {
      method: 'POST',
      url: '/_/api/comments',
      body: {
        state: '/student/study-rooms/[roomId]',
        selector: 'h1',
        text: 'Room',
        note: 'Bigger',
        file: 'src/app/page.tsx',
      },
    });
    const read = await call(handle, {
      url: '/_/api/comments?state=/student/study-rooms/[roomId]',
    });

    assert.equal(added.status, 201);
    assert.deepEqual(read.body, [added.body]);
    assert.ok(
      existsSync(
        join(
          repo.root,
          '.mockups/comments/app/student/study-rooms/[roomId].comments.json',
        ),
      ),
    );
  });

  test('saves options in the gitignored .local folder', async () => {
    const answer = await call(serve({ loopbackOnly: false }), {
      method: 'PATCH',
      url: '/_/api/options',
      body: { showResolved: false },
    });

    assert.deepEqual(answer, { status: 200, body: { showResolved: false } });
    assert.ok(existsSync(join(repo.root, '.mockups/.local/options.json')));
  });

  test('refuses a state path the pattern rejects', async () => {
    const answer = await call(serve({ loopbackOnly: false }), {
      url: '/_/api/comments?state=/Bad Path',
    });

    assert.equal(answer.status, 404);
  });

  test('leaves other addresses to the next middleware', async () => {
    const answer = await call(serve({ loopbackOnly: false }), {
      url: '/api/me',
    });

    assert.equal(answer, 'next');
  });

  test('refuses a caller on another computer when loopback only', async () => {
    const answer = await call(serve({ loopbackOnly: true }), {
      url: '/_/api/comments?state=/classes',
      remoteAddress: '172.18.0.1',
    });

    assert.equal(answer.status, 403);
  });

  test('answers a caller on another computer otherwise', async () => {
    const answer = await call(serve({ loopbackOnly: false }), {
      url: '/_/api/comments?state=/classes',
      remoteAddress: '172.18.0.1',
    });

    assert.deepEqual(answer, { status: 200, body: [] });
  });

  test('throws when the config lists no such source', () => {
    assert.throws(
      () => serve({ loopbackOnly: false, source: 'storybook' }),
      /no source named "storybook"/,
    );
  });

  test('only runs in the dev server', () => {
    assert.equal(commentsPlugin({ source: 'app' }).apply, 'serve');
  });
});

/**
 * Builds the plugin in the test repository and returns its middleware.
 *
 * @param setup - Whether only this computer may call it, and the source's name
 * @returns The middleware the plugin adds to the dev server
 */
function serve({ loopbackOnly, source = 'app' }) {
  let middleware = null;
  const plugin = commentsPlugin({
    source,
    statePattern: ROUTE_PATTERN,
    loopbackOnly,
    cwd: join(repo.root),
  });
  plugin.configureServer({
    watcher: Object.assign(new EventEmitter(), { add: () => undefined }),
    middlewares: { use: (handle) => (middleware = handle) },
  });
  return middleware;
}

/**
 * Sends one request through the middleware.
 *
 * @param handle - The middleware
 * @param request - The method, address, JSON body and caller's address
 * @returns The status and parsed body, or `next` when the middleware passed it on
 */
function call(
  handle,
  { method = 'GET', url, body, remoteAddress = '127.0.0.1' },
) {
  return new Promise((resolve) => {
    const chunks = body ? [Buffer.from(JSON.stringify(body))] : [];
    const request = Object.assign(Readable.from(chunks), {
      method,
      url,
      socket: { remoteAddress },
    });
    const response = {
      status: 0,
      writeHead(status) {
        this.status = status;
      },
      end(text) {
        resolve({
          status: this.status,
          body: text ? JSON.parse(text) : undefined,
        });
      },
    };
    handle(request, response, () => resolve('next'));
  });
}
