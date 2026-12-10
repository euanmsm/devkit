// ============================================================================
// Comments Root Tests
// ============================================================================
//
// Covers the paths inside `.comments/`, each source's folder and layout, the
// sources found on disk, and `config.json` read over its defaults.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  commentsFolder,
  DEFAULT_CONFIG,
  listSources,
  optionsFileOf,
  readConfig,
  registryDirOf,
  serverFileOf,
  sourceHint,
} from '../server/comments-root.mjs';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-root-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('the .comments folder', () => {
  it('keeps the options and the registry in .local', () => {
    assert.equal(
      optionsFileOf(dir),
      join(dir, '.comments/.local/options.json'),
    );
    assert.equal(registryDirOf(dir), join(dir, '.comments/.local/servers'));
    assert.equal(
      serverFileOf('storybook', dir),
      join(dir, '.comments/.local/servers/storybook.json'),
    );
    assert.throws(() => serverFileOf('../up', dir), /Bad source/);
  });

  it('gives mockups the boards layout and every other source the plain one', () => {
    assert.deepEqual(commentsFolder('mockups', dir), {
      dir: join(dir, '.comments/mockups'),
      layout: 'boards',
    });
    assert.deepEqual(commentsFolder('storybook', dir), {
      dir: join(dir, '.comments/storybook'),
      layout: 'plain',
    });
  });

  it('refuses a source that is not a plain folder name', () => {
    assert.throws(() => commentsFolder('../out', dir), /Bad source/);
    assert.throws(() => commentsFolder('.local', dir), /Bad source/);
  });

  it('lists the source folders, leaving out .local', () => {
    mkdirSync(join(dir, '.comments/.local'), { recursive: true });
    mkdirSync(join(dir, '.comments/storybook'));
    mkdirSync(join(dir, '.comments/app'));
    writeFileSync(join(dir, '.comments/config.json'), '{}');
    assert.deepEqual(listSources(dir), ['app', 'storybook']);
  });

  it('lists no sources when there is no folder', () => {
    assert.deepEqual(listSources(dir), []);
  });
});

describe('readConfig', () => {
  it('gives the defaults when there is no config', () => {
    assert.deepEqual(readConfig(dir), DEFAULT_CONFIG);
  });

  it("reads each source's settings over its defaults, ignoring unknown keys", () => {
    mkdirSync(join(dir, '.comments'));
    writeFileSync(
      join(dir, '.comments/config.json'),
      JSON.stringify({
        sources: { app: { hint: 'Pages live in src/pages.' }, web: {} },
        other: true,
      }),
    );
    const config = readConfig(dir);
    assert.equal(sourceHint(config, 'app'), 'Pages live in src/pages.');
    assert.equal(
      sourceHint(config, 'storybook'),
      DEFAULT_CONFIG.sources.storybook.hint,
    );
    assert.equal(sourceHint(config, 'web'), '');
    assert.equal('other' in config, false);
  });

  it('turns a hint off with an empty string', () => {
    mkdirSync(join(dir, '.comments'));
    writeFileSync(
      join(dir, '.comments/config.json'),
      JSON.stringify({ sources: { storybook: { hint: '' } } }),
    );
    assert.equal(sourceHint(readConfig(dir), 'storybook'), '');
  });

  it('refuses a config that is not a JSON object', () => {
    mkdirSync(join(dir, '.comments'));
    writeFileSync(join(dir, '.comments/config.json'), '[1]');
    assert.throws(() => readConfig(dir), /must hold a JSON object/);
  });
});
