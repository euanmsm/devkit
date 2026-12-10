// ============================================================================
// Skill Tests
// ============================================================================
//
// Covers writing the Claude Code skill, refreshing a managed copy that is old
// or changed, leaving a copy someone took over alone, and the `mockups skill`
// and `mockups dev` commands that do it.

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { renderSkill, SKILL_PATH, syncSkill } from '../server/skill.mjs';

const BIN = join(import.meta.dirname, '../bin/mockups.mjs');
const VERSION = JSON.parse(
  readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'),
).version;

let repo = '';
let file = '';

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'mockups-skill-'));
  file = join(repo, SKILL_PATH);
  mkdirSync(join(repo, '.mockups'));
  writeFileSync(join(repo, '.mockups/config.json'), '{}');
});

afterEach(() => rmSync(repo, { recursive: true }));

describe('renderSkill', () => {
  it('names the package version on the managed line, after the frontmatter', () => {
    const text = renderSkill('9.9.9');
    const [, frontmatter, body] = text.split(/^---$/m);
    assert.ok(frontmatter.includes('name: mockups'));
    assert.ok(
      body
        .trimStart()
        .startsWith(
          "<!-- Managed by @euanmsm/mockups 9.9.9. Don't edit: mockups dev rewrites it. -->",
        ),
    );
    assert.ok(!text.includes('{{'));
    assert.ok(!text.includes('@euanmsm/skills'));
    assert.ok(!text.includes('.devkit'));
  });
});

describe('syncSkill', () => {
  it('writes a missing skill', () => {
    assert.deepEqual(syncSkill(repo), {
      path: SKILL_PATH,
      version: VERSION,
      outcome: 'wrote',
    });
    assert.equal(readFileSync(file, 'utf8'), renderSkill());
  });

  it('leaves a current skill alone', () => {
    syncSkill(repo);
    assert.equal(syncSkill(repo).outcome, 'current');
  });

  it('rewrites a skill from an older version', () => {
    mkdirSync(join(repo, '.claude/skills/mockups'), { recursive: true });
    writeFileSync(file, renderSkill('0.0.1'));
    assert.equal(syncSkill(repo).outcome, 'updated');
    assert.equal(readFileSync(file, 'utf8'), renderSkill());
  });

  it('rewrites a managed skill someone edited', () => {
    syncSkill(repo);
    writeFileSync(file, `${renderSkill()}\nAn edit.\n`);
    assert.equal(syncSkill(repo).outcome, 'updated');
    assert.equal(readFileSync(file, 'utf8'), renderSkill());
  });

  it('leaves a skill without the managed line alone', () => {
    mkdirSync(join(repo, '.claude/skills/mockups'), { recursive: true });
    writeFileSync(file, '# My own mockups skill\n');
    assert.equal(syncSkill(repo).outcome, 'unmanaged');
    assert.equal(readFileSync(file, 'utf8'), '# My own mockups skill\n');
  });
});

describe('mockups skill', () => {
  it('writes the skill, then says it is current', () => {
    const first = runBin(['skill']);
    assert.equal(first.status, 0);
    assert.equal(
      first.stdout.trim(),
      `Wrote the mockups skill to ${SKILL_PATH}, from @euanmsm/mockups ${VERSION}.`,
    );
    const second = runBin(['skill']);
    assert.ok(second.stdout.includes('is current'));
  });

  it('warns about a skill without the managed line, and leaves it', () => {
    mkdirSync(join(repo, '.claude/skills/mockups'), { recursive: true });
    writeFileSync(file, 'mine\n');
    const result = runBin(['skill']);
    assert.ok(result.stderr.startsWith('Warning: '));
    assert.equal(readFileSync(file, 'utf8'), 'mine\n');
  });

  it('is listed in --help', () => {
    assert.match(runBin(['--help']).stdout, /^ {2}skill$/m);
  });
});

describe('mockups dev', () => {
  it('refreshes an old skill as it starts, and says so', async () => {
    mkdirSync(join(repo, '.claude/skills/mockups'), { recursive: true });
    writeFileSync(file, renderSkill('0.0.1'));
    const output = await startDev();
    assert.ok(
      output.includes(
        `Updated the mockups skill in ${SKILL_PATH} to @euanmsm/mockups ${VERSION}.`,
      ),
    );
    assert.equal(readFileSync(file, 'utf8'), renderSkill());
  });

  it('says nothing about a current skill', async () => {
    syncSkill(repo);
    const output = await startDev();
    assert.ok(!output.includes('the mockups skill'));
  });

  it('warns about a skill without the managed line, and leaves it', async () => {
    mkdirSync(join(repo, '.claude/skills/mockups'), { recursive: true });
    writeFileSync(file, 'mine\n');
    const output = await startDev();
    assert.ok(output.includes('Warning: '));
    assert.equal(readFileSync(file, 'utf8'), 'mine\n');
  });
});

/**
 * Runs the mockups CLI in the scratch repo.
 *
 * @param args - The arguments
 * @returns The finished process's status and output
 */
function runBin(args) {
  return spawnSync(process.execPath, [BIN, ...args], {
    cwd: repo,
    encoding: 'utf8',
  });
}

/**
 * Starts `mockups dev` in the scratch repo on a free port, waits for its address, and stops it.
 *
 * @returns Everything it printed
 */
async function startDev() {
  const port = await findFreePort();
  const child = spawn(process.execPath, [BIN, 'dev'], {
    cwd: repo,
    env: { ...process.env, MOCKUPS_PORT: String(port), MOCKUPS_BOARDS_DIR: '' },
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  try {
    await new Promise((done, failed) => {
      child.stdout.on('data', () => {
        if (output.includes('Mockups at ')) done();
      });
      child.on('exit', () => failed(new Error(output)));
    });
  } finally {
    child.kill();
  }
  return output;
}

/**
 * Asks the OS for a port nothing is listening on.
 *
 * @returns The port
 */
function findFreePort() {
  return new Promise((done) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
}
