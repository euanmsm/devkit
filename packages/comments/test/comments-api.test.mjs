// ============================================================================
// Comments API Tests
// ============================================================================
//
// Covers the mockups comments API: frame comments and board notes saved at
// their addresses, and addresses with no board or frame refused, through a
// `findAddress` shaped like the mockups package's.

import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { answerCommentsApi } from '../server/comments-api.mjs';

const BOARD = {
  title: 'Explain it',
  description: 'The step that replaces Teach a friend.',
  sections: [],
  frames: [{ id: 'start', title: 'Start' }],
};

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-api-'));
  mkdirSync(join(dir, 'explain-it'));
  writeFileSync(join(dir, 'explain-it/board.json'), JSON.stringify(BOARD));
  writeFileSync(join(dir, 'explain-it/start.html'), '<h1>Start</h1>');
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('answerCommentsApi', () => {
  it('saves a frame comment and reads it back', async () => {
    const added = await call('POST', '/_/api/comments', {
      address: '/explain-it/start',
      selector: 'h1',
      text: 'Start',
      note: 'Shorter',
    });
    const read = await call('GET', '/_/api/comments?address=/explain-it/start');
    assert.equal(added.status, 201);
    assert.deepEqual(read.body, [added.body]);
  });

  it('saves a board note with its point', async () => {
    const added = await call('POST', '/_/api/comments', {
      address: '/explain-it',
      at: { x: 320, y: 96 },
      note: 'Add a section for the drawer',
    });
    assert.equal(added.status, 201);
    assert.deepEqual(added.body.at, { x: 320, y: 96 });
    assert.equal('selector' in added.body, false);
  });

  it('refuses an address with no frame', async () => {
    const answer = await call(
      'GET',
      '/_/api/comments?address=/explain-it/gone',
    );
    assert.deepEqual(answer, {
      status: 404,
      body: { error: 'address_not_found' },
    });
  });
});

/**
 * Finds the board or frame an address names, as the mockups package does.
 *
 * @param boardsDir - The boards folder
 * @param address - The address
 * @returns The board or frame with its file, or null
 */
function findAddress(boardsDir, address) {
  const [boardId, frameId, ...rest] = String(address).slice(1).split('/');
  const boardFile = join(boardsDir, boardId, 'board.json');
  if (rest.length > 0 || !existsSync(boardFile)) return null;
  if (frameId === undefined)
    return { board: boardId, frame: null, file: boardFile };
  const board = JSON.parse(readFileSync(boardFile, 'utf8'));
  if (!board.frames.some((frame) => frame.id === frameId)) return null;
  const file = join(boardsDir, boardId, `${frameId}.html`);
  return existsSync(file) ? { board: boardId, frame: frameId, file } : null;
}

/**
 * Sends one request through the mockups comments API over the test's boards folder.
 *
 * @param method - The HTTP method
 * @param url - The address with its query
 * @param body - The JSON body, if any
 * @returns The status and body the API answers with
 */
function call(method, url, body) {
  const chunks = body ? [Buffer.from(JSON.stringify(body))] : [];
  const request = Object.assign(Readable.from(chunks), { method, url });
  return answerCommentsApi(
    request,
    new URL(url, 'http://localhost'),
    dir,
    findAddress,
  );
}
