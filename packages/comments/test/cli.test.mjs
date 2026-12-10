// ============================================================================
// Comments CLI Tests
// ============================================================================
//
// Covers the `comments` bin: listing open comments grouped by source, then by
// address or by board and frame, listing one source, resolving one by id in
// any source, refusing an id two sources share without `--source`, `init`,
// a sub-folder's own `.comments/`, `--root`, and the help text.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { commentsFolder } from '../server/comments-root.mjs';
import { addComment, readComments } from '../server/comments-store.mjs';

const BIN = new URL('../bin/comments.mjs', import.meta.url).pathname;

let dir = '';

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'comments-cli-')));
  mkdirSync(join(dir, '.git'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('comments', () => {
  it('says when there are no open comments', () => {
    assert.equal(run([]).stdout, 'No open comments.\n');
  });

  it('lists each source, by address with its file', () => {
    const story = addComment(
      '/components-button--variants',
      {
        selector: 'button',
        text: 'Save',
        note: 'Wider',
        file: 'src/button.stories.tsx',
      },
      commentsFolder('storybook', dir),
    );
    const page = addComment(
      '/classes/[classId]',
      { selector: 'h1', text: 'Class', note: 'Bold', file: 'src/class.tsx' },
      commentsFolder('app', dir),
    );
    assert.equal(
      run([]).stdout,
      [
        `── app ${'─'.repeat(41)}`,
        `${'/classes/[classId]'.padEnd(47)} 1 open`,
        '  src/class.tsx',
        `  ${page.id}  h1  "Class"`,
        `${' '.repeat(2 + page.id.length + 2)}Bold`,
        `── storybook ${'─'.repeat(35)}`,
        `${'/components-button--variants'.padEnd(47)} 1 open`,
        '  src/button.stories.tsx',
        `  ${story.id}  button  "Save"`,
        `${' '.repeat(2 + story.id.length + 2)}Wider`,
        '2 open comments in 2 files.',
        '',
      ].join('\n'),
    );
  });

  it('lists mockups by board then frame, with the file saved on the comment', () => {
    const folder = commentsFolder('mockups', dir);
    const frame = addComment(
      '/explain-it/start',
      {
        selector: 'h1',
        text: 'Start',
        note: 'Shorter',
        file: '.mockups/boards/explain-it/start.html',
      },
      folder,
    );
    const note = addComment(
      '/explain-it',
      { at: { x: 1, y: 2 }, note: 'Move' },
      folder,
    );
    assert.equal(
      run([]).stdout,
      [
        `── mockups ${'─'.repeat(37)}`,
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

  it('lists one source with list <source>', () => {
    addComment(
      '/page',
      { selector: 'h1', text: 'A', note: 'B' },
      commentsFolder('app', dir),
    );
    addComment(
      '/story',
      { selector: 'h1', text: 'A', note: 'B' },
      commentsFolder('storybook', dir),
    );
    const output = run(['list', 'storybook']).stdout;
    assert.match(output, /── storybook/);
    assert.doesNotMatch(output, /── app/);
    assert.match(output, /1 open comment in 1 file\.\n$/);
  });

  it('resolves a comment by id in whichever source holds it', () => {
    const folder = commentsFolder('storybook', dir);
    const comment = addComment(
      '/page',
      { selector: 'h1', text: 'A', note: 'B' },
      folder,
    );
    const result = run(['resolve', comment.id, 'Made', 'it', 'bigger.']);
    assert.equal(
      result.stdout,
      `✓ Resolved ${comment.id} on /page in storybook\n`,
    );
    assert.equal(
      readComments('/page', folder)[0].resolution,
      'Made it bigger.',
    );
  });

  it('asks for --source when two sources share an id, and resolves with it', () => {
    const fields = { selector: 'h1', text: 'A', note: 'B' };
    const comment = addComment('/page', fields, commentsFolder('app', dir));
    const twin = JSON.parse(
      readFileSync(join(dir, '.comments/app/page.comments.json'), 'utf8'),
    );
    mkdirSync(join(dir, '.comments/storybook'), { recursive: true });
    writeFileSync(
      join(dir, '.comments/storybook/page.comments.json'),
      JSON.stringify(twin),
    );
    const refused = run(['resolve', comment.id, 'Done']);
    assert.equal(refused.status, 1);
    assert.equal(
      refused.stderr,
      `Comment id ${comment.id} is in more than one source: app, storybook. Give --source <name>.\n`,
    );
    const resolved = run(['resolve', comment.id, 'Done', '--source', 'app']);
    assert.equal(resolved.status, 0);
    assert.equal(
      readComments('/page', commentsFolder('app', dir))[0].status,
      'resolved',
    );
    assert.equal(
      readComments('/page', commentsFolder('storybook', dir))[0].status,
      'open',
    );
  });

  it('fails on an unknown id', () => {
    const result = run(['resolve', 'c_nope', 'Done']);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'No open comment with id c_nope.\n');
  });

  it('sets the repo up with init, and keeps what exists on a second run', () => {
    writeFileSync(join(dir, 'package.json'), '{ "name": "x" }\n');
    const first = run(['init']);
    assert.match(first.stdout, /^wrote {4}\.comments\/config\.json$/m);
    assert.match(first.stdout, /^updated {2}package\.json$/m);
    assert.match(first.stdout, /Next:/);
    assert.equal(existsSync(join(dir, '.comments/.local')), true);
    const second = run(['init']);
    assert.doesNotMatch(second.stdout, /^(wrote|updated)/m);
  });

  it('sets a sub-folder with its own package.json up there, and lists it from inside', () => {
    const sub = join(dir, 'playground');
    mkdirSync(join(sub, 'src'), { recursive: true });
    writeFileSync(join(sub, 'package.json'), '{ "name": "play" }\n');
    const init = run(['init'], join(sub, 'src'));
    assert.match(init.stdout, /^wrote {4}\.comments\/config\.json$/m);
    assert.equal(existsSync(join(sub, '.comments/config.json')), true);
    assert.equal(existsSync(join(dir, '.comments')), false);
    const comment = addComment(
      '/home',
      { selector: 'h1', text: 'Home', note: 'Bigger', file: 'src/home.jsx' },
      commentsFolder('app', sub),
    );
    assert.match(run(['list'], join(sub, 'src')).stdout, /Bigger/);
    assert.equal(run(['list']).stdout, 'No open comments.\n');
    assert.match(run(['list', '--root', 'playground']).stdout, /Bigger/);
    const resolved = run([
      'resolve',
      comment.id,
      'Done',
      '--root',
      'playground',
    ]);
    assert.equal(resolved.status, 0);
    assert.equal(
      readComments('/home', commentsFolder('app', sub))[0].status,
      'resolved',
    );
  });

  it('refuses --root naming no folder', () => {
    const result = run(['list', '--root', 'nowhere']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--root nowhere: no folder at/);
  });

  it('fails with a short message when package.json is not valid JSON', () => {
    writeFileSync(join(dir, 'package.json'), '{ "name": ');
    const result = run(['init']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /package\.json is not valid JSON/);
    assert.doesNotMatch(result.stderr, /\bat \S+:\d+:\d+/);
  });

  it('prints the help', () => {
    const help = run(['--help']).stdout;
    assert.match(help, /^Usage:\n {2}comments \[list\] \[source\]/);
    assert.match(help, /comments resolve <id> "<what changed>"/);
    assert.match(help, /comments init/);
    assert.match(help, /comments channel/);
  });

  it('refuses an unknown command', () => {
    const result = run(['frobnicate']);
    assert.equal(result.status, 1);
    assert.equal(
      result.stderr,
      'Unknown command "frobnicate". Run with --help for usage.\n',
    );
  });
});

/**
 * Runs the `comments` bin in the test's repo, without colour.
 *
 * @param args - The bin's arguments
 * @param cwd - The folder to run it in, when not the repo's root
 * @returns The exit status, stdout and stderr
 */
function run(args, cwd = dir) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1' },
  });
}
