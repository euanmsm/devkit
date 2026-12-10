// ============================================================================
// Follow Pages Tests
// ============================================================================
//
// Covers how the app client follows page moves: the path at the start, after
// `pushState` and `replaceState`, on `popstate` and on the app's own events,
// and wrapping `history` only once.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { followPages } from '../app/follow-pages.js';

describe('followPages', () => {
  it('reports the path now and after every kind of move', () => {
    const win = fakeWindow('/start');
    const paths = [];
    followPages({
      win,
      navigationEvents: ['app:navigate'],
      onChange: (path) => paths.push(path),
    });
    win.history.pushState(null, '', '/classes/1');
    win.history.replaceState(null, '', '/classes/2');
    win.location.pathname = '/back';
    win.dispatchEvent(new Event('popstate'));
    win.location.pathname = '/own';
    win.dispatchEvent(new Event('app:navigate'));
    assert.deepEqual(paths, [
      '/start',
      '/classes/1',
      '/classes/2',
      '/back',
      '/own',
    ]);
  });

  it('wraps history once however often it starts, and stops when asked', () => {
    const win = fakeWindow('/');
    const paths = [];
    const stop = followPages({ win, onChange: (path) => paths.push(path) });
    followPages({ win, onChange: () => undefined })();
    win.history.pushState(null, '', '/a');
    stop();
    win.history.pushState(null, '', '/b');
    assert.deepEqual(paths, ['/', '/a']);
  });
});

/**
 * Makes a window with a location, a history that sets the path, and events.
 *
 * @param pathname - The starting path
 * @returns The fake window
 */
function fakeWindow(pathname) {
  const win = new EventTarget();
  win.location = { pathname };
  win.history = {
    pushState: (_state, _title, url) => (win.location.pathname = url),
    replaceState: (_state, _title, url) => (win.location.pathname = url),
  };
  return win;
}
