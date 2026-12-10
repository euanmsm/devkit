// ============================================================================
// Registry Tests
// ============================================================================
//
// Covers `.comments/.local/servers.json`: registering merges with what is
// there and drops dead entries, removing only touches this process's own
// entry, live servers leave out dead processes, and an HTTP server is
// registered at its real port while it listens and removed when it stops,
// a Ctrl-C included.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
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

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'comments-registry-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true });
});

describe('the registry', () => {
  it('reads as empty when missing or broken', () => {
    assert.deepEqual(readRegistry(dir), {});
    mkdirSync(join(dir, '.comments/.local'), { recursive: true });
    writeFileSync(join(dir, '.comments/.local/servers.json'), '{nope');
    assert.deepEqual(readRegistry(dir), {});
  });

  it('merges a new entry with the live ones and drops the dead', () => {
    registerServer({ source: 'storybook', port: 6006 }, dir);
    writeRegistry({
      ...readRegistry(dir),
      app: { port: 5173, pid: DEAD_PID, started: 'then' },
    });
    registerServer({ source: 'mockups', port: 4100 }, dir);
    assert.deepEqual(Object.keys(readRegistry(dir)).sort(), [
      'mockups',
      'storybook',
    ]);
  });

  it('removes only an entry naming this process', () => {
    registerServer({ source: 'storybook', port: 6006, pid: 1 }, dir);
    assert.equal(unregisterServer('storybook', dir), false);
    assert.equal(readRegistry(dir).storybook.port, 6006);
    registerServer({ source: 'app', port: 5173 }, dir);
    assert.equal(unregisterServer('app', dir), true);
    assert.equal('app' in readRegistry(dir), false);
  });

  it('lists live servers only', () => {
    writeRegistry({
      app: { port: 5173, pid: DEAD_PID, started: 'then' },
      storybook: { port: 6006, pid: process.pid, started: 'now' },
    });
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
});

/**
 * Writes the test's registry file as given.
 *
 * @param registry - Each source's entry
 */
function writeRegistry(registry) {
  mkdirSync(join(dir, '.comments/.local'), { recursive: true });
  writeFileSync(
    join(dir, '.comments/.local/servers.json'),
    JSON.stringify(registry),
  );
}
