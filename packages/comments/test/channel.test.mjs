// ============================================================================
// Channel Tests
// ============================================================================
//
// Covers `comments channel`: it answers an MCP initialize as the `comments`
// server with generic instructions; messages carry the note, the place and
// the hint, the server's winning over the config's; it follows the registry;
// and, end to end, a comment sent by a registered server reaches the session,
// from the repo's `.comments/` or the one `--root <dir>` names.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  buildInstructions,
  buildMessage,
  followServers,
  INSTRUCTIONS,
} from '../mcp/channel.mjs';
import { DEFAULT_CONFIG } from '../server/comments-root.mjs';
import { registerServer } from '../server/registry.mjs';
import {
  answerSessionsApi,
  listenForComments,
  sendToConnectedSession,
} from '../server/sessions.mjs';

const BIN = new URL('../bin/comments.mjs', import.meta.url).pathname;

let dir = '';

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'comments-channel-')));
  mkdirSync(join(dir, '.git'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('comments channel', () => {
  it('answers initialize as the comments server with its instructions', async () => {
    const child = startChannel({ COMMENTS_CHANNEL: '' });
    const [line] = await readLines(child, 1);
    child.stdin.end();
    const { result } = JSON.parse(line);
    assert.equal(result.serverInfo.name, 'comments');
    assert.deepEqual(result.capabilities.experimental, {
      'claude/channel': {},
    });
    assert.match(result.instructions, /^Each comments channel message/);
    assert.match(
      result.instructions,
      /npx comments resolve <comment_id> "<what changed>"/,
    );
    assert.doesNotMatch(result.instructions, /comments:storybook|Curricular/);
  });

  it('sends a comment from a registered server to the session, with its hint', async () => {
    const http = createServer((request, response) => {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname === '/_/sessions/listen') {
        listenForComments(response, url);
      }
    });
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
    registerServer({ source: 'storybook', port: http.address().port }, dir);
    const child = startChannel({ COMMENTS_CHANNEL: '1' });
    try {
      await readLines(child, 1);
      const session = await waitForSession();
      await answerSessionsApi(
        fakeRequest('PUT', { id: session.id }),
        '/_/api/sessions/connected',
      );
      sendToConnectedSession(
        '/button--primary',
        { id: 'c_abc123', selector: 'button', text: 'Save', note: 'Wider' },
        join(dir, 'src/button.stories.tsx'),
        dir,
      );
      const [line] = await readLines(child, 1);
      const { method, params } = JSON.parse(line);
      assert.equal(method, 'notifications/claude/channel');
      assert.equal(
        params.content,
        `Wider\nElement: "Save" (button)\n${DEFAULT_CONFIG.sources.storybook.hint}`,
      );
      assert.deepEqual(params.meta, {
        source: 'storybook',
        address: '/button--primary',
        file: 'src/button.stories.tsx',
        comment_id: 'c_abc123',
      });
    } finally {
      child.kill();
      http.closeAllConnections();
      await new Promise((resolve) => http.close(resolve));
    }
  });
  it('follows the folder --root names, sending files from the session folder', async () => {
    const app = join(dir, 'apps/web');
    mkdirSync(app, { recursive: true });
    const http = createServer((request, response) => {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname === '/_/sessions/listen') {
        listenForComments(response, url);
      }
    });
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
    registerServer({ source: 'app', port: http.address().port }, app);
    const child = startChannel({ COMMENTS_CHANNEL: '1' }, [
      '--root',
      'apps/web',
    ]);
    try {
      const [init] = await readLines(child, 1);
      assert.match(
        JSON.parse(init).result.instructions,
        /npx comments resolve <comment_id> "<what changed>" --root apps\/web/,
      );
      const session = await waitForSession();
      await answerSessionsApi(
        fakeRequest('PUT', { id: session.id }),
        '/_/api/sessions/connected',
      );
      sendToConnectedSession(
        '/home',
        { id: 'c_def456', selector: 'h1', text: 'Home', note: 'Bigger' },
        join(app, 'src/home.jsx'),
        app,
      );
      const [line] = await readLines(child, 1);
      assert.deepEqual(JSON.parse(line).params.meta, {
        source: 'app',
        address: '/home',
        file: 'apps/web/src/home.jsx',
        comment_id: 'c_def456',
      });
    } finally {
      child.kill();
      http.closeAllConnections();
      await new Promise((resolve) => http.close(resolve));
    }
  });

  it('fails when --root names no folder', async () => {
    const child = spawn(
      process.execPath,
      [BIN, 'channel', '--root', 'missing'],
      { cwd: dir, env: { ...process.env, CLAUDE_PROJECT_DIR: dir } },
    );
    let stderr = '';
    child.stderr.on('data', (chunk) => (stderr += chunk));
    const code = await new Promise((resolve) => child.on('exit', resolve));
    assert.equal(code, 1);
    assert.match(stderr, /--root missing: no folder at/);
  });
});

