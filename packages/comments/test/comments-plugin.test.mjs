// ============================================================================
// Comments Plugin Tests
// ============================================================================
//
// Covers the plugin's middleware saving comments under `.comments/<source>/`,
// sharing the options file, refusing addresses its pattern or the default
// check rejects, checking loopback only when asked, and registering its HTTP
// server in the registry while it listens.

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { commentsPlugin, isSafeAddress } from '../server/comments-plugin.mjs';
import { readRegistry } from '../server/registry.mjs';

const ROUTE_PATTERN = /^(\/([a-z0-9-]+|\[[A-Za-z]+\]))+$/;

let dir = '';

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'comments-plugin-')));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('commentsPlugin', () => {
  it('saves a comment under .comments/app/ and reads it back', async () => {
    const handle = serve({ addressPattern: ROUTE_PATTERN });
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
      existsSync(
        join(dir, '.comments/app/student/study-rooms/[roomId].comments.json'),
      ),
      true,
    );
  });

  it('saves under the folder its source names', async () => {
    const handle = serve({ source: 'storybook' });
    await call(handle, {
      method: 'POST',
      url: '/_/api/comments',
      body: { address: '/button--primary', selector: 'b', text: '', note: 'x' },
    });
    assert.equal(
      existsSync(
        join(dir, '.comments/storybook/button--primary.comments.json'),
      ),
      true,
    );
  });

  it('saves a file the browser gives from another folder as one from the root', async () => {
    const handle = serve({
      source: 'storybook',
      filesFrom: join(dir, 'packages/ui'),
    });
    const added = await call(handle, {
      method: 'POST',
      url: '/_/api/comments',
      body: {
        address: '/button--primary',
        selector: 'b',
        text: '',
        note: 'x',
        file: 'src/button.stories.tsx',
      },
    });
    assert.equal(added.body.file, 'packages/ui/src/button.stories.tsx');
  });

  it('saves the options in .comments/.local/options.json', async () => {
    const answer = await call(serve(), {
      method: 'PATCH',
      url: '/_/api/options',
      body: { theme: 'dark' },
    });
    assert.equal(answer.body.theme, 'dark');
    assert.equal(existsSync(join(dir, '.comments/.local/options.json')), true);
  });

  it('refuses an address the pattern rejects', async () => {
    const answer = await call(serve({ addressPattern: ROUTE_PATTERN }), {
      url: '/_/api/comments?address=/Bad Path',
    });
    assert.equal(answer.status, 404);
  });

  it('accepts any safe path without a pattern, and refuses an unsafe one', async () => {
    const handle = serve();
    const safe = await call(handle, {
      url: '/_/api/comments?address=/Any Page/[id]',
    });
    const unsafe = await call(handle, {
      url: '/_/api/comments?address=/a/../b',
    });
    assert.equal(safe.status, 200);
    assert.equal(unsafe.status, 404);
  });

  it('leaves other addresses to the next middleware', async () => {
    const answer = await call(serve(), { url: '/api/me' });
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
    const answer = await call(serve(), {
      url: '/_/api/comments?address=/classes',
      remoteAddress: '172.18.0.1',
    });
    assert.deepEqual(answer, { status: 200, body: [] });
  });

  it('registers its server at the port it listens on, until it closes', async () => {
    const http = createServer();
    serve({ source: 'storybook', httpServer: http });
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
    const entry = readRegistry(dir).storybook;
    assert.equal(entry.port, http.address().port);
    assert.equal(entry.pid, process.pid);
    await new Promise((resolve) => http.close(resolve));
    assert.deepEqual(readRegistry(dir), {});
  });

  it("finds Vite's own HTTP server, or the one passed for websockets in middleware mode", async () => {
    const http = createServer();
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
    serve({ viteServer: { config: { server: { ws: { server: http } } } } });
    assert.equal(readRegistry(dir).app.port, http.address().port);
    await new Promise((resolve) => http.close(resolve));
  });
});

describe('isSafeAddress', () => {
  it('accepts slash-led paths and refuses empty, dot and backslash segments', () => {
    assert.equal(isSafeAddress('/classes/[classId]'), true);
    assert.equal(isSafeAddress('/'), false);
    assert.equal(isSafeAddress('classes'), false);
    assert.equal(isSafeAddress('/a//b'), false);
    assert.equal(isSafeAddress('/a/./b'), false);
    assert.equal(isSafeAddress('/a/..'), false);
    assert.equal(isSafeAddress('/a\\b'), false);
  });
});

/**
 * Builds the plugin over the test's repo and returns its middleware.
 *
 * @param setup - The plugin's options, and extra fields for the fake Vite server
 * @returns The middleware the plugin adds to the dev server
 */
function serve({ viteServer = {}, ...options } = {}) {
  let middleware = null;
  const plugin = commentsPlugin({ repoDir: dir, ...options });
  plugin.configureServer({
    watcher: Object.assign(new EventEmitter(), { add: () => undefined }),
    middlewares: { use: (handle) => (middleware = handle) },
    ...viteServer,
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
