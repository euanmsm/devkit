// ============================================================================
// Switch Overlay Tests
// ============================================================================
//
// Covers switching the overlay as the page or story changes: a place shows
// once the overlay has started, a null place hides it, and a switch still
// waiting for the start gives way to any later one, as when a page redirects
// while the overlay loads.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { overlaySwitcher } from '../app/switch-overlay.js';

describe('overlaySwitcher', () => {
  it('shows a place once the overlay starts, and hides for none', async () => {
    const { calls, switchTo } = fakeOverlay(Promise.resolve());
    await switchTo({ address: '/classes/[classId]', fields: { file: 'a' } });
    await switchTo(null);
    assert.deepEqual(calls, [
      'start',
      'show /classes/[classId] {"file":"a"}',
      'hide',
    ]);
  });

  it('stays hidden when a page with no place follows one still starting', async () => {
    const started = deferred();
    const { calls, switchTo } = fakeOverlay(started.promise);
    const first = switchTo({ address: '/dashboard', fields: {} });
    await switchTo(null);
    started.resolve();
    await first;
    assert.deepEqual(calls, ['start', 'hide']);
  });

  it('shows only the latest place when moves pile up while it starts', async () => {
    const started = deferred();
    const { calls, switchTo } = fakeOverlay(started.promise);
    const moves = [
      switchTo({ address: '/a', fields: {} }),
      switchTo({ address: '/b', fields: {} }),
    ];
    started.resolve();
    await Promise.all(moves);
    assert.deepEqual(calls, ['start', 'start', 'show /b {}']);
  });
});

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds a switcher over a fake overlay that records each call.
 *
 * @param starting - What `start()` waits for
 * @returns The recorded calls and the switcher
 */
function fakeOverlay(starting) {
  const calls = [];
  const switchTo = overlaySwitcher({
    start: async () => {
      calls.push('start');
      await starting;
    },
    show: async (address, fields) =>
      calls.push(`show ${address} ${JSON.stringify(fields)}`),
    hide: () => calls.push('hide'),
  });
  return { calls, switchTo };
}

/**
 * Makes a promise with its resolve function.
 *
 * @returns The promise and `resolve`
 */
function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
