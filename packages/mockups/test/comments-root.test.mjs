// ============================================================================
// Comments Root Tests
// ============================================================================
//
// Covers mockups and the `comments` command agreeing on which `.comments/`
// folder holds the boards' comments and the options, from the same place, in
// each layout a repo can have: `.mockups/` at the root, or in a sub-folder
// with or without its own `.comments/config.json` or `package.json`.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  addComment,
  boardsFolder,
  commentsFolder,
  findRepoDir,
  optionsFileOf,
} from '@euanmsm/comments/server';
import { loadMockups } from '../server/config.mjs';

const COMMENTS_BIN = join(
  dirname(
    createRequire(import.meta.url).resolve('@euanmsm/comments/package.json'),
  ),
  'bin/comments.mjs',
);

let repo = '';

beforeEach(() => {
  repo = realpathSync(mkdtempSync(join(tmpdir(), 'mockups-root-')));
  mkdirSync(join(repo, '.git'));
  writeFileSync(join(repo, 'package.json'), '{}');
});

afterEach(() => {
  rmSync(repo, { recursive: true });
});

describe('mockups and comments agree on .comments/', () => {
  const layouts = [
    {
      name: '.mockups/ at the root',
      make: () => addMockups(repo),
      start: '.',
      root: '.',
    },
    {
      name: 'a sub-folder with its own .comments/config.json',
      make: () => {
        addMockups(join(repo, 'playground'));
        addConfig(join(repo, 'playground'));
        writeFileSync(join(repo, 'playground/package.json'), '{}');
      },
      start: 'playground',
      root: 'playground',
    },
    {
      name: 'a sub-folder with a package.json but no .comments/config.json',
      make: () => {
        addMockups(join(repo, 'playground'));
        writeFileSync(join(repo, 'playground/package.json'), '{}');
      },
      start: 'playground',
      root: '.',
    },
    {
      name: 'a sub-folder below a set-up root',
      make: () => {
        addConfig(repo);
        addMockups(join(repo, 'design'));
      },
      start: 'design',
      root: '.',
    },
  ];

  for (const layout of layouts) {
    it(`uses the same folder with ${layout.name}`, () => {
      layout.make();
      const start = join(repo, layout.start);
      const root = join(repo, layout.root);
      const mockups = loadMockups(start);
      assert.equal(findRepoDir(start), root);
      assert.equal(mockups.commentsRepoDir, root);
      assert.equal(mockups.commentsDir, commentsFolder('mockups', root).dir);
      assert.equal(mockups.optionsFile, optionsFileOf(root));
    });
  }

  it("lists with the comments command what mockups saved, from the mockups' folder", () => {
    addMockups(join(repo, 'playground'));
    addConfig(join(repo, 'playground'));
    const mockups = loadMockups(join(repo, 'playground'));
    addComment(
      '/board-a/frame-a',
      { selector: 'h1', text: 'Title', note: 'Say hello' },
      boardsFolder(mockups.commentsDir),
    );
    const listed = spawnSync(process.execPath, [COMMENTS_BIN, 'list'], {
      cwd: join(repo, 'playground'),
      encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1' },
    });
    assert.equal(listed.status, 0);
    assert.match(listed.stdout, /Say hello/);
  });
});

// ---- Helpers ----------------------------------------------------------------

/**
 * Makes a `.mockups/config.json` in a folder.
 *
 * @param dir - The folder
 */
function addMockups(dir) {
  mkdirSync(join(dir, '.mockups'), { recursive: true });
  writeFileSync(join(dir, '.mockups/config.json'), '{}');
}

/**
 * Makes a `.comments/config.json` in a folder.
 *
 * @param dir - The folder
 */
function addConfig(dir) {
  mkdirSync(join(dir, '.comments'), { recursive: true });
  writeFileSync(join(dir, '.comments/config.json'), '{}');
}
