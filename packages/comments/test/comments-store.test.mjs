// ============================================================================
// Comments Store Tests
// ============================================================================
//
// Covers where each address's comments file sits in the boards folder and a
// plain folder, board notes pinned to a point, and listing and resolving.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  addComment,
  addressOfCommentsFile,
  boardsFolder,
  listOpenComments,
  plainFolder,
  readComments,
  resolveComment,
  updateComment,
} from '../server/comments-store.mjs';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-store-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('the boards folder', () => {
  it("keeps a frame's comments beside its HTML", () => {
    const comment = addComment(
      '/explain-it/step-card',
      { selector: 'h1', text: 'Room', note: 'Bigger' },
      boardsFolder(dir),
    );
    assert.equal(
      existsSync(join(dir, 'explain-it/step-card.comments.json')),
      true,
    );
    assert.equal(comment.selector, 'h1');
    assert.equal(comment.text, 'Room');
  });

  it('keeps a board note in board.comments.json with its point', () => {
    const comment = addComment(
      '/explain-it',
      { at: { x: 120, y: 40 }, note: 'Add a section' },
      boardsFolder(dir),
    );
    assert.equal(existsSync(join(dir, 'explain-it/board.comments.json')), true);
    assert.deepEqual(comment.at, { x: 120, y: 40 });
    assert.equal('selector' in comment, false);
    assert.deepEqual(readComments('/explain-it', boardsFolder(dir)), [comment]);
  });

  it('refuses an address deeper than a frame or naming the board notes as a frame', () => {
    const folder = boardsFolder(dir);
    assert.throws(() => readComments('/explain-it/step-card/more', folder));
    assert.throws(() => readComments('/explain-it/board', folder));
    assert.throws(() => readComments('/../outside', folder));
  });

  it('maps comments files back to their addresses', () => {
    const folder = boardsFolder(dir);
    assert.equal(
      addressOfCommentsFile(
        join(dir, 'explain-it/board.comments.json'),
        folder,
      ),
      '/explain-it',
    );
    assert.equal(
      addressOfCommentsFile(
        join(dir, 'explain-it/start.comments.json'),
        folder,
      ),
      '/explain-it/start',
    );
    assert.equal(
      addressOfCommentsFile(join(dir, 'explain-it/start.html'), folder),
      null,
    );
  });

  it('lists open comments by address, board notes first', () => {
    const folder = boardsFolder(dir);
    const frame = addComment(
      '/explain-it/start',
      { selector: 'h1', text: 'Start', note: 'Shorter' },
      folder,
    );
    const note = addComment(
      '/explain-it',
      { at: { x: 0, y: 0 }, note: 'Move' },
      folder,
    );
    const done = addComment(
      '/explain-it/start',
      { selector: 'p', text: 'Body', note: 'Cut' },
      folder,
    );
    resolveComment('/explain-it/start', done.id, 'Cut it.', folder);
    assert.deepEqual(listOpenComments(folder), [
      { address: '/explain-it', comments: [note] },
      { address: '/explain-it/start', comments: [frame] },
    ]);
  });

  it('clears the resolution when a comment is reopened', () => {
    const folder = boardsFolder(dir);
    const comment = addComment(
      '/explain-it',
      { at: { x: 1, y: 2 }, note: 'Move' },
      folder,
    );
    resolveComment('/explain-it', comment.id, 'Moved.', folder);
    const reopened = updateComment(
      '/explain-it',
      comment.id,
      { status: 'open' },
      folder,
    );
    assert.equal('resolution' in reopened, false);
    assert.equal(reopened.status, 'open');
  });
});

describe('a plain folder', () => {
  it("keeps each address's comments at the path its segments name", () => {
    const folder = plainFolder(dir);
    addComment(
      '/components-button--variants',
      { selector: 'button', text: 'Save', note: 'Wider' },
      folder,
    );
    addComment(
      '/classes/[classId]',
      { selector: 'h1', text: 'Class', note: 'Bold' },
      folder,
    );
    assert.equal(
      existsSync(join(dir, 'components-button--variants.comments.json')),
      true,
    );
    assert.deepEqual(
      listOpenComments(folder).map((entry) => entry.address),
      ['/classes/[classId]', '/components-button--variants'],
    );
  });

  it('refuses `.` and `..` segments, which would save outside the folder', () => {
    const folder = plainFolder(join(dir, 'app'));
    const fields = { selector: 'h1', text: 'Home', note: 'Bold' };
    for (const address of ['/.', '/..', '/a/../b', '/./a']) {
      assert.throws(() => addComment(address, fields, folder), /Bad address/);
    }
    assert.equal(existsSync(join(dir, 'app.comments.json')), false);
  });
});
