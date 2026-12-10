// ============================================================================
// Camera Tests
// ============================================================================
//
// Covers zooming about a fixed point, panning, fitting a rect, and the limits.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  fitRect,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  toCanvas,
  zoomAbout,
} from '../client/camera.js';

const VIEWPORT = { width: 1000, height: 800 };

describe('camera', () => {
  it('keeps the point zoomed about over the same canvas point', () => {
    const camera = { x: 100, y: 50, zoom: 0.5 };
    const point = { x: 200, y: 700 };
    const before = toCanvas(camera, VIEWPORT, point);
    const after = toCanvas(
      zoomAbout(camera, VIEWPORT, { factor: 1.7, point }),
      VIEWPORT,
      point,
    );
    assertClose(after.x, before.x);
    assertClose(after.y, before.y);
  });

  it('clamps the zoom to its limits', () => {
    const point = { x: 0, y: 0 };
    const camera = { x: 0, y: 0, zoom: 1 };
    assert.equal(
      zoomAbout(camera, VIEWPORT, { factor: 1000, point }).zoom,
      MAX_ZOOM,
    );
    assert.equal(
      zoomAbout(camera, VIEWPORT, { factor: 0.00001, point }).zoom,
      MIN_ZOOM,
    );
  });

  it('pans by window pixels at the current zoom', () => {
    assert.deepEqual(panBy({ x: 0, y: 0, zoom: 2 }, 100, -40), {
      x: -50,
      y: 20,
      zoom: 2,
    });
  });

  it('fits a rect inside the window with its margin, never past the zoom cap', () => {
    const camera = fitRect(
      { x: 0, y: 0, width: 4000, height: 1000 },
      VIEWPORT,
      { margin: 0 },
    );
    assert.deepEqual(camera, { x: 2000, y: 500, zoom: 0.25 });
    assert.equal(
      fitRect({ x: 0, y: 0, width: 10, height: 10 }, VIEWPORT).zoom,
      1,
    );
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
