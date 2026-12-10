// ============================================================================
// Readable Class Names Tests
// ============================================================================
//
// Covers naming a component library's classes `name__class`, and other
// modules' classes with a hash of their path from the repo root.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  readableClassName,
  readableClassNames,
} from '../server/class-names.mjs';

const REPO = '/repo';
const SETUP = { componentsDir: 'packages/components', repoDir: REPO };

describe('readableClassName', () => {
  it('names a component library class name__class', () => {
    assert.equal(
      readableClassName(
        'primary',
        '/repo/packages/components/src/button.module.css?used',
        SETUP,
      ),
      'button__primary',
    );
  });

  it("adds a hash of the module's path elsewhere", () => {
    const hash = createHash('sha256')
      .update('packages/gui/src/page.module.css')
      .digest('hex')
      .slice(0, 5);
    assert.equal(
      readableClassName(
        'title',
        '/repo/packages/gui/src/page.module.css',
        SETUP,
      ),
      `page__title__${hash}`,
    );
  });

  it('builds a namer for Vite', () => {
    const name = readableClassNames({
      componentsDir: '/packages/components/',
      repoDir: REPO,
    });
    assert.equal(
      name('kbd', '/repo/packages/components/src/kbd.module.css'),
      'kbd__kbd',
    );
  });
});
