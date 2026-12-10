// ============================================================================
// Overlay Wheel Tests
// ============================================================================
//
// Covers which wheel events a canvas frame sends up to zoom or pan the canvas,
// how a trackpad gesture holds its target, and when a box has room to scroll.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { roomToScroll } from '../overlay/scroll-by.js';
import { goesToCanvas, pansWhenStuck } from '../overlay/wheel.js';
import { latchWheel } from '../overlay/wheel-latch.js';

const PLAIN = { ctrlKey: false, metaKey: false };

describe('goesToCanvas', () => {
  it('leaves a plain wheel to scroll the page', () => {
    assert.equal(
      goesToCanvas({ onCanvas: true, spaceHeld: false }, PLAIN),
      false,
    );
  });

  for (const [key, event] of [
    ['ctrl', { ...PLAIN, ctrlKey: true }],
    ['⌘', { ...PLAIN, metaKey: true }],
  ]) {
    it(`sends a ${key} wheel or pinch to the canvas`, () => {
      assert.equal(
        goesToCanvas({ onCanvas: true, spaceHeld: false }, event),
        true,
      );
    });
  }

  it('sends a wheel with space held to the canvas', () => {
    assert.equal(
      goesToCanvas({ onCanvas: true, spaceHeld: true }, PLAIN),
      true,
    );
  });

  it('keeps every wheel in a full screen frame', () => {
    assert.equal(
      goesToCanvas({ onCanvas: false, spaceHeld: true }, { ctrlKey: true }),
      false,
    );
  });
});

describe('pansWhenStuck', () => {
  it("pans the canvas past the page's end in trackpad mode", () => {
    assert.equal(
      pansWhenStuck({ onCanvas: true, wheelMode: 'trackpad' }),
      true,
    );
  });

  it('never pans in mouse mode or full screen', () => {
    assert.equal(pansWhenStuck({ onCanvas: true, wheelMode: 'mouse' }), false);
    assert.equal(
      pansWhenStuck({ onCanvas: false, wheelMode: 'trackpad' }),
      false,
    );
  });
});

describe('latchWheel', () => {
  it("starts a gesture on the first event's target", () => {
    assert.deepEqual(latchWheel(null, 'page', 1000), {
      target: 'page',
      at: 1000,
    });
  });

  it("holds the gesture's target while events keep coming", () => {
    let latch = latchWheel(null, 'page', 1000);
    latch = latchWheel(latch, 'canvas', 1016);
    latch = latchWheel(latch, 'canvas', 1140);
    assert.deepEqual(latch, { target: 'page', at: 1140 });
  });

  it('starts a new gesture after the wheel is still', () => {
    const latch = latchWheel({ target: 'page', at: 1000 }, 'canvas', 1200);
    assert.equal(latch.target, 'canvas');
  });
});

describe('roomToScroll', () => {
  const BOX = {
    scrollLeft: 0,
    scrollTop: 300,
    clientWidth: 400,
    clientHeight: 500,
    scrollWidth: 400,
    scrollHeight: 800,
  };

  it('finds room down to the bottom and up to the top', () => {
    assert.equal(roomToScroll(BOX, 0, 10).down, false);
    assert.equal(roomToScroll(BOX, 0, -10).down, true);
    assert.equal(roomToScroll({ ...BOX, scrollTop: 0 }, 0, -10).down, false);
    assert.equal(roomToScroll({ ...BOX, scrollTop: 0 }, 0, 10).down, true);
  });

  it('finds no room across a box as wide as its content', () => {
    assert.equal(roomToScroll(BOX, 10, 0).across, false);
    assert.equal(roomToScroll(BOX, -10, 0).across, false);
  });

  it('counts a part pixel left over as the end', () => {
    assert.equal(roomToScroll({ ...BOX, scrollTop: 299.5 }, 0, 10).down, false);
  });
});
