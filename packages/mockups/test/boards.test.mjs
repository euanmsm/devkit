// ============================================================================
// Boards Tests
// ============================================================================
//
// Covers reading, validating and writing boards, finding comment addresses,
// and each change the canvas makes, with what a delete takes along, the
// comments files under the separate comments folder included.

import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { deleteBoard, deleteItem, editItem } from '../server/board-changes.mjs';
import { listBoardProblems } from '../server/board-rules.mjs';
import {
  findAddress,
  listBoards,
  readBoard,
  readBoardWithComments,
  validateBoard,
  writeBoard,
} from '../server/boards.mjs';

const FIXTURE_DIR = join(import.meta.dirname, 'fixtures/boards');
const BOARD = 'explain-it';

let root = '';
let dir = '';
let comments = '';

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'boards-'));
  dir = join(root, 'boards');
  comments = join(root, 'comments');
  cpSync(FIXTURE_DIR, dir, { recursive: true });
});

afterEach(() => {
  rmSync(root, { recursive: true });
});

describe('listBoards', () => {
  it('lists each board with its frame and open-comment counts', () => {
    saveComments('step-card', ['open', 'resolved']);
    saveComments('board', ['open']);
    assert.deepEqual(listBoards(dir, comments), [
      {
        id: BOARD,
        title: 'Explain it',
        description: 'The step that replaces Teach a friend.',
        frames: 3,
        open: 2,
      },
    ]);
  });

  it('skips folders with no board.json', () => {
    mkdirSync(join(dir, 'loose'));
    assert.deepEqual(
      listBoards(dir, comments).map((board) => board.id),
      [BOARD],
    );
  });

  it('counts only comments in the comments folder, not one left in the boards folder', () => {
    writeFileSync(
      join(dir, BOARD, 'marking.comments.json'),
      JSON.stringify([{ id: 'c_old', status: 'open' }]),
    );
    assert.equal(listBoards(dir, comments)[0].open, 0);
  });
});

describe('readBoardWithComments', () => {
  it('adds open counts for the board and each frame', () => {
    saveComments('marking', ['open', 'open']);
    const board = readBoardWithComments(dir, BOARD, comments);
    assert.equal(board.id, BOARD);
    assert.deepEqual(board.open, {
      board: 0,
      frames: { 'step-card': 0, marking: 2, start: 0 },
    });
  });

  it('refuses a missing board', () => {
    assert.throws(
      () => readBoardWithComments(dir, 'nope', comments),
      (error) => error.message.includes('No board nope'),
    );
  });
});

describe('validateBoard', () => {
  it('accepts the fixture board', () => {
    assert.deepEqual(validateBoard(dir, BOARD, readBoard(dir, BOARD)), []);
  });

  it('refuses a board id that is not kebab-case', () => {
    assert.equal(
      validateBoard(dir, 'Explain_It', readBoard(dir, BOARD)).length,
      1,
    );
  });

  it('refuses a frame with no HTML file', () => {
    rmSync(join(dir, BOARD, 'marking.html'));
    assert.deepEqual(validateBoard(dir, BOARD, readBoard(dir, BOARD)), [
      'Frame "marking" has no file marking.html',
    ]);
  });
});

