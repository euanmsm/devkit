// ============================================================================
// Board Order Tests
// ============================================================================
//
// Covers grouping frames under their sections, reading them in order and
// stepping through them a frame or a section at a time.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  framesInOrder,
  groupFrames,
  groupOfFrame,
  stepFrame,
} from '../client/board-order.js';

const BOARD = {
  sections: [
    { id: 'two', title: 'Two' },
    { id: 'one', title: 'One' },
  ],
  frames: [
    { id: 'a', section: 'one' },
    { id: 'b', section: 'two' },
    { id: 'loose' },
    { id: 'c', section: 'one' },
  ],
};

describe('board order', () => {
  it('puts unsectioned frames first, then sections in their listed order', () => {
    assert.deepEqual(
      framesInOrder(BOARD).map((frame) => frame.id),
      ['loose', 'b', 'a', 'c'],
    );
  });

  it('groups frames under their sections, with an untitled group only when needed', () => {
    assert.deepEqual(
      groupFrames(BOARD).map((group) => group.section?.id ?? null),
      [null, 'two', 'one'],
    );
    assert.equal(groupFrames({ ...BOARD, frames: [] }).length, 2);
  });

  it('finds the group a frame sits in', () => {
    assert.equal(groupOfFrame(BOARD, 'c').section.id, 'one');
    assert.equal(groupOfFrame(BOARD, 'loose').section, null);
    assert.equal(groupOfFrame(BOARD, 'missing'), undefined);
  });
});

const ROWS = {
  sections: [
    { id: 'one', title: 'One' },
    { id: 'empty', title: 'Empty' },
    { id: 'two', title: 'Two' },
  ],
  frames: [
    { id: 'a', section: 'one' },
    { id: 'b', section: 'one' },
    { id: 'c', section: 'one' },
    { id: 'd', section: 'two' },
    { id: 'e', section: 'two' },
  ],
};

describe('stepping through frames', () => {
  it('steps to the next and previous frame across sections', () => {
    assert.equal(stepFrame(ROWS, 'b', 'next'), 'c');
    assert.equal(stepFrame(ROWS, 'c', 'next'), 'd');
    assert.equal(stepFrame(ROWS, 'd', 'previous'), 'c');
  });

  it('stops at the first and last frame', () => {
    assert.equal(stepFrame(ROWS, 'a', 'previous'), null);
    assert.equal(stepFrame(ROWS, 'e', 'next'), null);
  });

  it('jumps to the first frame of the next section, skipping empty ones', () => {
    assert.equal(stepFrame(ROWS, 'b', 'next-section'), 'd');
    assert.equal(stepFrame(ROWS, 'e', 'next-section'), null);
  });

  it("goes back to its own section's first frame before the previous section's", () => {
    assert.equal(stepFrame(ROWS, 'e', 'previous-section'), 'd');
    assert.equal(stepFrame(ROWS, 'd', 'previous-section'), 'a');
    assert.equal(stepFrame(ROWS, 'a', 'previous-section'), null);
  });

  it('starts at the first frame when nothing is selected', () => {
    assert.equal(stepFrame(ROWS, null, 'next'), 'a');
    assert.equal(stepFrame(ROWS, null, 'previous-section'), 'a');
    assert.equal(stepFrame({ sections: [], frames: [] }, null, 'next'), null);
  });
});
