// ============================================================================
// Init Tests
// ============================================================================
//
// Covers `initComments`: the `.comments/` folder with its config and
// `.gitignore`, the npm script, the `.mcp.json` entry, never overwriting what
// exists, and the `.zshrc` snippet naming the channel's gate and server.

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
import { afterEach, beforeEach, describe, it } from 'node:test';
import { DEFAULT_CONFIG } from '../server/comments-root.mjs';
import {
  initComments,
  MCP_SERVER,
  NEXT_STEPS,
  zshrcSnippet,
} from '../server/init.mjs';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-init-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('initComments', () => {
  it('writes the folder, script and channel server into a bare repo', () => {
    writeFileSync(join(dir, 'package.json'), '{\n  "name": "x"\n}\n');
    const results = initComments({ repoDir: dir });
    assert.deepEqual(results, [
      { path: '.comments/config.json', outcome: 'wrote' },
      { path: '.comments/.gitignore', outcome: 'wrote' },
      { path: '.comments/.local', outcome: 'wrote' },
      { path: 'package.json', outcome: 'updated' },
      { path: '.mcp.json', outcome: 'wrote' },
    ]);
    assert.deepEqual(readJson('.comments/config.json'), DEFAULT_CONFIG);
    assert.equal(read('.comments/.gitignore'), '.local/\n');
    assert.deepEqual(readJson('package.json').scripts, {
      comments: 'comments',
    });
    assert.deepEqual(readJson('.mcp.json'), {
      mcpServers: { comments: MCP_SERVER },
    });
    assert.deepEqual(MCP_SERVER.args, ['--no-install', 'comments', 'channel']);
  });

  it('keeps every file, script and server that exists', () => {
    mkdirSync(join(dir, '.comments'));
    writeFileSync(join(dir, '.comments/config.json'), '{"sources":{}}\n');
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ scripts: { comments: 'node mine.js' } }),
    );
    writeFileSync(
      join(dir, '.mcp.json'),
      JSON.stringify({ mcpServers: { comments: { command: 'mine' } } }),
    );
    const outcomes = Object.fromEntries(
      initComments({ repoDir: dir }).map(({ path, outcome }) => [
        path,
        outcome,
      ]),
    );
    assert.equal(outcomes['.comments/config.json'], 'kept');
    assert.equal(outcomes['package.json'], 'kept');
    assert.equal(outcomes['.mcp.json'], 'kept');
    assert.equal(read('.comments/config.json'), '{"sources":{}}\n');
    assert.equal(readJson('package.json').scripts.comments, 'node mine.js');
  });

  it('adds its server beside the other servers in .mcp.json', () => {
    writeFileSync(
      join(dir, '.mcp.json'),
      JSON.stringify({ mcpServers: { other: { command: 'x' } } }),
    );
    const result = initComments({ repoDir: dir }).find(
      ({ path }) => path === '.mcp.json',
    );
    assert.equal(result.outcome, 'updated');
    assert.deepEqual(Object.keys(readJson('.mcp.json').mcpServers), [
      'other',
      'comments',
    ]);
  });

  it('skips the script when the repo has no package.json', () => {
    const result = initComments({ repoDir: dir }).find(
      ({ path }) => path === 'package.json',
    );
    assert.equal(result.outcome, 'skipped');
    assert.equal(existsSync(join(dir, 'package.json')), false);
  });
});

describe('the next steps', () => {
  it('give the channel snippet with its gate and server name', () => {
    const snippet = zshrcSnippet();
    assert.match(snippet, /grep -q '"comments"'/);
    assert.match(snippet, /COMMENTS_CHANNEL=1/);
    assert.match(snippet, /server:comments/);
    assert.match(NEXT_STEPS, /@euanmsm\/comments\/storybook/);
    assert.match(NEXT_STEPS, /COMMENTS_CHANNEL=1/);
  });
});

/**
 * Reads a file in the test's repo.
 *
 * @param path - The path from the repo's root
 * @returns The file's text
 */
function read(path) {
  return readFileSync(join(dir, path), 'utf8');
}

/**
 * Reads a JSON file in the test's repo.
 *
 * @param path - The path from the repo's root
 * @returns The parsed value
 */
function readJson(path) {
  return JSON.parse(read(path));
}
