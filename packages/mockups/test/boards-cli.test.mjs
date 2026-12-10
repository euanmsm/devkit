// ============================================================================
// Boards CLI Tests
// ============================================================================
//
// Runs each boards command against a board in a temporary folder and checks
// the saved `board.json`, the frame and comments files, the output and the
// exit code.

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { runBoardsCli } from '../scripts/boards-cli.mjs';

const SHELLS_DIR = join(import.meta.dirname, 'fixtures/shells');

let root = '';
let context = {};
let output = [];

beforeEach(async () => {
  output = [];
  root = mkdtempSync(join(tmpdir(), 'boards-cli-'));
  context = {
    boardsDir: join(root, 'boards'),
    commentsDir: join(root, 'comments'),
    shellsDir: SHELLS_DIR,
    render: mock.fn(async ({ board }) => `/tmp/${board}.png`),
    log: (text) => output.push(text),
    error: (text) => output.push(text),
  };
  await run('new-board', 'demo', '--title', 'Demo');
  await run('add-section', 'demo', 'teacher', '--title', 'Teacher');
  await run(
    'add-frame',
    'demo',
    'start',
    '--title',
    'Start',
    '--section',
    'teacher',
  );
  output = [];
});

afterEach(() => {
  rmSync(root, { recursive: true });
});

describe('runBoardsCli', () => {
  it('prints the help with no command', async () => {
    assert.equal(await run(), 0);
    assert.ok(output.join('\n').includes('add-frame <board> <frame>'));
  });

  it("prints one command's usage with --help", async () => {
    assert.equal(await run('delete-frame', '--help'), 0);
    assert.deepEqual(output, [
      'Usage: npm run boards -- delete-frame <board> <frame>',
    ]);
  });

  it('refuses an unknown command', async () => {
    assert.equal(await run('frob'), 1);
    assert.ok(output[0].includes('Unknown command "frob"'));
  });

  it("prints a parse failure with the command's usage", async () => {
    assert.equal(await run('add-frame', 'demo'), 1);
    assert.match(output[0], /^Give <id>\.\nUsage: .*add-frame/);
  });

  it('lists boards and shows one', async () => {
    saveComments('start', ['open', 'resolved']);
    await run('list');
    await run('show', 'demo');
    assert.ok(output[0].includes('demo  Demo  (1 frame, 1 open)'));
    assert.ok(
      output[1].includes(
        'Section teacher  Teacher\n  start  Start  1440 × 900',
      ),
    );
  });

  for (const row of ['add-arrow', 'add-note', 'auto-layout']) {
    const args = Array.isArray(row) ? row : [row];
    it(`refuses ${args[0]}`, () =>
      (async (command) => {
        assert.equal(await run(command, 'demo', 'x'), 1);
        assert.ok(output[0].includes(`Unknown command "${command}"`));
      })(...args));
  }

  it('refuses making a board twice', async () => {
    assert.equal(await run('new-board', 'demo', '--title', 'Again'), 1);
    assert.equal(output[0], 'Board demo already exists.');
  });

  it('adds a frame with its shell line, after another in its section', async () => {
    await run(
      'add-frame',
      'demo',
      'end',
      '--title',
      'End',
      '--after',
      'start',
      '--width',
      'fit',
      '--shell',
      'teacher',
    );
    assert.equal(
      readFileSync(frameFile('end'), 'utf8'),
      '<!-- shell: teacher -->\n',
    );
    assert.deepEqual(board().frames[1], {
      id: 'end',
      title: 'End',
      section: 'teacher',
      width: 'fit',
    });
  });

  it('leaves no HTML file when the board refuses a frame', async () => {
    assert.equal(
      await run(
        'add-frame',
        'demo',
        'lost',
        '--title',
        'Lost',
        '--section',
        'nope',
      ),
      1,
    );
    assert.ok(output[0].includes('The board was not saved:'));
    assert.equal(existsSync(frameFile('lost')), false);
  });

  it('refuses an unknown shell', async () => {
    assert.equal(
      await run('add-frame', 'demo', 'x', '--title', 'X', '--shell', 'nope'),
      1,
    );
    assert.ok(output[0].includes('No shell "nope"'));
  });

  it("edits a frame's description, route and width", async () => {
    await run(
      'edit-frame',
      'demo',
      'start',
      '--description',
      'First',
      '--route',
      '/rooms',
      '--width',
      '1200',
    );
    assert.partialDeepStrictEqual(board().frames[0], {
      title: 'Start',
      description: 'First',
      route: '/rooms',
      width: 1200,
    });
  });

  it("sets a frame's height, shows it, and clears it with an empty value", async () => {
    await run(
      'edit-frame',
      'demo',
      'start',
      '--width',
      '390',
      '--height',
      '844',
    );
    assert.partialDeepStrictEqual(board().frames[0], {
      width: 390,
      height: 844,
    });
    await run('show', 'demo');
    assert.ok(output.at(-1).includes('  start  Start  390 × 844'));
    await run('edit-frame', 'demo', 'start', '--height', '');
    assert.ok(!Object.hasOwn(board().frames[0], 'height'));
  });

  it('adds a frame with a height', async () => {
    await run(
      'add-frame',
      'demo',
      'phone',
      '--title',
      'Phone',
      '--height',
      '844',
    );
    assert.deepEqual(board().frames[1], {
      id: 'phone',
      title: 'Phone',
      height: 844,
    });
  });

  for (const row of [
    [['--height', '0'], 'height must be a positive whole number'],
    [['--height', 'tall'], 'height must be a positive whole number'],
    [
      ['--width', 'fit', '--height', '600'],
      `height can't be set with width "fit"`,
    ],
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`refuses the height flags ${JSON.stringify(args[0])}`, () =>
      (async (flags, problem) => {
        assert.equal(await run('edit-frame', 'demo', 'start', ...flags), 1);
        assert.ok(output[0].includes(problem));
      })(...args));
  }

  it('refuses an edit with nothing to change', async () => {
    assert.equal(await run('edit-section', 'demo', 'teacher'), 1);
    assert.ok(
      output[0].includes('Give at least one of --title, --description.'),
    );
  });

  it('moves a section first and a frame out of its section', async () => {
    await run('add-section', 'demo', 'student', '--title', 'Student');
    await run('move-section', 'demo', 'student', '--first');
    await run('move-frame', 'demo', 'start', '--no-section');
    assert.deepEqual(
      board().sections.map((section) => section.id),
      ['student', 'teacher'],
    );
    assert.equal(board().frames[0].section, undefined);
  });

  it('adds a frame with notes, edits them, shows them and clears them', async () => {
    await run('add-frame', 'demo', 'end', '--title', 'End', '--notes', 'Why');
    assert.deepEqual(board().frames[1], {
      id: 'end',
      title: 'End',
      notes: 'Why',
    });
    await run('edit-frame', 'demo', 'end', '--notes', 'Because\nAnd so');
    assert.equal(board().frames[1].notes, 'Because\nAnd so');
    await run('show', 'demo');
    assert.ok(
      output
        .at(-1)
        .includes(
          '  end  End  1440 × 900\n    Notes:\n      Because\n      And so',
        ),
    );
    await run('edit-frame', 'demo', 'end', '--notes', '');
    assert.ok(!Object.hasOwn(board().frames[1], 'notes'));
  });

  it('deletes a frame with its HTML and comments files', async () => {
    saveComments('start', ['open']);
    saveComments('board', ['open']);
    await run('delete-frame', 'demo', 'start');
    assert.deepEqual(board().frames, []);
    assert.equal(existsSync(frameFile('start')), false);
    assert.equal(existsSync(commentsFile('start')), false);
    assert.equal(existsSync(commentsFile('board')), true);
  });

  it("keeps a frame's comments through an edit, a move and a section delete", async () => {
    saveComments('start', ['open']);
    await run('edit-frame', 'demo', 'start', '--title', 'Begin');
    await run('move-frame', 'demo', 'start', '--no-section');
    await run('delete-section', 'demo', 'teacher');
    assert.equal(board().frames[0].title, 'Begin');
    assert.equal(existsSync(commentsFile('start')), true);
  });

  it('deletes a board with its comments', async () => {
    saveComments('start', ['open']);
    saveComments('board', ['open']);
    await run('delete-board', 'demo');
    assert.equal(existsSync(join(context.boardsDir, 'demo')), false);
    assert.equal(existsSync(join(context.commentsDir, 'demo')), false);
  });

  it("renders through the renderer and prints the PNG's path", async () => {
    assert.equal(
      await run('render', 'demo', 'start', '--out', '/tmp/x.png'),
      0,
    );
    assert.deepEqual(context.render.mock.calls[0].arguments, [
      {
        boardsDir: context.boardsDir,
        board: 'demo',
        frame: 'start',
        out: '/tmp/x.png',
      },
    ]);
    assert.deepEqual(output, ['/tmp/demo.png']);
  });

  it('refuses to render a frame the board lacks', async () => {
    assert.equal(await run('render', 'demo', 'nope'), 1);
    assert.equal(context.render.mock.callCount(), 0);
  });

  it("reports a board's broken rules", async () => {
    assert.equal(
      await run('edit-frame', 'demo', 'start', '--notes', 'x'.repeat(1001)),
      1,
    );
    assert.match(output[0], /^The board was not saved:\n {2}- /);
  });
});