describe('buildInstructions', () => {
  it('names plain resolve without a root', () => {
    assert.equal(INSTRUCTIONS, buildInstructions());
    assert.match(
      INSTRUCTIONS,
      /Then run `npx comments resolve <comment_id> "<what changed>"`\./,
    );
  });

  it('adds --root to resolve when the channel has one', () => {
    assert.match(
      buildInstructions('playground'),
      /`npx comments resolve <comment_id> "<what changed>" --root playground`/,
    );
  });
});

describe('buildMessage', () => {
  const comment = { id: 'c_1', at: { x: 1, y: 2 }, note: 'Move it' };

  it("adds the config's hint for the source", () => {
    const config = { sources: { mockups: { hint: 'From config.' } } };
    const message = buildMessage(
      'mockups',
      { address: '/b', file: 'f', comment },
      config,
    );
    assert.equal(message.content, 'Move it\nBoard note at 1, 2\nFrom config.');
  });

  it("prefers the server's hint over the config's", () => {
    const config = { sources: { mockups: { hint: 'From config.' } } };
    const message = buildMessage(
      'mockups',
      { address: '/b', file: 'f', comment, hint: 'From server.' },
      config,
    );
    assert.equal(message.content, 'Move it\nBoard note at 1, 2\nFrom server.');
  });

  it('puts the root before the file when given one', () => {
    const data = { address: '/home', file: 'src/home.jsx', comment };
    assert.equal(
      buildMessage('app', data, DEFAULT_CONFIG, 'playground').meta.file,
      'playground/src/home.jsx',
    );
    assert.equal(
      buildMessage('app', data, DEFAULT_CONFIG).meta.file,
      'src/home.jsx',
    );
  });

  it('leaves the hint line off when there is none', () => {
    const message = buildMessage(
      'web',
      { address: '/b', file: 'f', comment },
      { sources: {} },
    );
    assert.equal(message.content, 'Move it\nBoard note at 1, 2');
  });
});

describe('followServers', () => {
  it('connects to each live server and aborts those that leave', async () => {
    const connected = [];
    registerServer({ source: 'app', port: 5173 }, dir);
    const stop = followServers(
      dir,
      (entry, signal) => connected.push({ entry, signal }),
      20,
    );
    try {
      assert.deepEqual(
        connected.map(({ entry }) => entry.source),
        ['app'],
      );
      writeFileSync(join(dir, '.comments/.local/servers.json'), '{}');
      await waitFor(() => connected[0].signal.aborted);
      registerServer({ source: 'storybook', port: 6006 }, dir);
      await waitFor(() => connected.length === 2);
      assert.equal(connected[1].entry.source, 'storybook');
    } finally {
      stop();
    }
    assert.equal(connected[1].signal.aborted, true);
  });
});

/**
 * Starts `comments channel` in the test's repo and sends it an MCP initialize.
 *
 * @param env - Extra environment variables
 * @param args - Arguments after `channel`
 * @returns The child process
 */
function startChannel(env, args = []) {
  const child = spawn(process.execPath, [BIN, 'channel', ...args], {
    cwd: dir,
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir, ...env },
  });
  child.stdin.write(
    `${JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '0' },
      },
    })}\n`,
  );
  return child;
}

const pendingText = new WeakMap();

/**
 * Reads the next lines a child writes to stdout.
 *
 * @param child - The child process
 * @param count - How many lines to wait for
 * @returns The lines
 */
function readLines(child, count) {
  return new Promise((resolve) => {
    const take = () => {
      const lines = (pendingText.get(child) ?? '').split('\n');
      if (lines.length <= count) return false;
      pendingText.set(child, lines.slice(count).join('\n'));
      child.stdout.off('data', onData);
      resolve(lines.slice(0, count));
      return true;
    };
    const onData = (chunk) => {
      pendingText.set(child, (pendingText.get(child) ?? '') + chunk);
      take();
    };
    if (!take()) child.stdout.on('data', onData);
  });
}

/**
 * Waits for a Claude session to register with this process's sessions.
 *
 * @returns The session's id and name
 */
async function waitForSession() {
  let session;
  await waitFor(async () => {
    const answer = await answerSessionsApi(
      fakeRequest('GET'),
      '/_/api/sessions',
    );
    session = answer.body.sessions[0];
    return Boolean(session);
  });
  return session;
}

/**
 * Builds a request the sessions API can read.
 *
 * @param method - The HTTP method
 * @param body - The JSON body, if any
 * @returns The request
 */
function fakeRequest(method, body) {
  const chunks = body ? [Buffer.from(JSON.stringify(body))] : [];
  return Object.assign(Readable.from(chunks), { method });
}

/**
 * Waits until a check passes, or fails after five seconds.
 *
 * @param check - Returns, or resolves to, true once the wait is over
 */
async function waitFor(check) {
  const deadline = Date.now() + 5000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
