// ============================================================================
// CLI — Tests
// ============================================================================
//
// Runs the `mockups` command: `init` writing the starter files without
// overwriting, and `comments` listing and resolving on the mockups and on a
// source.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildInstructions } from '../src/channel.mjs';
import { MCP_SERVER } from '../src/init.mjs';
import { makeRepo, writeFiles } from './repo.mjs';

const BIN = fileURLToPath(new URL('../bin/mockups.mjs', import.meta.url));

let repo;

afterEach(() => repo?.remove());

describe('mockups init', () => {
  test('writes the starter files and adds the channel to .mcp.json', () => {
    repo = makeRepo();
    writeFiles(repo.root, {
      '.mockups/config.json': '{"name":"mine"}',
      '.mcp.json': JSON.stringify({ mcpServers: { other: { command: 'x' } } }),
    });

    const result = run(['init']);
    const mcp = JSON.parse(readFileSync(join(repo.root, '.mcp.json'), 'utf8'));

    assert.equal(result.status, 0);
    assert.match(result.stdout, /kept {5}\.mockups\/config\.json/);
    assert.match(result.stdout, /wrote {4}\.mockups\/shells\/none\.html/);
    assert.match(result.stdout, /updated {2}\.mcp\.json/);
    assert.equal(
      readFileSync(join(repo.root, '.mockups/config.json'), 'utf8'),
      '{"name":"mine"}',
    );
    assert.deepEqual(mcp.mcpServers, {
      other: { command: 'x' },
      mockups: MCP_SERVER,
    });
    assert.equal(
      readFileSync(join(repo.root, '.mockups/.gitignore'), 'utf8'),
      '.local/\n',
    );
  });
});

describe('mockups comments', () => {
  test('lists and resolves comments on the mockups and on a source', () => {
    repo = makeRepo({ sources: { storybook: { noun: 'story' } } });
    writeFiles(repo.root, {
      '.mockups/pages/home/loaded.comments.json': comments('c_page01'),
      '.mockups/comments/storybook/button--primary.comments.json':
        comments('c_story1'),
    });

    const pages = run(['comments']);
    const stories = run(['comments', 'storybook']);
    const resolved = run([
      'comments',
      'storybook',
      'resolve',
      'c_story1',
      'Made it blue',
    ]);
    const saved = JSON.parse(
      readFileSync(
        join(
          repo.root,
          '.mockups/comments/storybook/button--primary.comments.json',
        ),
        'utf8',
      ),
    );

    assert.match(pages.stdout, /\/home\/loaded[\s\S]*c_page01/);
    assert.doesNotMatch(pages.stdout, /c_story1/);
    assert.match(stories.stdout, /\/button--primary[\s\S]*c_story1/);
    assert.equal(resolved.status, 0);
    assert.equal(saved[0].status, 'resolved');
    assert.equal(saved[0].resolution, 'Made it blue');
  });

  test('fails on a source the config does not list', () => {
    repo = makeRepo();

    const result = run(['comments', 'storybook']);

    assert.equal(result.status, 1);
    assert.match(result.stderr, /No source named "storybook"/);
  });
});

describe('channel instructions', () => {
  test('tell the session how to resolve comments from every source', () => {
    const text = buildInstructions([{ name: 'storybook', noun: 'story' }]);

    assert.match(text, /npx mockups comments resolve <comment_id>/);
    assert.match(text, /For `storybook`, the comment is on a story/);
    assert.match(text, /npx mockups comments storybook resolve <comment_id>/);
  });
});

/**
 * Runs the CLI in the test repository.
 *
 * @param args - The arguments after `mockups`
 * @returns The exit status and output
 */
function run(args) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd: repo.root,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
}

/**
 * Builds a comments file holding one open comment.
 *
 * @param id - The comment's id
 * @returns The file's JSON text
 */
function comments(id) {
  return JSON.stringify([
    {
      id,
      selector: 'h1',
      text: 'Title',
      note: 'Bigger',
      status: 'open',
      created: '2026-11-29T10:00:00.000Z',
    },
  ]);
}
