// ============================================================================
// Options Tests
// ============================================================================
//
// Covers the saved options API: defaults, saving each choice, ignoring values
// outside an option's choices, reading files saved before newer options, and
// pinning a page to the saved theme.

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  answerOptionsApi,
  DEFAULT_OPTIONS,
  pinSavedTheme,
} from '../server/options.mjs';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'options-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('answerOptionsApi', () => {
  it('reads the defaults when nothing is saved', async () => {
    assert.deepEqual((await call('GET')).body, {
      showResolved: true,
      theme: 'system',
      toolbarSide: 'bottom',
      overlayBarSide: 'bottom',
      overlayBarMinimised: false,
      overlayDotCorner: 'bottom-right',
    });
  });

  it('saves each choice and reads it back', async () => {
    const changes = {
      theme: 'dark',
      toolbarSide: 'left',
      overlayBarSide: 'right',
      overlayBarMinimised: true,
      overlayDotCorner: 'top-left',
    };
    await call('PATCH', changes);
    assert.deepEqual((await call('GET')).body, {
      showResolved: true,
      ...changes,
    });
  });

  it('takes every side for the bar, the old top and bottom included', async () => {
    for (const side of ['top', 'bottom', 'left', 'right']) {
      const reply = await call('PATCH', { overlayBarSide: side });
      assert.equal(reply.body.overlayBarSide, side);
    }
  });

  it('reads a file saved before the bar could minimise as the defaults', async () => {
    writeFileSync(
      join(dir, 'options.json'),
      JSON.stringify({ overlayBarSide: 'top', theme: 'dark' }),
    );
    const { body } = await call('GET');
    assert.equal(body.overlayBarSide, 'top');
    assert.equal(body.overlayBarMinimised, false);
    assert.equal(body.overlayDotCorner, 'bottom-right');
  });

  it('ignores unknown keys and values outside the choices', async () => {
    const reply = await call('PATCH', {
      theme: 'sepia',
      toolbarSide: 'middle',
      overlayBarSide: 'middle',
      overlayBarMinimised: 'yes',
      overlayDotCorner: 'centre',
      showResolved: 'no',
      other: 1,
    });
    assert.deepEqual(reply.body, DEFAULT_OPTIONS);
  });
});

describe('pinSavedTheme', () => {
  const PAGE = '<!doctype html>\n<html lang="en"><body></body></html>';

  it('leaves the page alone while the theme follows the system', () => {
    assert.equal(pinSavedTheme(PAGE, join(dir, 'options.json')), PAGE);
  });

  it('sets a saved theme on the html tag', async () => {
    await call('PATCH', { theme: 'dark' });
    assert.ok(
      pinSavedTheme(PAGE, join(dir, 'options.json')).includes(
        '<html data-theme="dark" lang="en">',
      ),
    );
  });
});

/**
 * Sends one request to the options API.
 *
 * @param method - The HTTP method
 * @param body - The JSON body, if any
 * @returns The status and body
 */
function call(method, body) {
  const chunks = body ? [Buffer.from(JSON.stringify(body))] : [];
  const request = Object.assign(Readable.from(chunks), { method });
  return answerOptionsApi(request, join(dir, 'options.json'));
}
