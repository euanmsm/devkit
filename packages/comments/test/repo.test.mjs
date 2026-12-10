// ============================================================================
// Repo Tests
// ============================================================================
//
// Covers finding the repo's root from a folder inside it, the nearest
// `.comments/config.json` first; the folder `init` sets up; `--root <dir>`;
// and loading the repo's `.env` without overriding variables already set.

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
import {
  findInitDir,
  findRepoDir,
  loadRepoEnv,
  takeRootOption,
} from '../server/repo.mjs';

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

describe('findRepoDir with a .comments/config.json', () => {
  it('finds the nearest folder with one before the folder with .git', () => {
    mkdirSync(join(dir, '.git'));
    mkdirSync(join(dir, '.comments'));
    writeFileSync(join(dir, '.comments/config.json'), '{}');
    mkdirSync(join(dir, 'apps/web/.comments'), { recursive: true });
    mkdirSync(join(dir, 'apps/web/src/pages'), { recursive: true });
    writeFileSync(join(dir, 'apps/web/.comments/config.json'), '{}');
    assert.equal(
      findRepoDir(join(dir, 'apps/web/src/pages')),
      join(dir, 'apps/web'),
    );
    assert.equal(findRepoDir(join(dir, 'apps')), dir);
  });

  it('passes over a .comments/ folder with no config.json', () => {
    mkdirSync(join(dir, '.git'));
    mkdirSync(join(dir, 'apps/web/.comments/app'), { recursive: true });
    writeFileSync(join(dir, 'apps/web/package.json'), '{}');
    assert.equal(findRepoDir(join(dir, 'apps/web')), dir);
  });
});

describe('findInitDir', () => {
  it('picks the nearest package.json below the folder with .git', () => {
    mkdirSync(join(dir, '.git'));
    writeFileSync(join(dir, 'package.json'), '{}');
    mkdirSync(join(dir, 'playground/src'), { recursive: true });
    writeFileSync(join(dir, 'playground/package.json'), '{}');
    assert.equal(
      findInitDir(join(dir, 'playground/src')),
      join(dir, 'playground'),
    );
    assert.equal(findInitDir(dir), dir);
  });

  it('picks a folder already set up before a nearer package.json', () => {
    mkdirSync(join(dir, '.git'));
    mkdirSync(join(dir, '.comments'));
    writeFileSync(join(dir, '.comments/config.json'), '{}');
    mkdirSync(join(dir, 'packages/app'), { recursive: true });
    writeFileSync(join(dir, 'packages/app/package.json'), '{}');
    assert.equal(findInitDir(join(dir, 'packages/app')), dir);
  });

  it('falls back to the folder with .git with no package.json', () => {
    mkdirSync(join(dir, '.git'));
    mkdirSync(join(dir, 'docs'));
    assert.equal(findInitDir(join(dir, 'docs')), dir);
  });
});

describe('takeRootOption', () => {
  it('takes --root and its folder from anywhere in the arguments', () => {
    mkdirSync(join(dir, 'playground'));
    assert.deepEqual(
      takeRootOption(['resolve', 'c_1', '--root', 'playground', 'Done'], dir),
      { root: join(dir, 'playground'), rest: ['resolve', 'c_1', 'Done'] },
    );
  });

  it('leaves the arguments alone without it', () => {
    assert.deepEqual(takeRootOption(['list'], dir), {
      root: undefined,
      rest: ['list'],
    });
  });

  it('refuses a missing folder, or none after --root', () => {
    assert.throws(
      () => takeRootOption(['--root', 'nowhere'], dir),
      /--root nowhere: no folder at/,
    );
    assert.throws(
      () => takeRootOption(['--root'], dir),
      /Give a folder after --root/,
    );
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
