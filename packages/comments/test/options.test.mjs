// ============================================================================
// Options Tests
// ============================================================================
//
// Covers the saved options API: defaults, saving each choice, ignoring values
// outside an option's choices, and pinning a page to the saved theme.

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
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
    });
  });

  it('saves each choice and reads it back', async () => {
    const changes = {
      theme: 'dark',
      toolbarSide: 'left',
      overlayBarSide: 'top',
    };
    await call('PATCH', changes);
    assert.deepEqual((await call('GET')).body, {
      showResolved: true,
      ...changes,
    });
  });

  it('ignores unknown keys and values outside the choices', async () => {
    const reply = await call('PATCH', {
      theme: 'sepia',
      toolbarSide: 'middle',
      overlayBarSide: 'left',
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
