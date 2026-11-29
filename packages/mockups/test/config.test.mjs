// ============================================================================
// Config — Tests
// ============================================================================
//
// Covers finding `.mockups/` from a folder below it, the defaults, sources,
// rejecting bad settings, and reading a port from its variable or the config.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { basename, join } from 'node:path';

import { loadMockups, resolvePort } from '../src/config.mjs';
import { makeRepo, writeFiles } from './repo.mjs';

let repo;

afterEach(() => repo?.remove());

describe('loadMockups', () => {
  test('finds .mockups from a folder below the root, with defaults', () => {
    repo = makeRepo();
    writeFiles(repo.root, { 'packages/web/src/.keep': '' });

    const mockups = loadMockups(join(repo.root, 'packages/web/src'));

    assert.equal(mockups.repoDir, repo.root);
    assert.equal(mockups.pagesDir, join(repo.root, '.mockups/pages'));
    assert.equal(mockups.name, basename(repo.root));
    assert.deepEqual(mockups.server, {
      portEnv: 'MOCKUPS_PORT',
      port: undefined,
    });
    assert.deepEqual(mockups.stylesheets, []);
    assert.equal(mockups.cssModules, null);
    assert.deepEqual(mockups.sources, []);
  });

  test('reads sources with their comments folder and noun', () => {
    repo = makeRepo({
      sources: { storybook: { portEnv: 'STORYBOOK_PORT', noun: 'story' } },
    });

    const [source] = loadMockups(repo.root).sources;

    assert.deepEqual(source, {
      name: 'storybook',
      portEnv: 'STORYBOOK_PORT',
      port: undefined,
      noun: 'story',
      commentsDir: join(repo.root, '.mockups/comments/storybook'),
    });
  });

  test('says to run init when there is no .mockups folder', () => {
    assert.throws(() => loadMockups('/'), /npx mockups init/);
  });

  test('refuses a stylesheet outside the repository', () => {
    repo = makeRepo({ stylesheets: ['../elsewhere.css'] });

    assert.throws(() => loadMockups(repo.root), /inside the repository/);
  });

  test('refuses a source named resolve', () => {
    repo = makeRepo({ sources: { resolve: {} } });

    assert.throws(() => loadMockups(repo.root), /not "resolve"/);
  });

  test('refuses a port that is not a whole number', () => {
    repo = makeRepo({ port: '4700' });

    assert.throws(() => loadMockups(repo.root), /positive whole number/);
  });
});

describe('resolvePort', () => {
  test('prefers the variable, then the fixed port', () => {
    process.env.MOCKUPS_TEST_PORT = '5100';

    assert.equal(
      resolvePort({ portEnv: 'MOCKUPS_TEST_PORT', port: 4700 }),
      5100,
    );
    assert.equal(
      resolvePort({ portEnv: 'MOCKUPS_UNSET_PORT', port: 4700 }),
      4700,
    );
    assert.equal(resolvePort({ portEnv: 'MOCKUPS_UNSET_PORT' }), null);

    delete process.env.MOCKUPS_TEST_PORT;
  });
});
