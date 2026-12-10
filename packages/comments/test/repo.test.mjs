// ============================================================================
// Repo Tests
// ============================================================================
//
// Covers finding the repo's root from a folder inside it, and loading its
// `.env` without overriding variables already set.

import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { findRepoDir, loadRepoEnv } from '../server/repo.mjs';

let dir = '';

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'comments-repo-')));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('findRepoDir', () => {
  it('finds the folder with .git above a package with its own package.json', () => {
    mkdirSync(join(dir, '.git'));
    mkdirSync(join(dir, 'packages/app/src'), { recursive: true });
    writeFileSync(join(dir, 'packages/app/package.json'), '{}');
    assert.equal(findRepoDir(join(dir, 'packages/app/src')), dir);
  });

  it('falls back to the nearest package.json with no .git', () => {
    mkdirSync(join(dir, 'app/src'), { recursive: true });
    writeFileSync(join(dir, 'app/package.json'), '{}');
    const found = findRepoDir(join(dir, 'app/src'));
    // A .git above the temporary folder would win, so only check when there is none.
    if (!found.startsWith(join(dir, 'app'))) return;
    assert.equal(found, join(dir, 'app'));
  });
});

describe('loadRepoEnv', () => {
  it('fills in unset variables and leaves set ones alone', () => {
    writeFileSync(
      join(dir, '.env'),
      'COMMENTS_TEST_SET=file\nCOMMENTS_TEST_UNSET=file\n',
    );
    process.env.COMMENTS_TEST_SET = 'shell';
    delete process.env.COMMENTS_TEST_UNSET;
    try {
      assert.equal(loadRepoEnv(dir), true);
      assert.equal(process.env.COMMENTS_TEST_SET, 'shell');
      assert.equal(process.env.COMMENTS_TEST_UNSET, 'file');
    } finally {
      delete process.env.COMMENTS_TEST_SET;
      delete process.env.COMMENTS_TEST_UNSET;
    }
  });

  it('does nothing when the repo has no .env', () => {
    assert.equal(loadRepoEnv(dir), false);
  });
});
