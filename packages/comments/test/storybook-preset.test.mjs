// ============================================================================
// Storybook Preset Tests
// ============================================================================
//
// Covers the addon's preset: the comments plugin and the preview file only in
// the dev server outside Vitest, the story address check, and the package
// export Storybook resolves the addon through.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  PREVIEW_FILE,
  previewAnnotations,
  STORY_ADDRESS,
  viteFinal,
} from '../storybook/preset.mjs';

let dir = '';
let savedVitest;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-storybook-'));
  savedVitest = process.env.VITEST;
  delete process.env.VITEST;
});

afterEach(() => {
  rmSync(dir, { recursive: true });
  if (savedVitest === undefined) delete process.env.VITEST;
  else process.env.VITEST = savedVitest;
});

describe('the storybook preset', () => {
  it('adds the storybook comments plugin in the dev server', async () => {
    const config = await viteFinal(
      { plugins: [{ name: 'other' }] },
      { configType: 'DEVELOPMENT', configDir: dir },
    );
    assert.deepEqual(
      config.plugins.map((plugin) => plugin.name),
      ['other', 'comments:storybook'],
    );
  });

  it('leaves builds and Vitest runs alone', async () => {
    const vite = { plugins: [] };
    assert.equal(await viteFinal(vite, { configType: 'PRODUCTION' }), vite);
    assert.deepEqual(
      await previewAnnotations(['a'], { configType: 'PRODUCTION' }),
      ['a'],
    );
    process.env.VITEST = 'true';
    assert.equal(await viteFinal(vite, { configType: 'DEVELOPMENT' }), vite);
    assert.deepEqual(
      await previewAnnotations(['a'], { configType: 'DEVELOPMENT' }),
      ['a'],
    );
  });

  it('adds the preview file in the dev server', async () => {
    assert.deepEqual(
      await previewAnnotations(['a'], { configType: 'DEVELOPMENT' }),
      ['a', PREVIEW_FILE],
    );
    assert.equal(existsSync(PREVIEW_FILE), true);
  });

  it('accepts story ids only', () => {
    assert.equal(STORY_ADDRESS.test('/components-button--variants'), true);
    assert.equal(STORY_ADDRESS.test('/classes/[classId]'), false);
  });

  it('is what the addon name resolves to, with no preset or preview subpath', () => {
    const require = createRequire(import.meta.url);
    assert.equal(
      require.resolve('@euanmsm/comments/storybook'),
      fileURLToPath(new URL('../storybook/preset.mjs', import.meta.url)),
    );
    for (const entry of ['preset', 'preview', 'manager']) {
      assert.throws(() =>
        require.resolve(`@euanmsm/comments/storybook/${entry}`),
      );
    }
  });
});
