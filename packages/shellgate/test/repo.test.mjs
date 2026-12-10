// ============================================================================
// Repository Root Tests
// ============================================================================

import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { repoRoot } from '../src/repo.mjs';

/** Builds a throwaway repo with a nested folder to search from. */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'shellgate-'));
  mkdirSync(join(root, '.git'));
  mkdirSync(join(root, 'src', 'deep'), { recursive: true });
  return root;
}

describe('repoRoot', () => {
  test('walks up to the directory holding .git', () => {
    const root = fixture();

    assert.equal(repoRoot(join(root, 'src', 'deep')), root);
  });

  test('throws rather than guessing when nothing above is a repo', () => {
    assert.throws(() => repoRoot('/'), /No git repository/);
  });
});
