// ============================================================================
// Mockups Server — Tests
// ============================================================================
//
// Runs the server against a throwaway repository: states inside their shells
// with the configured stylesheets, npm imports pointed at the server, the
// built-in empty shell, component CSS, comments saved beside their state, and
// refusals for files outside the allowed folders.

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { loadMockups } from '../src/config.mjs';
import { startServer } from '../src/server.mjs';
import { makeRepo } from './repo.mjs';

let repo;
let server;
let base;

before(async () => {
  repo = makeRepo(
    {
      name: 'demo',
      stylesheets: ['styles/fonts.css', 'styles/tokens.css'],
      cssModules: { dir: 'components', globals: 'styles' },
    },
    {
      'styles/fonts.css':
        '@import "@fontsource/inter/400.css";\n@import "./tokens.css";\n',
      'styles/tokens.css': ':root { --ink: #111; }\n',
      'styles/pressable.css': '.pressable { cursor: pointer; }\n',
      'secret.txt': 'do not serve',
      'components/button/button.module.css':
        '.primary { composes: pressable from global; color: red; }\n',
      'node_modules/@fontsource/inter/400.css':
        '@font-face { src: url(./files/inter.woff2); }\n',
      '.mockups/shells/app.html':
        '<html><head><title>App</title></head><body><nav>Menu</nav><!-- content --></body></html>',
      '.mockups/pages/classes/[classId]/page.json': JSON.stringify({
        states: ['loaded', 'bare', 'missing'],
      }),
      '.mockups/pages/classes/[classId]/loaded.html':
        '<!-- shell: app -->\n<h1>Year 11</h1>',
      '.mockups/pages/classes/[classId]/bare.html': '<p>No shell</p>',
      '.mockups/pages/classes/[classId]/page.css': 'h1 { margin: 0; }',
    },
  );
  server = await startServer(loadMockups(repo.root), { port: 0, quiet: true });
  base = `http://127.0.0.1:${server.port}`;
});

after(async () => {
  await server.stop();
  repo.remove();
});

describe('states', () => {
  test('wraps a state in its shell with every stylesheet in order', async () => {
    const html = await text('/classes/[classId]/loaded');
    const links = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

    assert.match(
      html,
      /<nav>Menu<\/nav><!-- shell: app -->\n<h1>Year 11<\/h1>/,
    );
    assert.match(
      html,
      /<meta name="mockup-state" content="\/classes\/\[classId\]\/loaded" \/>/,
    );
    assert.deepEqual(links, [
      '/_/repo/styles/fonts.css',
      '/_/repo/styles/tokens.css',
      '/_/components.css',
      '/_/overlay/overlay.css',
      '/classes/[classId]/page.css',
    ]);
  });

  test('uses the built-in empty shell when a state names none', async () => {
    const html = await text('/classes/[classId]/bare');

    assert.match(html, /<title>Mockup<\/title>/);
    assert.match(html, /<p>No shell<\/p>/);
  });

  test('answers 404 for a listed state with no file', async () => {
    const response = await fetch(`${base}/classes/[classId]/missing`);

    assert.equal(response.status, 404);
  });

  test('lists the pages and their states that have a file', async () => {
    const list = await (await fetch(`${base}/_/api/mockups`)).json();

    assert.deepEqual(list, [
      {
        path: '/classes/[classId]',
        states: [
          { name: 'loaded', path: '/classes/[classId]/loaded', open: 0 },
          { name: 'bare', path: '/classes/[classId]/bare', open: 0 },
        ],
      },
    ]);
  });
});

describe('stylesheets', () => {
  test('points npm imports at the server and leaves relative ones alone', async () => {
    const css = await text('/_/repo/styles/fonts.css');

    assert.equal(
      css,
      '@import "/_/node_modules/@fontsource/inter/400.css";\n@import "./tokens.css";\n',
    );
  });

  test('serves files from node_modules', async () => {
    const css = await text('/_/node_modules/@fontsource/inter/400.css');

    assert.match(css, /inter\.woff2/);
  });

  test('builds the component CSS with global compositions', async () => {
    const css = await text('/_/components.css');

    assert.match(css, /:is\(\.button__primary\) \{\s*cursor: pointer/);
    assert.match(css, /\.button__primary \{\s*color: red/);
  });

  test('refuses repository files outside the stylesheet folders', async () => {
    const response = await fetch(`${base}/_/repo/secret.txt`);

    assert.equal(response.status, 404);
  });

  test('refuses paths that climb out of a stylesheet folder', async () => {
    const response = await fetch(`${base}/_/repo/styles/%2e%2e/secret.txt`);

    assert.equal(response.status, 404);
  });
});

describe('comments', () => {
  test('saves a comment beside its state and refuses unknown states', async () => {
    const added = await fetch(`${base}/_/api/comments`, {
      method: 'POST',
      body: JSON.stringify({
        state: '/classes/[classId]/loaded',
        selector: 'h1',
        text: 'Year 11',
        note: 'Say which school',
      }),
    });
    const unknown = await fetch(`${base}/_/api/comments?state=/nope/loaded`);

    assert.equal(added.status, 201);
    assert.equal(unknown.status, 404);
    assert.ok(
      existsSync(
        join(
          repo.root,
          '.mockups/pages/classes/[classId]/loaded.comments.json',
        ),
      ),
    );
  });
});

/**
 * Fetches an address and reads its body as text.
 *
 * @param address - The address on the test server
 * @returns The body
 */
async function text(address) {
  const response = await fetch(`${base}${address}`);
  assert.equal(response.status, 200, `${address} answered ${response.status}`);
  return response.text();
}
