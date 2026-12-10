// ============================================================================
// Registry Tests
// ============================================================================
//
// Covers `.comments/.local/servers/`: each server writes only its own file,
// removing only touches a file naming this process, readers leave out
// unreadable files and dead processes, an HTTP server is registered at its
// real port while it listens and removed when it stops, a Ctrl-C included,
// and many servers starting and stopping at once neither lose an entry nor
// leave one behind.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  isRunning,
  liveServers,
  readRegistry,
  registerServer,
  registerWhenListening,
  unregisterServer,
} from '../server/registry.mjs';

/** A process id that is never a running process. */
const DEAD_PID = 2 ** 22 + 12345;

/** How many servers start and stop together in the concurrency test. */
const TOGETHER = 12;

let dir = '';
let serversDir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-registry-'));
  serversDir = join(dir, '.comments/.local/servers');
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('the registry', () => {
  it('reads as empty when missing, and skips broken and stray files', () => {
    assert.deepEqual(readRegistry(dir), {});
    writeEntry('app', '{nope');
    writeEntry('web', '[1]');
    mkdirSync(serversDir, { recursive: true });
    writeFileSync(join(serversDir, '.app.1.ab.tmp'), '{}');
    writeFileSync(join(serversDir, 'Bad Name.json'), '{}');
    assert.deepEqual(readRegistry(dir), {});
  });

  it("writes each server's own file and leaves the others alone", () => {
    const storybook = registerServer({ source: 'storybook', port: 6006 }, dir);
    registerServer({ source: 'mockups', port: 4100 }, dir);
    assert.deepEqual(listEntryFiles(), ['mockups.json', 'storybook.json']);
    assert.deepEqual(readRegistry(dir).storybook, storybook);
    assert.deepEqual(Object.keys(storybook).sort(), ['pid', 'port', 'started']);
  });

  it('refuses a source that is not a plain name', () => {
    assert.throws(() => registerServer({ source: '../x', port: 1 }, dir));
    assert.equal(unregisterServer('../x', dir), false);
  });

  it('removes only an entry naming this process', () => {
    registerServer({ source: 'storybook', port: 6006, pid: 1 }, dir);
    assert.equal(unregisterServer('storybook', dir), false);
    assert.equal(readRegistry(dir).storybook.port, 6006);
    registerServer({ source: 'app', port: 5173 }, dir);
    assert.equal(unregisterServer('app', dir), true);
    assert.equal('app' in readRegistry(dir), false);
    assert.deepEqual(listEntryFiles(), ['storybook.json']);
  });

  it('lists live servers only', () => {
    writeEntry('app', { port: 5173, pid: DEAD_PID, started: 'then' });
    writeEntry('storybook', { port: 6006, pid: process.pid, started: 'now' });
    assert.deepEqual(Object.keys(readRegistry(dir)), ['storybook']);
    assert.deepEqual(liveServers(dir), [
      { source: 'storybook', port: 6006, pid: process.pid, started: 'now' },
    ]);
  });

  it('tells a running process from a gone one', () => {
    assert.equal(isRunning(process.pid), true);
    assert.equal(isRunning(DEAD_PID), false);
    assert.equal(isRunning(undefined), false);
  });

  it('registers a server once it listens, and removes it when it closes', async () => {
    const http = createServer();
    const stop = registerWhenListening(http, 'app', dir);
    assert.deepEqual(readRegistry(dir), {});
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
    assert.equal(readRegistry(dir).app.port, http.address().port);
    await new Promise((resolve) => http.close(resolve));
    assert.deepEqual(readRegistry(dir), {});
    stop();
  });

  it('removes the entry on Ctrl-C, and still stops the process', async () => {
    const registry = new URL('../server/registry.mjs', import.meta.url).href;
    const script = `
      import { createServer } from 'node:http';
      import { registerWhenListening } from ${JSON.stringify(registry)};
      const http = createServer();
      registerWhenListening(http, 'app', ${JSON.stringify(dir)});
      http.listen(0, '127.0.0.1', () => console.log('listening'));
    `;
    const child = spawn(process.execPath, [
      '--input-type=module',
      '-e',
      script,
    ]);
    await new Promise((resolve) => child.stdout.once('data', resolve));
    assert.equal(readRegistry(dir).app.pid, child.pid);
    child.kill('SIGINT');
    const [, signal] = await once(child, 'exit');
    assert.equal(signal, 'SIGINT');
    assert.deepEqual(readRegistry(dir), {});
  });

  it("lets a host's own once handler finish stopping the process", async () => {
    const registry = new URL('../server/registry.mjs', import.meta.url).href;
    const done = join(dir, 'host-finished');
    const script = `
      import { writeFileSync } from 'node:fs';
      import { createServer } from 'node:http';
      import { registerWhenListening } from ${JSON.stringify(registry)};
      process.once('SIGTERM', () => setTimeout(() => {
        writeFileSync(${JSON.stringify(done)}, 'yes');
        process.exit(0);
      }, 100));
      const http = createServer();
      registerWhenListening(http, 'app', ${JSON.stringify(dir)});
      http.listen(0, '127.0.0.1', () => console.log('listening'));
    `;
    const child = spawn(process.execPath, [
      '--input-type=module',
      '-e',
      script,
    ]);
    await new Promise((resolve) => child.stdout.once('data', resolve));
    child.kill('SIGTERM');
    const [code] = await once(child, 'exit');
    assert.equal(code, 0);
    assert.equal(existsSync(done), true);
    assert.deepEqual(readRegistry(dir), {});
  });

  it('still stops the process when two servers registered and the host has no handler', async () => {
    const registry = new URL('../server/registry.mjs', import.meta.url).href;
    const script = `
      import { createServer } from 'node:http';
      import { registerWhenListening } from ${JSON.stringify(registry)};
      const first = createServer();
      const second = createServer();
      registerWhenListening(first, 'app', ${JSON.stringify(dir)});
      registerWhenListening(second, 'web', ${JSON.stringify(dir)});
      first.listen(0, '127.0.0.1', () =>
        second.listen(0, '127.0.0.1', () => console.log('listening')),
      );
    `;
    const child = spawn(process.execPath, [
      '--input-type=module',
      '-e',
      script,
    ]);
    await new Promise((resolve) => child.stdout.once('data', resolve));
    child.kill('SIGINT');
    const [, signal] = await once(child, 'exit');
    assert.equal(signal, 'SIGINT');
    assert.deepEqual(readRegistry(dir), {});
  });

  it('keeps every entry when many servers register at once, and none after they stop at once', async () => {
    const sources = Array.from({ length: TOGETHER }, (_, i) => `server-${i}`);
    const at = Date.now() + 1500;
    const children = sources.map((source) => spawnServer(source, at));
    await Promise.all(
      children.map(
        (child) => new Promise((resolve) => child.stdout.once('data', resolve)),
      ),
    );
    const registry = readRegistry(dir);
    assert.deepEqual(Object.keys(registry).sort(), [...sources].sort());
    for (const [i, source] of sources.entries())
      assert.equal(registry[source].pid, children[i].pid);
    const exits = children.map((child) => once(child, 'exit'));
    for (const child of children) child.kill('SIGINT');
    for (const [, signal] of await Promise.all(exits))
      assert.equal(signal, 'SIGINT');
    assert.deepEqual(listEntryFiles(), []);
    assert.deepEqual(readRegistry(dir), {});
  });
});

