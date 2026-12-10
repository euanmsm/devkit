// ============================================================================
// Init Tests
// ============================================================================
//
// Covers `mockups init` in an empty repo, with the comments setup it runs
// first, a second run that keeps everything, and merging into an existing
// `.mcp.json` and `package.json` without touching their own servers and
// scripts.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { listBoardProblems } from '../server/board-rules.mjs';
import { readBoard } from '../server/boards.mjs';
import { renderFrame } from '../server/frame-page.mjs';
import { MCP_SERVER } from '@euanmsm/comments/init';
import { initMockups } from '../server/init.mjs';

/** The `mockups` command, run as a child process. */
const MOCKUPS_BIN = fileURLToPath(
  new URL('../bin/mockups.mjs', import.meta.url),
);

let repo = '';

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'mockups-init-'));
});

afterEach(() => rmSync(repo, { recursive: true }));

describe('mockups init', () => {
  it('fails with a short message when .mcp.json is not valid JSON', () => {
    writeFileSync(join(repo, '.mcp.json'), '{ "mcpServers": ');
    const result = spawnSync(process.execPath, [MOCKUPS_BIN, 'init'], {
      cwd: repo,
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /\.mcp\.json is not valid JSON/);
    assert.doesNotMatch(result.stderr, /\bat \S+:\d+:\d+/);
  });
});

describe('initMockups', () => {
  it('writes every starter file in an empty repo', async () => {
    writeFileSync(join(repo, 'package.json'), `{ "name": "acme" }\n`);
    assert.deepEqual(await initMockups(repo), [
      { path: '.comments/config.json', outcome: 'wrote' },
      { path: '.comments/.gitignore', outcome: 'wrote' },
      { path: '.comments/.local', outcome: 'wrote' },
      { path: 'package.json', outcome: 'updated' },
      { path: '.mcp.json', outcome: 'wrote' },
      { path: '.mockups/config.json', outcome: 'wrote' },
      { path: '.mockups/shells/none.html', outcome: 'wrote' },
      { path: '.mockups/boards/example', outcome: 'wrote' },
      { path: '.claude/skills/mockups/SKILL.md', outcome: 'wrote' },
    ]);
    assert.deepEqual(readJson('.mockups/config.json'), {
      name: basename(repo),
      stylesheets: [],
    });
    assert.equal(existsSync(join(repo, '.mockups/.gitignore')), false);
    assert.equal(existsSync(join(repo, '.mockups/.local')), false);
    assert.ok(read('.mockups/shells/none.html').includes('<!-- content -->'));
    assert.deepEqual(readJson('.mcp.json'), {
      mcpServers: { comments: MCP_SERVER },
    });
    assert.deepEqual(readJson('package.json').scripts, {
      comments: 'comments',
      mockups: 'mockups dev',
      boards: 'mockups boards',
    });
    assert.ok(read('.claude/skills/mockups/SKILL.md').includes('# Mockups'));
  });

  it('makes a valid example board whose frames render', async () => {
    await initMockups(repo);
    const boardsDir = join(repo, '.mockups/boards');
    const board = readBoard(boardsDir, 'example');
    assert.deepEqual(listBoardProblems(board), []);
    assert.deepEqual(
      board.frames.map((frame) => frame.id),
      ['welcome', 'card'],
    );
    assert.ok(existsSync(join(boardsDir, 'example/board.css')));
    const page = renderFrame(
      { boardsDir, shellsDir: join(repo, '.mockups/shells') },
      'example',
      'welcome',
    );
    assert.ok(page.includes('<h1>Welcome</h1>'));
    assert.ok(page.includes('href="/_/boards/example/board.css"'));
  });

  it('keeps everything on a second run', async () => {
    writeFileSync(join(repo, 'package.json'), '{}');
    await initMockups(repo);
    writeFileSync(join(repo, '.mockups/config.json'), `{ "name": "mine" }`);
    const results = await initMockups(repo);
    assert.deepEqual(
      results.map((result) => result.outcome),
      Array(9).fill('kept'),
    );
    assert.equal(read('.mockups/config.json'), `{ "name": "mine" }`);
  });

  it('merges into an existing .mcp.json, keeping its servers', async () => {
    writeFileSync(
      join(repo, '.mcp.json'),
      JSON.stringify({ mcpServers: { other: { command: 'other' } }, x: 1 }),
    );
    const results = await initMockups(repo);
    assert.deepEqual(results[4], { path: '.mcp.json', outcome: 'updated' });
    assert.deepEqual(readJson('.mcp.json'), {
      mcpServers: { other: { command: 'other' }, comments: MCP_SERVER },
      x: 1,
    });
  });

  it('leaves an existing comments server alone', async () => {
    const mine = { mcpServers: { comments: { command: 'mine' } } };
    writeFileSync(join(repo, '.mcp.json'), JSON.stringify(mine));
    const results = await initMockups(repo);
    assert.deepEqual(results[4], { path: '.mcp.json', outcome: 'kept' });
    assert.deepEqual(readJson('.mcp.json'), mine);
  });

  it("refuses a .mcp.json that isn't an object", async () => {
    writeFileSync(join(repo, '.mcp.json'), '[]');
    await assert.rejects(initMockups(repo), /must hold a JSON object/);
  });

  it('adds only the scripts package.json lacks, keeping its own and its indent', async () => {
    writeFileSync(
      join(repo, 'package.json'),
      `{\n\t"name": "acme",\n\t"scripts": {\n\t\t"boards": "my-boards",\n\t\t"test": "node --test"\n\t}\n}\n`,
    );
    await initMockups(repo);
    const pkg = readJson('package.json');
    assert.equal(pkg.name, 'acme');
    assert.deepEqual(pkg.scripts, {
      boards: 'my-boards',
      test: 'node --test',
      comments: 'comments',
      mockups: 'mockups dev',
    });
    assert.ok(read('package.json').includes('\n\t"scripts"'));
  });

  it('skips package.json when the repo has none', async () => {
    const results = await initMockups(repo);
    assert.deepEqual(
      results.filter((result) => result.path === 'package.json'),
      [{ path: 'package.json', outcome: 'skipped' }],
    );
    assert.equal(existsSync(join(repo, 'package.json')), false);
  });
});

/**
 * Reads a file in the scratch repo.
 *
 * @param path - The file's path from the repo's root
 * @returns Its text
 */
function read(path) {
  return readFileSync(join(repo, path), 'utf8');
}

/**
 * Reads a JSON file in the scratch repo.
 *
 * @param path - The file's path from the repo's root
 * @returns Its parsed value
 */
function readJson(path) {
  return JSON.parse(read(path));
}
