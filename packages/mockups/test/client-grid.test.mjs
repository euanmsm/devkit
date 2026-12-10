// ============================================================================
// Grid Tests
// ============================================================================
//
// Covers the dot grid's spacing, offset and ink for a camera.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gridFor } from '../client/grid.js';

const VIEWPORT = { width: 1000, height: 800 };

describe('grid', () => {
  it('spaces dots 24 canvas pixels apart at full zoom', () => {
    assert.equal(gridFor({ x: 0, y: 0, zoom: 1 }, VIEWPORT).size, 24);
  });
  it('scales the spacing with zoom', () => {
    assert.equal(gridFor({ x: 0, y: 0, zoom: 2 }, VIEWPORT).size, 48);
    assert.equal(gridFor({ x: 0, y: 0, zoom: 0.75 }, VIEWPORT).size, 18);
  });
  it('doubles the canvas step when dots crowd under 12 screen pixels', () => {
    assertClose(gridFor({ x: 0, y: 0, zoom: 0.4 }, VIEWPORT).size, 19.2);
    assertClose(gridFor({ x: 0, y: 0, zoom: 0.1 }, VIEWPORT).size, 19.2);
    assert.equal(gridFor({ x: 0, y: 0, zoom: 0.5 }, VIEWPORT).size, 12);
  });
  it("offsets the grid by the world's translate within one tile", () => {
    const grid = gridFor({ x: 10, y: -5, zoom: 1 }, VIEWPORT);
    assert.equal(grid.x, (500 - 10) % 24);
    assert.equal(grid.y, (400 + 5) % 24);
  });
  it('keeps the offset positive when the translate is negative', () => {
    const grid = gridFor({ x: 1000, y: 0, zoom: 1 }, VIEWPORT);
    assert.equal(grid.x, 4);
  });
  it('moves the dots with the board when the camera pans', () => {
    const before = gridFor({ x: 0, y: 0, zoom: 1 }, VIEWPORT);
    const after = gridFor({ x: -2, y: 0, zoom: 1 }, VIEWPORT);
    assert.equal(after.x - before.x, 2);
  });
  it('fades dots as the spacing nears its smallest', () => {
    assert.equal(gridFor({ x: 0, y: 0, zoom: 1 }, VIEWPORT).ink, 14);
    assert.equal(gridFor({ x: 0, y: 0, zoom: 0.5 }, VIEWPORT).ink, 7);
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
