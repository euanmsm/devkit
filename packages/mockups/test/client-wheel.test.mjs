// ============================================================================
// Wheel Tests
// ============================================================================
//
// Covers reading a wheel in mouse mode, where it zooms or scrolls frames, in
// trackpad mode, where it zooms or pans, and adding up moves between frames.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addMove, readWheel } from '../client/wheel.js';

const PLAIN = { deltaMode: 0, deltaX: 0, deltaY: 100 };
const MOUSE = { spaceHeld: false };
const TRACKPAD = { spaceHeld: false, mode: 'trackpad' };
const PAGE = { width: 1200, height: 800 };

describe('readWheel in mouse mode', () => {
  it('scrolls for a plain wheel, mouse or trackpad', () => {
    assert.deepEqual(readWheel(PLAIN, MOUSE), {
      kind: 'scroll',
      dx: 0,
      dy: 100,
    });
    assert.deepEqual(
      readWheel({ deltaMode: 0, deltaX: 3.5, deltaY: -12.25 }, MOUSE),
      { kind: 'scroll', dx: 3.5, dy: -12.25 },
    );
  });

  it('scrolls by pixels for line deltas', () => {
    assert.deepEqual(
      readWheel({ deltaMode: 1, deltaX: 0, deltaY: -3 }, MOUSE),
      {
        kind: 'scroll',
        dx: 0,
        dy: -120,
      },
    );
  });

  it("scrolls a window's size for page deltas", () => {
    assert.deepEqual(
      readWheel(
        { deltaMode: 2, deltaX: 1, deltaY: -1 },
        { ...MOUSE, page: PAGE },
      ),
      { kind: 'scroll', dx: 1200, dy: -800 },
    );
  });

  it('scrolls for a shifted wheel', () => {
    assert.equal(readWheel({ ...PLAIN, shiftKey: true }, MOUSE).kind, 'scroll');
  });

  for (const row of [
    ['a pinch or ctrl wheel', { ...PLAIN, ctrlKey: true }, false],
    ['a ⌘ wheel', { ...PLAIN, metaKey: true }, false],
    ['a wheel with space held', PLAIN, true],
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`zooms for ${args[0]}`, () =>
      ((_label, event, spaceHeld) => {
        const move = readWheel(event, { spaceHeld });
        assert.equal(move.kind, 'zoom');
        assert.ok(move.factor < 1);
      })(...args));
  }

  it('zooms in for a wheel turned the other way', () => {
    assert.ok(
      readWheel({ ...PLAIN, deltaY: -100 }, { spaceHeld: true }).factor > 1,
    );
  });
});

describe('readWheel in trackpad mode', () => {
  it('pans both ways for a two-finger scroll', () => {
    assert.deepEqual(
      readWheel({ deltaMode: 0, deltaX: -6, deltaY: 14.5 }, TRACKPAD),
      { kind: 'pan', dx: -6, dy: 14.5 },
    );
  });

  it('pans by pixels for line and page deltas', () => {
    assert.deepEqual(
      readWheel({ deltaMode: 1, deltaX: 1, deltaY: 2 }, TRACKPAD),
      { kind: 'pan', dx: 40, dy: 80 },
    );
    assert.deepEqual(
      readWheel(
        { deltaMode: 2, deltaX: 0, deltaY: 0.5 },
        { ...TRACKPAD, page: PAGE },
      ),
      { kind: 'pan', dx: 0, dy: 400 },
    );
  });

  it('pans only sideways with shift held', () => {
    assert.deepEqual(
      readWheel(
        { deltaMode: 0, deltaX: 2, deltaY: 30, shiftKey: true },
        TRACKPAD,
      ),
      { kind: 'pan', dx: 30, dy: 0 },
    );
    assert.deepEqual(
      readWheel(
        { deltaMode: 0, deltaX: 25, deltaY: 1, shiftKey: true },
        TRACKPAD,
      ),
      { kind: 'pan', dx: 25, dy: 0 },
    );
  });

  it('zooms a pinch by the size of its delta', () => {
    const pinch = (deltaY) =>
      readWheel({ deltaMode: 0, deltaX: 0, deltaY, ctrlKey: true }, TRACKPAD);
    assertClose(pinch(2).factor, Math.exp(-0.02));
    assertClose(pinch(-2).factor, Math.exp(0.02));
    assert.ok(pinch(10).factor < pinch(2).factor);
  });

  it('zooms one big pinch step no further than the cap', () => {
    const move = readWheel({ ...PLAIN, deltaY: 1000, ctrlKey: true }, TRACKPAD);
    assertClose(move.factor, Math.exp(-0.6));
  });

  for (const row of [
    ['⌘', { ...PLAIN, metaKey: true }, false],
    ['space', PLAIN, true],
  ]) {
    const args = Array.isArray(row) ? row : [row];
    it(`zooms with ${args[0]} held`, () =>
      ((_label, event, spaceHeld) => {
        assert.equal(readWheel(event, { ...TRACKPAD, spaceHeld }).kind, 'zoom');
      })(...args));
  }
});

describe('addMove', () => {
  it('adds up pans', () => {
    const sum = addMove(addMove(null, { kind: 'pan', dx: 3, dy: -2 }), {
      kind: 'pan',
      dx: 4,
      dy: 5,
    });
    assert.deepEqual(sum, { dx: 7, dy: 3, factor: 1, point: null });
  });

  it('multiplies zooms and keeps the latest point', () => {
    const first = addMove(null, {
      kind: 'zoom',
      factor: 2,
      point: { x: 1, y: 1 },
    });
    const sum = addMove(first, {
      kind: 'zoom',
      factor: 1.5,
      point: { x: 9, y: 9 },
    });
    assert.deepEqual(sum, { dx: 0, dy: 0, factor: 3, point: { x: 9, y: 9 } });
  });
});

/**
 * Checks two numbers agree to two decimal places, as `toBeCloseTo` does.
 *
 * @param actual - The number found
 * @param expected - The number wanted
 */
function assertClose(actual, expected) {
  assert.ok(
    Math.abs(actual - expected) < 0.005,
    `${actual} is not close to ${expected}`,
  );
}