/**
 * Writes one source's file in the test's registry as given.
 *
 * @param source - The source's name
 * @param entry - The entry, or raw text to write as is
 */
function writeEntry(source, entry) {
  mkdirSync(serversDir, { recursive: true });
  writeFileSync(
    join(serversDir, `${source}.json`),
    typeof entry === 'string' ? entry : JSON.stringify(entry),
  );
}

/**
 * Lists the files in the test's registry folder, temporary ones included.
 *
 * @returns The file names, sorted, or an empty list when the folder is missing
 */
function listEntryFiles() {
  return existsSync(serversDir) ? readdirSync(serversDir).sort() : [];
}

/**
 * Starts a Node process that registers an HTTP server as `source` at the time
 * given, so many can register at the same moment, and prints once it listens.
 *
 * @param source - The source's name
 * @param at - When to register, in milliseconds since the epoch
 * @returns The child process
 */
function spawnServer(source, at) {
  const registry = new URL('../server/registry.mjs', import.meta.url).href;
  const script = `
    import { createServer } from 'node:http';
    import { registerWhenListening } from ${JSON.stringify(registry)};
    while (Date.now() < ${at});
    const http = createServer();
    registerWhenListening(http, ${JSON.stringify(source)}, ${JSON.stringify(dir)});
    http.listen(0, '127.0.0.1', () => console.log('listening'));
  `;
  return spawn(process.execPath, ['--input-type=module', '-e', script]);
}
