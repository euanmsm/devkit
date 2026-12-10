// ============================================================================
// Comments CLI Tests
// ============================================================================
//
// Covers listing open comments in a plain folder and the boards folder, with
// paths from the repo root, resolving one by id, and the help text.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  addComment,
  boardsFolder,
  plainFolder,
  readComments,
} from '../server/comments-store.mjs';

const CLI = new URL('../scripts/comments-cli.mjs', import.meta.url).href;

let dir = '';

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'comments-cli-')));
  mkdirSync(join(dir, '.git'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('runCommentsCli', () => {
  it('says when there are no open comments', () => {
    assert.equal(run([], 'plain').stdout, 'No open comments.\n');
  });

  it('lists a plain folder by address with its file', () => {
    const folder = plainFolder(join(dir, 'comments'));
    const comment = addComment(
      '/components-button--variants',
      {
        selector: 'button',
        text: 'Save',
        note: 'Wider',
        file: 'src/button.stories.tsx',
      },
      folder,
    );
    assert.equal(
      run([], 'plain').stdout,
      [
        `${'/components-button--variants'.padEnd(47)} 1 open`,
        '  src/button.stories.tsx',
        `  ${comment.id}  button  "Save"`,
        `${' '.repeat(2 + comment.id.length + 2)}Wider`,
        '1 open comment in 1 file.',
        '',
      ].join('\n'),
    );
  });

  it('lists the boards folder by board then frame, with paths from the repo root', () => {
    const folder = boardsFolder(join(dir, '.mockups/boards'));
    const frame = addComment(
      '/explain-it/start',
      { selector: 'h1', text: 'Start', note: 'Shorter' },
      folder,
    );
    const note = addComment(
      '/explain-it',
      { at: { x: 1, y: 2 }, note: 'Move' },
      folder,
    );
    assert.equal(
      run([], 'boards').stdout,
      [
        `${'explain-it'.padEnd(47)} 2 open`,
        `    ${note.id}  board note at 1, 2`,
        `${' '.repeat(4 + note.id.length + 2)}Move`,
        '  start  .mockups/boards/explain-it/start.html',
        `    ${frame.id}  h1  "Start"`,
        `${' '.repeat(4 + frame.id.length + 2)}Shorter`,
        '2 open comments in 1 board.',
        '',
      ].join('\n'),
    );
  });

  it('resolves a comment by id', () => {
    const folder = plainFolder(join(dir, 'comments'));
    const comment = addComment(
      '/page',
      { selector: 'h1', text: 'A', note: 'B' },
      folder,
    );
    const result = run(
      ['resolve', comment.id, 'Made', 'it', 'bigger.'],
      'plain',
    );
    assert.equal(result.stdout, `✓ Resolved ${comment.id} on /page\n`);
    assert.equal(
      readComments('/page', folder)[0].resolution,
      'Made it bigger.',
    );
  });

  it('fails on an unknown id', () => {
    const result = run(['resolve', 'c_nope', 'Done'], 'plain');
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'No open comment with id c_nope.\n');
  });

  it('prints the help for its command', () => {
    assert.equal(
      run(['--help'], 'plain').stdout,
      `Usage:
  npm run comments:test                                 List every open comment
  npm run comments:test -- resolve <id> "<resolution>"  Resolve a comment with a note
  npm run comments:test -- --help                       Show this help
`,
    );
  });
});

/**
 * Runs the CLI in the test's repo, as a script calling runCommentsCli would.
 *
 * @param args - The CLI's arguments
 * @param layout - `plain` for `comments/`, `boards` for `.mockups/boards/`
 * @returns The exit status, stdout and stderr
 */
function run(args, layout) {
  const folder =
    layout === 'boards'
      ? `boardsFolder(${JSON.stringify(join(dir, '.mockups/boards'))})`
      : `plainFolder(${JSON.stringify(join(dir, 'comments'))})`;
  const store = new URL('../server/comments-store.mjs', import.meta.url).href;
  const script = `
    import { runCommentsCli } from ${JSON.stringify(CLI)};
    import { boardsFolder, plainFolder } from ${JSON.stringify(store)};
    runCommentsCli({ args: ${JSON.stringify(args)}, folder: ${folder}, command: 'npm run comments:test' });
  `;
  return spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
}