/**
 * Runs the CLI with some words in the test's context.
 *
 * @param words - The command-line words
 * @returns The exit code
 */
function run(...words) {
  return runBoardsCli(words, context);
}

/**
 * Reads the demo board's saved `board.json`.
 *
 * @returns The board
 */
function board() {
  return JSON.parse(
    readFileSync(join(context.boardsDir, 'demo/board.json'), 'utf8'),
  );
}

/**
 * Gives a demo frame's HTML file.
 *
 * @param id - The frame's id
 * @returns The path
 */
function frameFile(id) {
  return join(context.boardsDir, 'demo', `${id}.html`);
}

/**
 * Gives a demo frame's comments file, or the board notes' for `board`.
 *
 * @param id - The frame's id, or `board`
 * @returns The path
 */
function commentsFile(id) {
  return join(context.commentsDir, 'demo', `${id}.comments.json`);
}

/**
 * Saves comments with the given statuses for a demo frame, or `board` for board notes.
 *
 * @param id - The frame's id, or `board`
 * @param statuses - One status per comment
 */
function saveComments(id, statuses) {
  const list = statuses.map((status, index) => ({ id: `c_${index}`, status }));
  mkdirSync(join(context.commentsDir, 'demo'), { recursive: true });
  writeFileSync(commentsFile(id), JSON.stringify(list));
}
