// ============================================================================
// Boards Arguments Tests
// ============================================================================
//
// Covers naming positionals, reading flags, and refusing missing, extra or
// unknown words, plus reading a `--width`.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCommandArgs, parseWidth } from '../scripts/boards-args.mjs';

const SPEC = {
  args: ['board', 'id', 'frame?'],
  options: {
    title: { type: 'string', required: true },
    after: { type: 'string' },
    first: { type: 'boolean' },
  },
};

describe('parseCommandArgs', () => {
  it('names positionals and reads flags', () => {
    const values = parseCommandArgs(SPEC, [
      'explain-it',
      'start',
      '--title',
      'Start',
      '--first',
    ]);
    assert.deepEqual(values, {
      board: 'explain-it',
      id: 'start',
      title: 'Start',
      first: true,
    });
  });

  it('reads --flag=value and an optional positional', () => {
    const values = parseCommandArgs(SPEC, ['b', 's', 'f', '--title=Start']);
    assert.partialDeepStrictEqual(values, { frame: 'f', title: 'Start' });
  });

  it('refuses a missing positional by name', () => {
    assert.throws(
      () => parseCommandArgs(SPEC, ['b', '--title', 'x']),
      (error) => error.message.includes('Give <id>.'),
    );
  });

  it('refuses an extra positional', () => {
    assert.throws(
      () => parseCommandArgs(SPEC, ['b', 's', 'f', 'extra', '--title', 'x']),
      (error) => error.message.includes('Unexpected "extra".'),
    );
  });

  it('refuses a missing required flag', () => {
    assert.throws(
      () => parseCommandArgs(SPEC, ['b', 's']),
      (error) => error.message.includes('Give --title.'),
    );
  });

  it('refuses an unknown flag', () => {
    assert.throws(
      () =>
        parseCommandArgs(SPEC, ['b', 's', '--title', 'x', '--colour', 'red']),
      (error) => error.message.includes('--colour'),
    );
  });

  it('takes a spec with no flags or positionals', () => {
    assert.deepEqual(parseCommandArgs({}, []), {});
  });
});

describe('parseWidth', () => {
  it('reads pixels, fit and nothing', () => {
    assert.equal(parseWidth('1200'), 1200);
    assert.equal(parseWidth('fit'), 'fit');
    assert.equal(parseWidth(undefined), undefined);
  });

  it('refuses anything else', () => {
    assert.throws(
      () => parseWidth('wide'),
      (error) => error.message.includes('--width'),
    );
  });
});
