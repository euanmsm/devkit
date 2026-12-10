// ============================================================================
// Comments Plugin Tests
// ============================================================================
//
// Covers the plugin's middleware saving comments under its folder, refusing
// addresses its pattern rejects, and checking loopback only when asked.

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { commentsPlugin } from '../server/comments-plugin.mjs';

const ROUTE_PATTERN = /^(\/([a-z0-9-]+|\[[A-Za-z]+\]))+$/;

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-plugin-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('commentsPlugin', () => {
  it('saves a comment at its address and reads it back', async () => {
    const handle = serve({ loopbackOnly: false });
    const added = await call(handle, {
      method: 'POST',
      url: '/_/api/comments',
      body: {
        address: '/student/study-rooms/[roomId]',
        selector: 'h1',
        text: 'Room',
        note: 'Bigger',
        file: 'packages/gui/src/app/page.tsx',
      },
    });
    const read = await call(handle, {
      url: '/_/api/comments?address=/student/study-rooms/[roomId]',
    });
    assert.equal(added.status, 201);
    assert.deepEqual(read.body, [added.body]);
    assert.equal(
      existsSync(join(dir, 'student/study-rooms/[roomId].comments.json')),
      true,
    );
  });

  it('refuses an address the pattern rejects', async () => {
    const answer = await call(serve({ loopbackOnly: false }), {
      url: '/_/api/comments?address=/Bad Path',
    });
    assert.equal(answer.status, 404);
  });

  it('leaves other addresses to the next middleware', async () => {
    const answer = await call(serve({ loopbackOnly: false }), {
      url: '/api/me',
    });
    assert.equal(answer, 'next');
  });

  it('refuses a caller on another computer when loopback only', async () => {
    const answer = await call(serve({ loopbackOnly: true }), {
      url: '/_/api/comments?address=/classes',
      remoteAddress: '172.18.0.1',
    });
    assert.equal(answer.status, 403);
  });

  it('answers a caller on another computer otherwise', async () => {
    const answer = await call(serve({ loopbackOnly: false }), {
      url: '/_/api/comments?address=/classes',
      remoteAddress: '172.18.0.1',
    });
    assert.deepEqual(answer, { status: 200, body: [] });
  });
});

/**
 * Builds the plugin over the test's folder and returns its middleware.
 *
 * @param setup - Whether only this computer may call it
 * @returns The middleware the plugin adds to the dev server
 */
function serve({ loopbackOnly }) {
  let middleware = null;
  const plugin = commentsPlugin({
    name: 'test-comments',
    commentsDir: dir,
    optionsFile: join(dir, 'options.json'),
    addressPattern: ROUTE_PATTERN,
    loopbackOnly,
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
