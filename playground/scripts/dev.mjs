// Starts the playground's app, Storybook and mockups together, each line of
// their output prefixed with its name. Ctrl-C or SIGTERM stops all three, and
// if one stops on its own, such as on a busy port, the rest stop with it.
//
//   node scripts/dev.mjs                 all three
//   node scripts/dev.mjs app storybook   only those named
//
// Ports: APP_PORT (5180), STORYBOOK_PORT (6016) and MOCKUPS_PORT (6018).

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const PLAYGROUND = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(join(PLAYGROUND, 'package.json'));

const PORTS = {
  app: Number(process.env.APP_PORT) || 5180,
  storybook: Number(process.env.STORYBOOK_PORT) || 6016,
  mockups: Number(process.env.MOCKUPS_PORT) || 6018,
};

const SERVERS = {
  app: {
    bin: binOf('vite', 'vite'),
    args: [],
    env: { APP_PORT: String(PORTS.app) },
    color: 36,
  },
  storybook: {
    bin: binOf('storybook', 'storybook'),
    args: ['dev', '-p', String(PORTS.storybook), '--exact-port', '--ci'],
    env: {},
    color: 35,
  },
  mockups: {
    bin: binOf('@euanmsm/mockups', 'mockups'),
    args: ['dev'],
    env: { MOCKUPS_PORT: String(PORTS.mockups) },
    color: 33,
  },
};

const names = process.argv.slice(2);
for (const name of names) {
  if (!SERVERS[name]) {
    console.error(
      `Unknown server "${name}". Pick from: app, storybook, mockups.`,
    );
    process.exit(1);
  }
}

const children = new Map();
let stopping = false;
const width = Math.max(...Object.keys(SERVERS).map((name) => name.length));

for (const name of names.length ? names : Object.keys(SERVERS)) start(name);

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

const URLS = {
  app: `App        http://localhost:${PORTS.app}/home`,
  storybook: `Storybook  http://localhost:${PORTS.storybook}`,
  mockups: `Mockups    http://mockups.playground.localhost:${PORTS.mockups}`,
};
console.log([...children.keys()].map((name) => URLS[name]).join('\n'));

/**
 * Starts one server, prefixing its output, and stops the rest if it exits.
 *
 * @param name - `app`, `storybook` or `mockups`
 */
function start(name) {
  const { bin, args, env, color } = SERVERS[name];
  const child = spawn(process.execPath, [bin, ...args], {
    cwd: PLAYGROUND,
    env: { ...process.env, FORCE_COLOR: '1', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.set(name, child);
  const prefix = `\u001b[${color}m${name.padEnd(width)}\u001b[0m │ `;
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) =>
      console.log(prefix + line),
    );
  }
  child.on('exit', (code, signal) => {
    children.delete(name);
    if (stopping) {
      if (children.size === 0) process.exit(process.exitCode ?? 0);
      return;
    }
    console.log(
      `${prefix}stopped (${signal ?? `exit ${code}`}), stopping the rest`,
    );
    stopAll(1);
  });
}

/**
 * Stops every server still running, then exits, forcing any that hang.
 *
 * @param code - The exit code
 */
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  if (children.size === 0) process.exit(code);
  for (const child of children.values()) child.kill('SIGTERM');
  setTimeout(() => {
    for (const child of children.values()) child.kill('SIGKILL');
    process.exit(code);
  }, 5000).unref();
}

/**
 * Finds a package's bin file, from its `package.json`.
 *
 * @param pkg - The package's name
 * @param name - The bin's name
 * @returns The bin file's absolute path
 */
function binOf(pkg, name) {
  const file = require.resolve(`${pkg}/package.json`);
  const { bin } = require(file);
  return join(dirname(file), typeof bin === 'string' ? bin : bin[name]);
}
