// ============================================================================
// CSS Imports Tests
// ============================================================================
//
// Covers pointing a stylesheet's bare package imports at the server, leaving
// every other import alone, and finding a package's file in a repo.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  resolveRepoModule,
  rewriteBareImports,
} from '../server/css-imports.mjs';

const ANY_PACKAGE = () => true;

describe('rewriteBareImports', () => {
  it("rewrites a scoped package's import in either quote", () => {
    const css = `@import "@fontsource/roboto/400.css";\n@import '@fontsource/roboto/500.css';`;
    assert.equal(
      rewriteBareImports(css, '/_/modules/', ANY_PACKAGE),
      `@import "/_/modules/@fontsource/roboto/400.css";\n@import '/_/modules/@fontsource/roboto/500.css';`,
    );
  });

  it('rewrites any package, and an import written with url()', () => {
    assert.equal(
      rewriteBareImports(
        `@import url("normalize.css/normalize.css");`,
        '/m/',
        ANY_PACKAGE,
      ),
      `@import url("/m/normalize.css/normalize.css");`,
    );
  });

  for (const path of [
    './local.css',
    '../up.css',
    '/root.css',
    'https://fonts.example.com/a.css',
    'data:text/css,a{}',
  ]) {
    it(`leaves ${path} alone`, () => {
      const css = `@import "${path}";`;
      assert.equal(rewriteBareImports(css, '/m/', ANY_PACKAGE), css);
    });
  }

  it('leaves a bare-looking import that names no package, which CSS reads as relative', () => {
    const css = `@import "fonts/local.css";`;
    assert.equal(
      rewriteBareImports(css, '/m/', () => false),
      css,
    );
  });

  it('leaves everything but @import alone', () => {
    const css = `a { background: url("@scope/pkg/x.png"); }`;
    assert.equal(rewriteBareImports(css, '/m/', ANY_PACKAGE), css);
  });
});

describe('resolveRepoModule', () => {
  let repo = '';

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'mockups-modules-'));
    writeFileSync(join(repo, 'package.json'), '{}');
    mkdirSync(join(repo, 'node_modules/@acme/font/files'), { recursive: true });
    writeFileSync(join(repo, 'node_modules/@acme/font/400.css'), '');
    writeFileSync(join(repo, 'node_modules/@acme/font/files/a.woff2'), '');
    writeFileSync(join(repo, 'secret.txt'), '');
  });

  afterEach(() => rmSync(repo, { recursive: true }));

  it("finds a file in the repo's node_modules", () => {
    assert.equal(
      resolveRepoModule(repo, '@acme/font/400.css'),
      join(repo, 'node_modules/@acme/font/400.css'),
    );
    assert.equal(
      resolveRepoModule(repo, '@acme/font/files/a.woff2'),
      join(repo, 'node_modules/@acme/font/files/a.woff2'),
    );
  });

  it('finds nothing for a missing file or a path that climbs out', () => {
    assert.equal(resolveRepoModule(repo, '@acme/font/600.css'), null);
    assert.equal(resolveRepoModule(repo, '@acme/../../secret.txt'), null);
    assert.equal(resolveRepoModule(repo, './secret.txt'), null);
  });
});
