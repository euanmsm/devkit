// ============================================================================
// Server Tests
// ============================================================================
//
// Covers the addresses the server answers against a copy of the fixture board
// in a scratch repo, the repo's stylesheets and the package's own UI files,
// and the live-reload event each change under the boards folder sends.

import assert from 'node:assert/strict';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { loadMockups } from '../server/config.mjs';
import { toBoardsEvent } from '../server/live-reload.mjs';
import { createMockupsServer } from '../server/server.mjs';

const FIXTURE_DIR = join(import.meta.dirname, 'fixtures/boards');
const SHELLS_DIR = join(import.meta.dirname, '../templates/shells');

let repo = '';
let dir = '';
let server = null;
let origin = '';

beforeEach(async () => {
  repo = mkdtempSync(join(tmpdir(), 'mockups-server-'));
  dir = join(repo, '.mockups/boards');
  cpSync(FIXTURE_DIR, dir, { recursive: true });
  cpSync(SHELLS_DIR, join(repo, '.mockups/shells'), { recursive: true });
  writeRepoFiles(repo);
  server = createMockupsServer(loadMockups(repo));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((done) => server.close(done));
  rmSync(repo, { recursive: true });
});

describe('canvas addresses', () => {
  for (const row of ['/', '/explain-it', '/explain-it/marking?x=1&zoom=2']) {
    const args = Array.isArray(row) ? row : [row];
    it(`serves the canvas app at ${args[0]}`, () =>
      (async (address) => {
        const response = await fetch(`${origin}${address}`);
        assert.equal(response.status, 200);
        assert.ok(response.headers.get('content-type').includes('text/html'));
      })(...args));
  }

  it('answers 404 for a deeper address', async () => {
    const response = await fetch(`${origin}/explain-it/marking/more`);
    assert.equal(response.status, 404);
  });
});

describe('frames', () => {
  it('serves a frame in its shell with the styles and overlay', async () => {
    const response = await fetch(
      `${origin}/_/boards/explain-it/step-card?fit=1`,
    );
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.ok(html.includes('<h1 class="step-card">Step card</h1>'));
    assert.ok(html.includes('href="/_/repo/styles/fonts.css"'));
    assert.ok(html.includes('href="/_/repo/styles/tokens.css"'));
    assert.ok(html.indexOf('tokens.css') < html.indexOf('components.css'));
    assert.ok(html.includes('href="/_/components.css"'));
    assert.ok(html.includes('href="/_/boards/explain-it/board.css"'));
    assert.ok(html.includes('src="/_/overlay/overlay.js"'));
  });

  it('answers 404 for a frame the board does not list', async () => {
    const response = await fetch(`${origin}/_/boards/explain-it/nope`);
    assert.equal(response.status, 404);
  });

  it('answers 500 for a frame naming a missing shell', async () => {
    const response = await fetch(`${origin}/_/boards/explain-it/start`);
    assert.equal(response.status, 500);
  });
});

describe('board files', () => {
  it('serves board.css', async () => {
    const response = await fetch(`${origin}/_/boards/explain-it/board.css`);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes('.step-card'));
  });

  it('refuses board.json, comments files and frame HTML', async () => {
    const responses = await Promise.all(
      ['board.json', 'marking.comments.json', 'marking.html'].map((file) =>
        fetch(`${origin}/_/boards/explain-it/${file}`),
      ),
    );
    assert.deepEqual(
      responses.map((response) => response.status),
      [404, 404, 404],
    );
  });
});

