// ============================================================================
// Route Tests
// ============================================================================
//
// Covers reading the board and frame from the path, the canvas view from the
// query, and building canvas and full screen addresses.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  frameAddress,
  readRoute,
  readView,
  viewAddress,
} from '../client/route.js';

describe('route', () => {
  it('reads the index, a board and a frame from the path', () => {
    assert.deepEqual(readRoute('/'), { board: null, frame: null });
    assert.deepEqual(readRoute('/explain-it'), {
      board: 'explain-it',
      frame: null,
    });
    assert.deepEqual(readRoute('/explain-it/step-card'), {
      board: 'explain-it',
      frame: 'step-card',
    });
  });

  it('reads a complete camera, the selected frame and fit from the query', () => {
    assert.deepEqual(readView('?x=10&y=-20.5&zoom=0.25&frame=start&fit=1'), {
      camera: { x: 10, y: -20.5, zoom: 0.25 },
      frame: 'start',
      fit: true,
    });
    assert.equal(readView('?x=10&zoom=1').camera, null);
  });

  it('writes a view that reads back the same', () => {
    const address = viewAddress('explain-it', {
      camera: { x: 10.4, y: 20, zoom: 0.33333 },
      frame: 'start',
    });
    assert.equal(address, '/explain-it?x=10&y=20&zoom=0.333&frame=start');
    assert.equal(readView(address.slice(address.indexOf('?'))).frame, 'start');
    assert.equal(frameAddress('explain-it', 'start'), '/explain-it/start');
  });
});
