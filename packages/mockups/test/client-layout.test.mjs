// ============================================================================
// Board Layout Tests
// ============================================================================
//
// Covers the automatic places of frames and sections, fixed and fit sizes,
// the room labels and notes take, and a frame's extent with both.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FRAME_GAP,
  frameExtent,
  layoutBoard,
  SECTION_GAP,
  SECTION_PADDING,
} from '../client/layout.js';

describe('layoutBoard', () => {
  it('puts unsectioned frames in a row above the sections', () => {
    const layout = layoutBoard(
      board({
        sections: [{ id: 's', title: 'S' }],
        frames: [{ id: 'a' }, { id: 'b' }, { id: 'c', section: 's' }],
      }),
      new Map(),
    );
    assert.deepEqual(layout.frames.get('a'), {
      x: 0,
      y: 0,
      width: 1440,
      height: 900,
    });
    assert.equal(layout.frames.get('b').x, 1440 + FRAME_GAP);
    assert.equal(layout.sections.get('s').y, 900 + SECTION_GAP);
    assert.partialDeepStrictEqual(layout.frames.get('c'), {
      x: SECTION_PADDING,
      y: 900 + SECTION_GAP + SECTION_PADDING,
    });
  });

  it('stacks sections, each as tall as its tallest frame', () => {
    const layout = layoutBoard(
      board({
        sections: [
          { id: 'one', title: 'One' },
          { id: 'two', title: 'Two' },
        ],
        frames: [
          { id: 'a', section: 'one' },
          { id: 'b', section: 'one', height: 2000 },
          { id: 'c', section: 'two' },
        ],
      }),
      new Map(),
    );
    const one = layout.sections.get('one');
    assert.deepEqual(one, {
      x: 0,
      y: 0,
      width: SECTION_PADDING * 2 + 1440 * 2 + FRAME_GAP,
      height: SECTION_PADDING * 2 + 2000,
    });
    assert.equal(layout.sections.get('two').y, one.height + SECTION_GAP);
  });

  it('keeps a page frame its set size, and fits a fit frame to its content', () => {
    const layout = layoutBoard(
      board({
        frames: [
          { id: 'page' },
          { id: 'phone', width: 390, height: 844 },
          { id: 'chip', width: 'fit' },
        ],
      }),
      new Map([['chip', { width: 220, height: 48 }]]),
    );
    assert.partialDeepStrictEqual(layout.frames.get('page'), {
      width: 1440,
      height: 900,
    });
    assert.partialDeepStrictEqual(layout.frames.get('phone'), {
      width: 390,
      height: 844,
    });
    assert.partialDeepStrictEqual(layout.frames.get('chip'), {
      width: 220,
      height: 48,
    });
  });

  it('leaves room above each row for its tallest label', () => {
    const layout = layoutBoard(
      board({
        sections: [{ id: 's', title: 'S' }],
        frames: [
          { id: 'a' },
          { id: 'b', section: 's' },
          { id: 'c', section: 's' },
        ],
      }),
      new Map(),
      {
        labels: new Map([
          ['a', 100],
          ['b', 200],
          ['c', 300],
        ]),
      },
    );
    assert.equal(layout.frames.get('a').y, 100);
    assert.equal(layout.sections.get('s').y, 100 + 900 + SECTION_GAP);
    assert.equal(
      layout.frames.get('b').y,
      layout.sections.get('s').y + SECTION_PADDING + 300,
    );
    assert.equal(layout.frames.get('c').y, layout.frames.get('b').y);
    assert.deepEqual(layout.labels.get('b'), {
      x: SECTION_PADDING,
      y: layout.frames.get('b').y - 200,
      width: 1440,
      height: 200,
    });
  });

  it('places notes under their frame and leaves room for the tallest', () => {
    const layout = layoutBoard(
      board({
        sections: [
          { id: 'one', title: 'One' },
          { id: 'two', title: 'Two' },
        ],
        frames: [
          { id: 'a', section: 'one' },
          { id: 'b', section: 'one' },
          { id: 'c', section: 'two' },
        ],
      }),
      new Map(),
      { notes: new Map([['b', 240]]) },
    );
    assert.deepEqual(layout.notes.get('b'), {
      x: SECTION_PADDING + 1440 + FRAME_GAP,
      y: SECTION_PADDING + 900,
      width: 1440,
      height: 240,
    });
    assert.equal(layout.notes.has('a'), false);
    assert.equal(
      layout.sections.get('one').height,
      SECTION_PADDING * 2 + 900 + 240,
    );
  });

  it('moves sections below an unsectioned row down by its notes', () => {
    const layout = layoutBoard(
      board({
        sections: [{ id: 's', title: 'S' }],
        frames: [{ id: 'a' }, { id: 'b', section: 's' }],
      }),
      new Map(),
      { notes: new Map([['a', 60]]) },
    );
    assert.equal(layout.sections.get('s').y, 900 + 60 + SECTION_GAP);
  });

  it('measures bounds round frames, labels and notes', () => {
    const layout = layoutBoard(
      board({ frames: [{ id: 'a' }, { id: 'b' }] }),
      new Map(),
      { labels: new Map([['a', 50]]), notes: new Map([['b', 80]]) },
    );
    assert.deepEqual(layout.bounds, {
      x: 0,
      y: 0,
      width: 1440 * 2 + FRAME_GAP,
      height: 50 + 900 + 80,
    });
  });
});

describe('frameExtent', () => {
  it('covers a frame with its label above and its notes below', () => {
    const layout = layoutBoard(
      board({ frames: [{ id: 'a' }, { id: 'b' }] }),
      new Map(),
      { labels: new Map([['a', 50]]), notes: new Map([['a', 80]]) },
    );
    assert.deepEqual(frameExtent(layout, 'a'), {
      x: 0,
      y: 0,
      width: 1440,
      height: 50 + 900 + 80,
    });
    assert.deepEqual(frameExtent(layout, 'b'), layout.frames.get('b'));
  });

  it('finds nothing for a frame not laid out', () => {
    const layout = layoutBoard(board({}), new Map());
    assert.equal(frameExtent(layout, 'nope'), null);
  });
});

/**
 * Builds a board with empty lists filled in.
 *
 * @param parts - Any of the board's lists
 * @returns The board
 */
function board(parts) {
  return { title: 'Board', sections: [], frames: [], ...parts };
}