describe('listBoardProblems', () => {
  for (const row of [
    ['a missing list', (board) => delete board.sections],
    ['an arrows list', (board) => (board.arrows = [])],
    ['a notes list', (board) => (board.notes = [])],
    ['an unknown key', (board) => (board.frames[0].colour = 'red')],
    ['a non-kebab id', (board) => (board.frames[0].id = 'Step Card')],
    ['a repeated id', (board) => (board.frames[0].id = 'teacher-room')],
    ['a frame called board', (board) => (board.frames[2].id = 'board')],
    ['an unknown section', (board) => (board.frames[0].section = 'nope')],
    ['a bad width', (board) => (board.frames[0].width = 'wide')],
    ['a zero height', (board) => (board.frames[0].height = 0)],
    ['a fractional height', (board) => (board.frames[0].height = 844.5)],
    ['a height as text', (board) => (board.frames[0].height = '844')],
    ['a height on a fit frame', (board) => (board.frames[1].height = 600)],
    [
      'a frame position',
      (board) => (board.frames[0].position = { x: 1, y: 2 }),
    ],
    [
      'a section position',
      (board) => (board.sections[0].position = { x: 1, y: 2 }),
    ],
    ['frame notes as a list', (board) => (board.frames[0].notes = ['Hi'])],
    [
      'frame notes over the cap',
      (board) => (board.frames[0].notes = 'x'.repeat(1001)),
    ],
    ['an empty title', (board) => (board.title = ' ')],
    [
      'a long board description',
      (board) => (board.description = 'x'.repeat(301)),
    ],
    [
      'a long frame description',
      (board) => (board.frames[0].description = 'x'.repeat(161)),
    ],
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`finds ${args[0]}`, () =>
      ((_label, breakBoard) => {
        const board = readBoard(dir, BOARD);
        breakBoard(board);
        assert.ok(listBoardProblems(board).length > 0);
      })(...args));
  }

  it('accepts descriptions at their caps', () => {
    const board = readBoard(dir, BOARD);
    board.description = 'x'.repeat(300);
    board.sections[0].description = 'x'.repeat(160);
    assert.deepEqual(listBoardProblems(board), []);
  });

  it('accepts frame notes at their cap, line breaks and all', () => {
    const board = readBoard(dir, BOARD);
    board.frames[0].notes = `${'x'.repeat(990)}\n${'y'.repeat(9)}`;
    assert.deepEqual(listBoardProblems(board), []);
  });

  it('accepts a whole-number height on a page frame', () => {
    const board = readBoard(dir, BOARD);
    Object.assign(board.frames[2], { width: 390, height: 844 });
    assert.deepEqual(listBoardProblems(board), []);
  });

  it('refuses a height with a fit width', () => {
    const board = readBoard(dir, BOARD);
    board.frames[1].height = 600;
    assert.deepEqual(listBoardProblems(board), [
      `frame marking height can't be set with width "fit"`,
    ]);
  });
});

describe('writeBoard', () => {
  it('saves a valid board and leaves no temporary file', () => {
    const board = { ...readBoard(dir, BOARD), title: 'Explain' };
    writeBoard(dir, BOARD, board);
    assert.equal(readBoard(dir, BOARD).title, 'Explain');
    assert.deepEqual(
      readdirSync(join(dir, BOARD)).filter((name) => name.endsWith('.tmp')),
      [],
    );
  });

  it('refuses an invalid board and keeps the old one', () => {
    const before = readFileSync(join(dir, BOARD, 'board.json'), 'utf8');
    assert.throws(
      () => writeBoard(dir, BOARD, { ...readBoard(dir, BOARD), title: '' }),
      (error) => error.message.includes('board needs a title'),
    );
    assert.equal(readFileSync(join(dir, BOARD, 'board.json'), 'utf8'), before);
  });
});

describe('findAddress', () => {
  it('finds a frame', () => {
    assert.deepEqual(findAddress(dir, `/${BOARD}/marking`), {
      board: BOARD,
      frame: 'marking',
      file: join(dir, BOARD, 'marking.html'),
    });
  });

  it('finds a board', () => {
    assert.partialDeepStrictEqual(findAddress(dir, `/${BOARD}`), {
      board: BOARD,
      frame: null,
    });
  });

  for (const row of [
    `/${BOARD}/nope`,
    '/nope',
    `/${BOARD}/marking/more`,
    '/../x',
    'marking',
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`finds nothing at ${args[0]}`, () =>
      ((address) => {
        assert.equal(findAddress(dir, address), null);
      })(...args));
  }
});

describe('editItem', () => {
  it('renames a section', () => {
    const board = editItem(dir, BOARD, {
      kind: 'section',
      id: 'teacher-room',
      title: 'Room',
    });
    assert.equal(board.sections[0].title, 'Room');
  });

  it("renames a frame, keeping its id and so its comments' address", () => {
    saveComments('marking', ['open']);
    const board = editItem(dir, BOARD, {
      kind: 'frame',
      id: 'marking',
      title: 'Marked',
    });
    assert.equal(board.frames[1].title, 'Marked');
    assert.equal(
      readBoardWithComments(dir, BOARD, comments).open.frames.marking,
      1,
    );
  });

  it('edits the board and removes an emptied description', () => {
    const board = editItem(dir, BOARD, {
      kind: 'board',
      title: 'Explain',
      description: '',
    });
    assert.equal(board.title, 'Explain');
    assert.ok(!Object.hasOwn(board, 'description'));
  });

  it("edits a frame's notes, keeping line breaks", () => {
    const board = editItem(dir, BOARD, {
      kind: 'frame',
      id: 'marking',
      notes: 'First\nSecond',
    });
    assert.equal(board.frames[1].notes, 'First\nSecond');
  });

  it('removes emptied frame notes', () => {
    const board = editItem(dir, BOARD, {
      kind: 'frame',
      id: 'start',
      notes: '',
    });
    assert.ok(!Object.hasOwn(board.frames[2], 'notes'));
  });

  it('refuses a field the kind does not have', () => {
    assert.throws(
      () =>
        editItem(dir, BOARD, {
          kind: 'section',
          id: 'teacher-room',
          notes: 'X',
        }),
      (error) => error.message.includes('has no notes'),
    );
  });

  it('refuses a note', () => {
    assert.throws(
      () => editItem(dir, BOARD, { kind: 'note', id: 'x', text: 'X' }),
      (error) => error.message.includes('cannot be edited'),
    );
  });

  it('refuses a description over the cap', () => {
    assert.throws(
      () =>
        editItem(dir, BOARD, {
          kind: 'frame',
          id: 'marking',
          description: 'x'.repeat(161),
        }),
      (error) => error.message.includes('over 160'),
    );
  });

  it('refuses a missing item', () => {
    assert.throws(
      () => editItem(dir, BOARD, { kind: 'frame', id: 'nope', title: 'X' }),
      (error) => error.message.includes('No frame nope'),
    );
  });
});

