// ============================================================================
// Boards Render
// ============================================================================
//
// Saves a PNG of a whole board zoomed to fit, or of one frame at full height,
// by starting the mockups server on a free port and loading it in Chromium.

import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBoard } from '../server/boards.mjs';

/**
 * Renders a board or one of its frames to a PNG.
 *
 * @param target - The repo's root, the boards folder, the board's id, the frame's id or undefined, and the PNG's path or undefined
 * @returns The PNG's path
 * @throws When Playwright is not installed, with how to install it
 */
export async function renderBoard({ repoDir, boardsDir, board, frame, out }) {
  const file = resolve(out ?? defaultOutFile(board, frame));
  const page = frame ? framePage(boardsDir, board, frame) : boardPage(board);
  const chromium = await loadChromium();
  const port = await findFreePort();
  const server = await startServer({ repoDir, boardsDir }, port);
  try {
    await screenshot(
      chromium,
      `http://127.0.0.1:${port}${page.path}`,
      page,
      file,
    );
  } finally {
    server.kill();
  }
  return file;
}

// ---- Helpers ----------------------------------------------------------------

const BIN_FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  '../bin/mockups.mjs',
);
const PLAYWRIGHT_MISSING = [
  'boards render needs Playwright, which is not installed. Install it with:',
  '  npm i -D playwright && npx playwright install chromium',
].join('\n');
const BOARD_VIEWPORT = { width: 1920, height: 1200 };
const DEFAULT_FRAME_WIDTH = 1440;
const DEFAULT_FRAME_HEIGHT = 900;
const SERVER_TIMEOUT_MS = 15_000;
const READY_TIMEOUT_MS = 20_000;
const SETTLE_MS = 500;
const UNFLAGGED_SETTLE_MS = 1500;

/**
 * Names the PNG in the OS temp folder after the board and frame.
 *
 * @param board - The board's id
 * @param frame - The frame's id, or undefined
 * @returns The path
 */
function defaultOutFile(board, frame) {
  return join(tmpdir(), `board-${board}${frame ? `-${frame}` : ''}.png`);
}

/**
 * Picks the canvas page zoomed to fit the board, which flags itself ready.
 *
 * @param board - The board's id
 * @returns The path, viewport, whole-page flag and whether to wait for the ready flag
 */
function boardPage(board) {
  return {
    path: `/${board}?fit=1`,
    viewport: BOARD_VIEWPORT,
    fullPage: false,
    flagsReady: true,
  };
}

/**
 * Picks the page that shows one frame at its full height in its own width.
 *
 * @param boardsDir - The boards folder
 * @param board - The board's id
 * @param frame - The frame's id
 * @returns The path, viewport, whole-page flag and whether to wait for the ready flag
 */
function framePage(boardsDir, board, frame) {
  const { width, height } = readBoard(boardsDir, board).frames.find(
    (item) => item.id === frame,
  );
  return {
    path: `/_/boards/${board}/${frame}`,
    viewport: {
      width: typeof width === 'number' ? width : DEFAULT_FRAME_WIDTH,
      height: height ?? DEFAULT_FRAME_HEIGHT,
    },
    fullPage: true,
    flagsReady: false,
  };
}

/**
 * Loads Playwright's Chromium, an optional peer only render needs.
 *
 * @returns Playwright's `chromium`
 * @throws When Playwright is not installed, with how to install it
 */
async function loadChromium() {
  try {
    const { chromium } = await import('playwright');
    return chromium;
  } catch (error) {
    if (error?.code === 'ERR_MODULE_NOT_FOUND') {
      throw new Error(PLAYWRIGHT_MISSING);
    }
    throw error;
  }
}

/**
 * Asks the OS for a port nothing is listening on.
 *
 * @returns The port
 */
function findFreePort() {
  return new Promise((done, failed) => {
    const probe = createServer();
    probe.on('error', failed);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
}

/**
 * Starts the mockups server on a port, serving a boards folder, and waits for it.
 * It stays out of the comments registry, so a dev server already running keeps its entry.
 *
 * @param folders - The repo's root and the boards folder
 * @param port - The port
 * @returns The server's process
 * @throws When the server exits or does not answer in time, with its output
 */
async function startServer({ repoDir, boardsDir }, port) {
  const server = spawn(process.execPath, [BIN_FILE, 'dev'], {
    cwd: repoDir,
    env: {
      ...process.env,
      MOCKUPS_PORT: String(port),
      MOCKUPS_BOARDS_DIR: boardsDir,
      MOCKUPS_UNLISTED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const output = [];
  server.stdout.on('data', (chunk) => output.push(chunk));
  server.stderr.on('data', (chunk) => output.push(chunk));
  try {
    await waitForServer(server, port);
  } catch (error) {
    server.kill();
    throw new Error(`${error.message}\n${Buffer.concat(output).toString()}`);
  }
  return server;
}

/**
 * Polls the server's index until it answers.
 *
 * @param server - The server's process
 * @param port - The port
 * @throws When the server exits or does not answer in time
 */
async function waitForServer(server, port) {
  const deadline = Date.now() + SERVER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error('The mockups server exited.');
    if (await answers(`http://127.0.0.1:${port}/`)) return;
    await delay(100);
  }
  throw new Error('The mockups server did not start in time.');
}

/**
 * Tells whether a URL answers at all.
 *
 * @param url - The URL
 * @returns True when a response came back
 */
async function answers(url) {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads a page in headless Chromium, waits for it to be ready, and saves a PNG.
 *
 * @param chromium - Playwright's `chromium`
 * @param url - The page's URL
 * @param page - The viewport, whole-page flag and whether the page flags itself ready
 * @param file - The PNG's path
 */
async function screenshot(
  chromium,
  url,
  { viewport, fullPage, flagsReady },
  file,
) {
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ viewport });
    await tab.goto(url);
    const flagged = flagsReady && (await waitForReadyFlag(tab));
    await delay(flagged ? SETTLE_MS : UNFLAGGED_SETTLE_MS);
    await tab.screenshot({ path: file, fullPage });
  } finally {
    await browser.close();
  }
}

/**
 * Waits for the page to set `data-ready="true"` on its root.
 *
 * @param tab - The Playwright page
 * @returns True once the flag is set, false when it never is
 */
async function waitForReadyFlag(tab) {
  try {
    await tab.waitForSelector('html[data-ready="true"]', {
      state: 'attached',
      timeout: READY_TIMEOUT_MS,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Waits a number of milliseconds.
 *
 * @param ms - The wait
 * @returns A promise that settles after it
 */
function delay(ms) {
  return new Promise((done) => setTimeout(done, ms));
}