describe('boards API', () => {
  it('lists boards', async () => {
    const body = await (await fetch(`${origin}/_/api/boards`)).json();
    assert.partialDeepStrictEqual(body, [{ id: 'explain-it', frames: 3 }]);
    assert.equal(body.length, 1);
  });

  it('reads one board with its open comments', async () => {
    const body = await (
      await fetch(`${origin}/_/api/boards/explain-it`)
    ).json();
    assert.equal(body.title, 'Explain it');
    assert.equal(body.open.frames.marking, 0);
  });

  it('answers 404 for a missing board', async () => {
    const response = await fetch(`${origin}/_/api/boards/nope`);
    assert.equal(response.status, 404);
  });

  it('applies an edit', async () => {
    const response = await patch({ edit: { kind: 'board', title: 'Explain' } });
    assert.equal((await response.json()).title, 'Explain');
  });

  it("edits a frame's notes", async () => {
    const response = await patch({
      edit: { kind: 'frame', id: 'marking', notes: 'One\nTwo' },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).frames[1].notes, 'One\nTwo');
  });

  for (const row of [
    { move: { kind: 'frame', id: 'marking', position: { x: 1, y: 2 } } },
    { layout: 'auto' },
    { edit: { kind: 'board', title: 'Explain' }, layout: 'auto' },
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`refuses the body ${JSON.stringify(args[0])}`, () =>
      (async (body) => {
        const response = await patch(body);
        assert.equal(response.status, 400);
      })(...args));
  }

  it('refuses a change that breaks a rule', async () => {
    const response = await patch({
      edit: { kind: 'frame', id: 'marking', description: 'x'.repeat(161) },
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, 'invalid_change');
  });

  it('refuses a body with no single change', async () => {
    const response = await patch({});
    assert.equal(response.status, 400);
  });

  it('deletes one item', async () => {
    const response = await fetch(
      `${origin}/_/api/boards/explain-it?kind=frame&id=marking`,
      { method: 'DELETE' },
    );
    assert.equal(response.status, 200);
    assert.equal(existsSync(join(dir, 'explain-it/marking.html')), false);
  });

  it('deletes the board', async () => {
    const response = await fetch(`${origin}/_/api/boards/explain-it`, {
      method: 'DELETE',
    });
    assert.equal(response.status, 204);
    assert.equal(existsSync(join(dir, 'explain-it')), false);
  });
});

describe('comments API', () => {
  it("reads a frame's comments by address", async () => {
    const response = await fetch(
      `${origin}/_/api/comments?address=/explain-it/marking`,
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
  });

  it('answers 404 for an address with no frame', async () => {
    const response = await fetch(
      `${origin}/_/api/comments?address=/explain-it/nope`,
    );
    assert.equal(response.status, 404);
  });
});

describe('styles', () => {
  it("serves the repo's stylesheets with bare package imports pointed at the server", async () => {
    const response = await fetch(`${origin}/_/repo/styles/fonts.css`);
    const css = await response.text();
    assert.equal(response.status, 200);
    assert.ok(css.includes(`@import "/_/modules/@acme/font/400.css";`));
    assert.ok(css.includes(`@import url('/_/modules/plain-font/index.css');`));
    assert.ok(css.includes(`@import "./local.css";`));
    assert.ok(css.includes(`@import "fonts/missing.css";`));
  });

  it('serves a file beside a stylesheet, and nothing else in the repo', async () => {
    const beside = await fetch(`${origin}/_/repo/styles/local.css`);
    const outside = await fetch(`${origin}/_/repo/secret.txt`);
    const config = await fetch(`${origin}/_/repo/.mockups/config.json`);
    assert.equal(beside.status, 200);
    assert.equal(outside.status, 404);
    assert.equal(config.status, 404);
  });

  it("serves a package the repo's stylesheets import", async () => {
    const response = await fetch(`${origin}/_/modules/@acme/font/400.css`);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes('Acme'));
    const missing = await fetch(`${origin}/_/modules/@acme/font/../../x`);
    assert.equal(missing.status, 404);
  });

  it('serves an empty components.css when the repo has no CSS modules', async () => {
    const response = await fetch(`${origin}/_/components.css`);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), '');
  });

  it("serves the package's UI with its font imports pointed at the server", async () => {
    const ui = await fetch(`${origin}/_/ui/ui.css`);
    const fonts = await (await fetch(`${origin}/_/ui/fonts.css`)).text();
    assert.equal(ui.status, 200);
    assert.ok(fonts.includes('/_/ui-modules/@fontsource/roboto/400.css'));
    const roboto = await fetch(
      `${origin}/_/ui-modules/@fontsource/roboto/400.css`,
    );
    assert.equal(roboto.status, 200);
    assert.match(await roboto.text(), /url\(\.\/files\//);
  });

  it("serves the overlay and the canvas's own files", async () => {
    const overlay = await fetch(`${origin}/_/overlay/overlay.js`);
    const canvas = await fetch(`${origin}/_/client/main.js`);
    assert.equal(overlay.status, 200);
    assert.equal(canvas.status, 200);
  });

  it("links the package's UI styles on the canvas, not the repo's", async () => {
    const html = await (await fetch(`${origin}/`)).text();
    assert.ok(html.includes('href="/_/ui/ui.css"'));
    assert.ok(html.includes('href="/_/ui/page.css"'));
    assert.ok(!html.includes('/_/repo/'));
  });
});

describe('components.css', () => {
  it("builds the repo's CSS modules, renamed name__class", async () => {
    const components = join(repo, 'components');
    mkdirSync(components);
    writeFileSync(
      join(components, 'button.module.css'),
      '.primary { color: red; }\n',
    );
    writeFileSync(
      join(repo, '.mockups/config.json'),
      JSON.stringify({ cssModules: { dir: 'components' } }),
    );
    const other = createMockupsServer(loadMockups(repo));
    await new Promise((done) => other.listen(0, '127.0.0.1', done));
    try {
      const css = await (
        await fetch(`http://127.0.0.1:${other.address().port}/_/components.css`)
      ).text();
      assert.ok(css.includes('.button__primary'));
    } finally {
      await new Promise((done) => other.close(done));
    }
  });
});

describe('toBoardsEvent', () => {
  for (const row of [
    ['explain-it/board.json', { name: 'board', data: 'explain-it' }],
    [
      'explain-it/marking.html',
      { name: 'reload', data: '/explain-it/marking' },
    ],
    ['explain-it/board.css', { name: 'reload', data: '/explain-it' }],
    ['explain-it/arrow.svg', { name: 'reload', data: '/explain-it' }],
    [
      'explain-it/marking.comments.json',
      { name: 'comments', data: '/explain-it/marking' },
    ],
    [
      'explain-it/board.comments.json',
      { name: 'comments', data: '/explain-it' },
    ],
    ['explain-it/.board.json.1.tmp', null],
    ['explain-it', null],
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`turns ${args[0]} into its event`, () =>
      ((file, event) => {
        assert.deepEqual(toBoardsEvent(file), event);
      })(...args));
  }
});

/**
 * Sends a PATCH to the fixture board.
 *
 * @param body - The change
 * @returns The response
 */
function patch(body) {
  return fetch(`${origin}/_/api/boards/explain-it`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/**
 * Writes the scratch repo's config, stylesheets and an installed font package.
 *
 * @param root - The scratch repo's root
 */
function writeRepoFiles(root) {
  writeFileSync(
    join(root, '.mockups/config.json'),
    JSON.stringify({
      name: 'acme',
      stylesheets: ['styles/fonts.css', 'styles/tokens.css'],
    }),
  );
  mkdirSync(join(root, 'styles'));
  writeFileSync(
    join(root, 'styles/fonts.css'),
    [
      `@import "@acme/font/400.css";`,
      `@import url('plain-font/index.css');`,
      `@import "./local.css";`,
      `@import "fonts/missing.css";`,
    ].join('\n'),
  );
  writeFileSync(join(root, 'styles/tokens.css'), ':root { --ink: #000; }\n');
  writeFileSync(join(root, 'styles/local.css'), 'body { margin: 0; }\n');
  writeFileSync(join(root, 'secret.txt'), 'secret');
  writeFileSync(join(root, 'package.json'), '{}');
  mkdirSync(join(root, 'node_modules/@acme/font'), { recursive: true });
  writeFileSync(
    join(root, 'node_modules/@acme/font/400.css'),
    '@font-face { font-family: Acme; }\n',
  );
  mkdirSync(join(root, 'node_modules/plain-font'));
  writeFileSync(join(root, 'node_modules/plain-font/index.css'), '');
}
