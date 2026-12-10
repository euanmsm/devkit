// ============================================================================
// Config Tests
// ============================================================================
//
// Covers finding `.mockups/config.json` from a folder below it, the settings it
// turns into, its defaults, the boards folder override, the port, and the
// errors for a config that is missing or wrong.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  DEFAULT_PORT,
  findMockupsRepo,
  loadMockups,
  readPort,
} from '../server/config.mjs';

let repo = '';
const saved = {};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'mockups-config-'));
  mkdirSync(join(repo, '.mockups'));
  for (const name of ['MOCKUPS_BOARDS_DIR', 'MOCKUPS_PORT']) {
    saved[name] = process.env[name];
    delete process.env[name];
  }
});

afterEach(() => {
  rmSync(repo, { recursive: true });
  for (const [name, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe('loadMockups', () => {
  it('finds the config from a folder below it, with every path absolute', () => {
    writeConfig({
      name: 'acme',
      stylesheets: ['./styles/tokens.css', 'styles/base.css'],
      cssModules: { dir: 'components', globals: 'styles' },
    });
    mkdirSync(join(repo, 'a/b'), { recursive: true });
    const mockups = loadMockups(join(repo, 'a/b'));
    assert.deepEqual(mockups, {
      repoDir: repo,
      commentsRepoDir: repo,
      mockupsDir: join(repo, '.mockups'),
      boardsDir: join(repo, '.mockups/boards'),
      shellsDir: join(repo, '.mockups/shells'),
      commentsDir: join(repo, '.comments/mockups'),
      optionsFile: join(repo, '.comments/.local/options.json'),
      name: 'acme',
      stylesheets: ['styles/tokens.css', 'styles/base.css'],
      cssModules: {
        dir: join(repo, 'components'),
        globals: join(repo, 'styles'),
      },
    });
  });

  it("defaults the name to the folder's, and has no stylesheets or CSS modules", () => {
    writeConfig({});
    const mockups = loadMockups(repo);
    assert.equal(mockups.name, basename(repo));
    assert.deepEqual(mockups.stylesheets, []);
    assert.equal(mockups.cssModules, null);
  });

  it('leaves globals null when cssModules names none', () => {
    writeConfig({ cssModules: { dir: 'components' } });
    assert.equal(loadMockups(repo).cssModules.globals, null);
  });

  it('takes the boards folder from MOCKUPS_BOARDS_DIR', () => {
    writeConfig({});
    process.env.MOCKUPS_BOARDS_DIR = join(repo, 'elsewhere');
    assert.equal(loadMockups(repo).boardsDir, join(repo, 'elsewhere'));
  });

  it('says to run init when there is no config', () => {
    rmSync(join(repo, '.mockups'), { recursive: true });
    assert.equal(findMockupsRepo(repo), null);
    assert.throws(
      () => loadMockups(repo),
      (error) => error.message.includes('Run `npx mockups init`'),
    );
  });

  for (const [label, config, problem] of [
    ['invalid JSON', '{', 'is not valid JSON'],
    ['a list', '[]', 'must hold a JSON object'],
    ["a name that isn't text", { name: 3 }, '"name" must be a string'],
    [
      "stylesheets that aren't a list",
      { stylesheets: 'a.css' },
      'list of paths',
    ],
    [
      'a stylesheet outside the repo',
      { stylesheets: ['../a.css'] },
      'inside the repo',
    ],
    ['an absolute stylesheet', { stylesheets: ['/a.css'] }, 'inside the repo'],
    ['cssModules with no dir', { cssModules: {} }, 'with a "dir"'],
  ]) {
    it(`refuses ${label}`, () => {
      writeConfig(config);
      assert.throws(
        () => loadMockups(repo),
        (error) => error.message.includes(problem),
      );
    });
  }
});

describe('readPort', () => {
  it('reads MOCKUPS_PORT', () => {
    process.env.MOCKUPS_PORT = '7001';
    assert.equal(readPort(), 7001);
  });

  it('falls back to 6008', () => {
    assert.equal(readPort(), 6008);
    assert.equal(DEFAULT_PORT, 6008);
  });
});

/**
 * Writes the scratch repo's `config.json`.
 *
 * @param config - The config, or its raw text
 */
function writeConfig(config) {
  writeFileSync(
    join(repo, '.mockups/config.json'),
    typeof config === 'string' ? config : JSON.stringify(config),
  );
}