describe('deleteItem', () => {
  it('deletes a frame with its HTML and comments files, keeping the rest', () => {
    saveComments('step-card', ['open']);
    saveComments('marking', ['open']);
    saveComments('board', ['open']);
    const board = deleteItem(
      dir,
      BOARD,
      { kind: 'frame', id: 'step-card' },
      comments,
    );
    assert.deepEqual(
      board.frames.map((frame) => frame.id),
      ['marking', 'start'],
    );
    assert.equal(existsSync(join(dir, BOARD, 'step-card.html')), false);
    assert.deepEqual(readdirSync(join(comments, BOARD)).sort(), [
      'board.comments.json',
      'marking.comments.json',
    ]);
  });

  it('deletes a frame that has no comments file', () => {
    deleteItem(dir, BOARD, { kind: 'frame', id: 'start' }, comments);
    assert.equal(existsSync(join(dir, BOARD, 'start.html')), false);
    assert.equal(existsSync(comments), false);
  });

  it("moves a deleted section's frames out", () => {
    saveComments('step-card', ['open']);
    const board = deleteItem(
      dir,
      BOARD,
      { kind: 'section', id: 'teacher-room' },
      comments,
    );
    assert.deepEqual(
      board.sections.map((section) => section.id),
      ['student-window'],
    );
    assert.deepEqual(board.frames[0], {
      id: 'step-card',
      title: 'Step card',
      route: '/study-rooms/[roomId]',
    });
    assert.ok(!Object.hasOwn(board.frames[1], 'section'));
    assert.equal(existsSync(join(dir, BOARD, 'step-card.html')), true);
    assert.equal(
      existsSync(join(comments, BOARD, 'step-card.comments.json')),
      true,
    );
  });

  for (const row of ['page', 'arrow', 'note']) {
    const args = Array.isArray(row) ? row : [row];
    it(`refuses the unknown kind ${args[0]}`, () =>
      ((kind) => {
        assert.throws(
          () => deleteItem(dir, BOARD, { kind, id: 'x' }, comments),
          (error) => error.message.includes('cannot be deleted'),
        );
      })(...args));
  }
});

describe('deleteBoard', () => {
  it("removes the board's folder and its comments folder, keeping other boards' comments", () => {
    saveComments('marking', ['open']);
    saveComments('board', ['open']);
    mkdirSync(join(comments, 'other'), { recursive: true });
    writeFileSync(join(comments, 'other/board.comments.json'), '[]');
    deleteBoard(dir, BOARD, comments);
    assert.equal(existsSync(join(dir, BOARD)), false);
    assert.equal(existsSync(join(comments, BOARD)), false);
    assert.equal(existsSync(join(comments, 'other/board.comments.json')), true);
  });

  it('removes a board that has no comments', () => {
    deleteBoard(dir, BOARD, comments);
    assert.equal(existsSync(join(dir, BOARD)), false);
  });

  it('refuses a missing board', () => {
    assert.throws(
      () => deleteBoard(dir, 'nope', comments),
      (error) => error.message.includes('No board nope'),
    );
  });
});

/**
 * Saves comments with the given statuses for a frame, or `board` for board notes.
 *
 * @param frameId - The frame's id, or `board`
 * @param statuses - One status per comment
 */
function saveComments(frameId, statuses) {
  const list = statuses.map((status, index) => ({
    id: `c_${index}`,
    status,
  }));
  mkdirSync(join(comments, BOARD), { recursive: true });
  writeFileSync(
    join(comments, BOARD, `${frameId}.comments.json`),
    JSON.stringify(list),
  );
}
