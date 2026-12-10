// ============================================================================
// Frame Size Tests
// ============================================================================
//
// Covers a page frame's fixed window, set or by default, and a fit frame
// taking its start size until its content reports one.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FIT_START, frameSize, isFitFrame } from '../client/frame-size.js';

describe('frameSize', () => {
  it('gives a page frame the desktop window by default', () => {
    assert.deepEqual(frameSize({ id: 'a' }), { width: 1440, height: 900 });
  });

  it('gives a page frame its set width and height, whatever was measured', () => {
    assert.deepEqual(
      frameSize({ id: 'a', width: 390, height: 844 }, { width: 1, height: 1 }),
      { width: 390, height: 844 },
    );
  });

  it("gives a fit frame its start size, then its content's size", () => {
    const frame = { id: 'a', width: 'fit' };
    assert.deepEqual(frameSize(frame), FIT_START);
    assert.deepEqual(frameSize(frame, { width: 220, height: 48 }), {
      width: 220,
      height: 48,
    });
  });
});

describe('isFitFrame', () => {
  for (const row of [
    [{ width: 'fit' }, true],
    [{ width: 1440 }, false],
    [{}, false],
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`tells ${JSON.stringify(args[0])} apart`, () =>
      ((frame, fit) => {
        assert.equal(isFitFrame(frame), fit);
      })(...args));
  }
});
