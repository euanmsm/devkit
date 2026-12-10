// ============================================================================
// Overlay Snap Tests
// ============================================================================
//
// Covers the maths behind moving the comment bar: the nearest edge and corner
// to a drop, when a press becomes a drag, the next side and corner in turn,
// where a menu opens beside the bar, and the margins popovers keep from it.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clearInsets,
  CORNERS,
  isDrag,
  knownCorner,
  knownSide,
  menuSpot,
  nearestCorner,
  nearestEdge,
  nextCorner,
  nextSide,
  SIDES,
} from '../overlay/snap.js';

const VIEW = { width: 1000, height: 600 };

describe('nearestEdge', () => {
  for (const [point, side] of [
    [{ x: 500, y: 590 }, 'bottom'],
    [{ x: 500, y: 10 }, 'top'],
    [{ x: 10, y: 300 }, 'left'],
    [{ x: 990, y: 300 }, 'right'],
    [{ x: 100, y: 550 }, 'bottom'],
    [{ x: 40, y: 550 }, 'left'],
    [{ x: 960, y: 20 }, 'top'],
  ]) {
    it(`snaps (${point.x}, ${point.y}) to the ${side}`, () => {
      assert.equal(nearestEdge(point, VIEW), side);
    });
  }

  it('picks the bottom when every edge is as near', () => {
    assert.equal(
      nearestEdge({ x: 50, y: 50 }, { width: 100, height: 100 }),
      'bottom',
    );
  });

  it('measures in pixels, so a wide window snaps its middle to the top or bottom', () => {
    assert.equal(nearestEdge({ x: 500, y: 290 }, VIEW), 'top');
  });
});

describe('nearestCorner', () => {
  for (const [point, corner] of [
    [{ x: 10, y: 10 }, 'top-left'],
    [{ x: 990, y: 10 }, 'top-right'],
    [{ x: 10, y: 590 }, 'bottom-left'],
    [{ x: 990, y: 590 }, 'bottom-right'],
    [{ x: 499, y: 299 }, 'top-left'],
  ]) {
    it(`snaps (${point.x}, ${point.y}) to ${corner}`, () => {
      assert.equal(nearestCorner(point, VIEW), corner);
    });
  }

  it('picks bottom right on the exact centre', () => {
    assert.equal(nearestCorner({ x: 500, y: 300 }, VIEW), 'bottom-right');
  });
});

describe('isDrag', () => {
  it('leaves a press that barely moves as a click', () => {
    assert.equal(isDrag({ x: 0, y: 0 }, { x: 3, y: 3 }), false);
  });

  it('counts a press that moves the threshold as a drag', () => {
    assert.equal(isDrag({ x: 0, y: 0 }, { x: 3, y: 4 }), true);
  });

  it('takes another threshold', () => {
    assert.equal(isDrag({ x: 0, y: 0 }, { x: 8, y: 0 }, 10), false);
  });
});

describe('knownSide and knownCorner', () => {
  it('keeps the old top and bottom sides', () => {
    assert.equal(knownSide('top'), 'top');
    assert.equal(knownSide('bottom'), 'bottom');
  });

  it('reads anything unknown as the defaults', () => {
    assert.equal(knownSide('middle'), 'bottom');
    assert.equal(knownSide(undefined), 'bottom');
    assert.equal(knownCorner('centre'), 'bottom-right');
  });
});

describe('nextSide and nextCorner', () => {
  it('goes round every side clockwise and back', () => {
    const seen = [SIDES[0]];
    for (let i = 1; i < SIDES.length; i++) seen.push(nextSide(seen.at(-1)));
    assert.deepEqual(seen, ['bottom', 'left', 'top', 'right']);
    assert.equal(nextSide('right'), 'bottom');
  });

  it('goes round every corner clockwise and back', () => {
    assert.deepEqual(
      CORNERS.map((corner) => nextCorner(corner)),
      ['bottom-left', 'top-left', 'top-right', 'bottom-right'],
    );
  });

  it('starts from the bottom for an unknown side', () => {
    assert.equal(nextSide('middle'), 'left');
  });
});

describe('menuSpot', () => {
  const MENU = { width: 200, height: 100 };

  it('opens above a button on a bottom bar', () => {
    const anchor = { left: 400, top: 550, right: 430, bottom: 580 };
    assert.deepEqual(menuSpot('bottom', anchor, MENU, VIEW), {
      left: 400,
      top: 442,
    });
  });

  it('opens below a button on a top bar', () => {
    const anchor = { left: 400, top: 20, right: 430, bottom: 50 };
    assert.deepEqual(menuSpot('top', anchor, MENU, VIEW), {
      left: 400,
      top: 58,
    });
  });

  it('opens to the right of a button on a left bar', () => {
    const anchor = { left: 20, top: 300, right: 50, bottom: 330 };
    assert.deepEqual(menuSpot('left', anchor, MENU, VIEW), {
      left: 58,
      top: 300,
    });
  });

  it('opens to the left of a button on a right bar', () => {
    const anchor = { left: 950, top: 300, right: 980, bottom: 330 };
    assert.deepEqual(menuSpot('right', anchor, MENU, VIEW), {
      left: 742,
      top: 300,
    });
  });

  it('keeps the menu inside the window', () => {
    const anchor = { left: 950, top: 560, right: 980, bottom: 590 };
    assert.deepEqual(menuSpot('left', anchor, MENU, VIEW), {
      left: 792,
      top: 492,
    });
    assert.deepEqual(
      menuSpot('top', { ...anchor, top: 0, bottom: 0 }, MENU, VIEW),
      {
        left: 792,
        top: 8,
      },
    );
  });
});

describe('clearInsets', () => {
  const BAR_ROWS = { left: 400, top: 546, right: 600, bottom: 584 };
  const BAR_COLUMN = { left: 16, top: 200, right: 54, bottom: 400 };

  it('keeps the plain margin on every edge when no bar shows', () => {
    assert.deepEqual(clearInsets(null, null, VIEW), {
      top: 8,
      right: 8,
      bottom: 8,
      left: 8,
    });
  });

  it('keeps clear of a bottom bar', () => {
    assert.deepEqual(clearInsets('bottom', BAR_ROWS, VIEW), {
      top: 8,
      right: 8,
      bottom: 62,
      left: 8,
    });
  });

  it('keeps clear of a top bar', () => {
    const bar = { left: 400, top: 16, right: 600, bottom: 54 };
    assert.equal(clearInsets('top', bar, VIEW).top, 62);
  });

  it('keeps clear of a left bar', () => {
    assert.equal(clearInsets('left', BAR_COLUMN, VIEW).left, 62);
  });

  it('keeps clear of a right bar', () => {
    const bar = { left: 946, top: 200, right: 984, bottom: 400 };
    assert.equal(clearInsets('right', bar, VIEW).right, 62);
  });
});
