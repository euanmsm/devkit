// ============================================================================
// Mockups Server
// ============================================================================
//
// Serves the canvas app, each frame inside its shell, the repo's styles and
// component CSS, the boards, comments, options and sessions APIs, live-reload
// events, and the held-open streams Claude sessions listen on. Comments save
// under `.comments/mockups/`, and the running server registers itself in
// `.comments/.local/servers.json` so the comments channel finds it.

import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  answerCommentsApi,
  answerOptionsApi,
  answerSessionsApi,
  listenForComments,
  openEventStream,
  overlayDir,
  pinSavedTheme,
  registerWhenListening,
  resolveUiImport,
  sendEvent,
  uiDir,
} from '@euanmsm/comments/server';
import { isId } from './board-rules.mjs';
import { answerBoardsApi } from './boards-api.mjs';
import { findAddress } from './boards.mjs';
import { buildComponentsCss } from './component-css.mjs';
import { COMMENTS_SOURCE, readPort } from './config.mjs';
import { resolveRepoModule, rewriteBareImports } from './css-imports.mjs';
import { renderFrame } from './frame-page.mjs';
import { startLiveReload } from './live-reload.mjs';

/**
 * Makes the server for one repo's mockups, without listening or watching.
 *
 * @param mockups - The repo's mockups settings, as `loadMockups` reads them
 * @returns The HTTP server
 */
export function createMockupsServer(mockups) {
  return createServer((request, response) =>
    handleRequest({ mockups, boardsDir: mockups.boardsDir, request, response }),
  );
}

/**
 * Starts the server and the file watchers, and registers the server for the
 * comments channel unless `register` is false. Closing the server stops the
 * watchers and removes the entry.
 *
 * @param mockups - The repo's mockups settings, as `loadMockups` reads them
 * @param options - The `port`, `MOCKUPS_PORT` or 6008 when not given, and `register`, false for a server only a render uses
 * @returns The HTTP server, listening soon
 */
export function startMockupsServer(
  mockups,
  { port = readPort(), register = true } = {},
) {
  for (const dir of [
    mockups.boardsDir,
    mockups.commentsDir,
    dirname(mockups.optionsFile),
  ]) {
    mkdirSync(dir, { recursive: true });
  }
  const stopLiveReload = startLiveReload({
    boardsDir: mockups.boardsDir,
    commentsDir: mockups.commentsDir,
    shellsDir: mockups.shellsDir,
    componentsDir: mockups.cssModules?.dir,
  });
  const server = createMockupsServer(mockups);
  server.once('close', stopLiveReload);
  if (register) {
    registerWhenListening(server, COMMENTS_SOURCE, mockups.commentsRepoDir);
  }
  return server.listen(port, HOST, () => {
    const { port: actual } = server.address();
    console.log(
      `Mockups at http://mockups.${mockups.name}.localhost:${actual}`,
    );
  });
}

// ---- Helpers ----------------------------------------------------------------

const HOST = '127.0.0.1';

/** The line Claude gets with a board note: the file it names is the board's `board.json`. */
const BOARD_HINT =
  "The file is the board's board.json: change the board with `npm run boards`, never by hand.";
const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT_DIR = join(PACKAGE_DIR, 'client');

/**
 * Answers one request, sending any thrown error back as a 500.
 *
 * @param context - The settings, the boards folder, the request and the response
 */
async function handleRequest(context) {
  try {
    await routeRequest(context);
  } catch (error) {
    console.error(error);
    if (!context.response.headersSent) {
      sendText(context.response, 500, String(error?.stack ?? error));
    }
  }
}

/**
 * Sends a request to the API, the session stream, the GET routes, or a refusal.
 *
 * @param context - The boards folder, the request and the response
 */
async function routeRequest({ mockups, boardsDir, request, response }) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const address = decodeAddress(url.pathname);
  if (address === null) {
    sendText(response, 400, 'Bad address');
  } else if (address.startsWith('/_/api/')) {
    await handleApi({ mockups, boardsDir, request, response, url, address });
  } else if (request.method === 'GET' && address === '/_/sessions/listen') {
    listenForComments(response, url);
  } else if (request.method === 'GET' || request.method === 'HEAD') {
    serveGet(response, address, mockups);
  } else {
    sendText(response, 405, 'Method not allowed');
  }
}

/**
 * Decodes an address's percent escapes.
 *
 * @param pathname - The raw path of the request
 * @returns The decoded address, or null when it is malformed
 */
function decodeAddress(pathname) {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return null;
  }
}

/**
 * Answers the boards, comments, options and sessions APIs.
 *
 * @param context - The settings, boards folder, request, response, URL and decoded address
 */
async function handleApi({
  mockups,
  boardsDir,
  request,
  response,
  url,
  address,
}) {
  if (address === '/_/api/boards' || address.startsWith('/_/api/boards/')) {
    const answer = await answerBoardsApi(request, url, {
      boardsDir,
      commentsDir: mockups.commentsDir,
    });
    sendJson(response, answer.status, answer.body);
  } else if (address === '/_/api/comments') {
    const answer = await answerCommentsApi(request, url, {
      boardsDir,
      findAddress,
      repoDir: mockups.commentsRepoDir,
      hintFor,
    });
    sendJson(response, answer.status, answer.body);
  } else if (address === '/_/api/options') {
    await handleOptions(request, response, mockups.optionsFile);
  } else if (address.startsWith('/_/api/sessions')) {
    const answer = await answerSessionsApi(request, address);
    sendJson(response, answer.status, answer.body);
  } else {
    sendJson(response, 404, { error: 'not_found' });
  }
}

/**
 * Gives the line Claude gets with a new comment: the board hint for a board note.
 *
 * @param address - The comment's address, `/<board>` or `/<board>/<frame>`
 * @returns The hint, or an empty string for a frame
 */
function hintFor(address) {
  return address.split('/').filter(Boolean).length === 1 ? BOARD_HINT : '';
}

/**
 * Answers the options API and tells open tabs about a saved change.
 *
 * @param request - The incoming request
 * @param response - The response to write
 * @param optionsFile - The saved options' file
 */
async function handleOptions(request, response, optionsFile) {
  mkdirSync(dirname(optionsFile), { recursive: true });
  const answer = await answerOptionsApi(request, optionsFile);
  if (request.method === 'PATCH' && answer.status === 200) {
    sendEvent('options', JSON.stringify(answer.body));
  }
  sendJson(response, answer.status, answer.body);
}

const MOUNTS = [
  { prefix: '/_/client/', dir: CLIENT_DIR },
  { prefix: '/_/overlay/', dir: resolve(overlayDir) },
  { prefix: '/_/ui/', dir: resolve(uiDir), rewrite: true },
];
const BOARDS_PREFIX = '/_/boards/';
const BOARD_FILE_EXTENSIONS = ['.css', '.svg', '.png'];

/** The repo's stylesheets and the files beside them, by their path from the repo's root. */
const REPO_PREFIX = '/_/repo/';

/** Packages the repo's stylesheets import by their bare name, from the repo's `node_modules`. */
const MODULES_PREFIX = '/_/modules/';

/** Packages the package's own UI stylesheets import by their bare name, such as its font. */
const UI_MODULES_PREFIX = '/_/ui-modules/';

/**
 * Gives the address a repo stylesheet is linked at in every frame.
 *
 * @param path - The stylesheet's path from the repo's root
 * @returns The address
 */
function repoAddress(path) {
  return `${REPO_PREFIX}${path}`;
}

/**
 * Serves every address a GET can reach outside the API.
 *
 * @param response - The response to write
 * @param address - The decoded address
 * @param mockups - The repo's mockups settings
 */
function serveGet(response, address, mockups) {
  const mount = MOUNTS.find(({ prefix }) => address.startsWith(prefix));
  if (isCanvasAddress(address)) {
    const page = readFileSync(join(CLIENT_DIR, 'index.html'), 'utf8');
    sendBody(response, 200, '.html', pinSavedTheme(page, mockups.optionsFile));
  } else if (address === '/_/events') {
    openEventStream(response);
  } else if (address === '/_/components.css') {
    sendBody(response, 200, '.css', componentsCss(mockups.cssModules));
  } else if (mount) {
    const isPackage = (specifier) => findUiModule(specifier) !== null;
    sendFile(response, mount.dir, address.slice(mount.prefix.length), {
      rewrite: mount.rewrite && ((css) => rewriteUiImports(css, isPackage)),
    });
  } else if (address.startsWith(REPO_PREFIX)) {
    sendRepoFile(response, address.slice(REPO_PREFIX.length), mockups);
  } else if (address.startsWith(MODULES_PREFIX)) {
    const specifier = address.slice(MODULES_PREFIX.length);
    sendModule(response, resolveRepoModule(mockups.repoDir, specifier), {
      rewrite: (css) => rewriteRepoImports(css, mockups.repoDir),
    });
  } else if (address.startsWith(UI_MODULES_PREFIX)) {
    const specifier = address.slice(UI_MODULES_PREFIX.length);
    sendModule(response, findUiModule(specifier), {
      rewrite: (css) =>
        rewriteUiImports(css, (name) => findUiModule(name) !== null),
    });
  } else if (address.startsWith(BOARDS_PREFIX)) {
    serveBoardFolder(response, address.slice(BOARDS_PREFIX.length), mockups);
  } else {
    sendText(response, 404, 'Not found');
  }
}

/**
 * Builds `/_/components.css` from the repo's CSS modules, or an empty sheet without them.
 *
 * @param cssModules - The modules folder and the folder they compose from, or null
 * @returns The stylesheet
 */
function componentsCss(cssModules) {
  if (!cssModules) return '';
  return buildComponentsCss(
    cssModules.dir,
    cssModules.globals ?? cssModules.dir,
  );
}

/**
 * Sends one of the repo's stylesheets, or a file in the folder of one, its bare imports pointed at the server.
 *
 * @param response - The response to write
 * @param path - The file's path from the repo's root
 * @param mockups - The repo's mockups settings
 */
function sendRepoFile(response, path, mockups) {
  const file = resolve(mockups.repoDir, path);
  const allowed = mockups.stylesheets.some((sheet) =>
    file.startsWith(dirname(resolve(mockups.repoDir, sheet)) + sep),
  );
  if (!allowed) {
    sendText(response, 404, 'Not found');
    return;
  }
  sendFile(response, mockups.repoDir, path, {
    rewrite: (css) => rewriteRepoImports(css, mockups.repoDir),
  });
}

/**
 * Points a repo stylesheet's bare imports at the packages the repo has installed.
 *
 * @param css - The stylesheet
 * @param repoDir - The repo's root
 * @returns The stylesheet with its bare imports rewritten
 */
function rewriteRepoImports(css, repoDir) {
  return rewriteBareImports(
    css,
    MODULES_PREFIX,
    (specifier) => resolveRepoModule(repoDir, specifier) !== null,
  );
}

/**
 * Points a UI stylesheet's bare imports at the packages this package depends on.
 *
 * @param css - The stylesheet
 * @param isPackage - Tells whether a bare import names a package file
 * @returns The stylesheet with its bare imports rewritten
 */
function rewriteUiImports(css, isPackage) {
  return rewriteBareImports(css, UI_MODULES_PREFIX, isPackage);
}

/**
 * Finds a file in a package the UI stylesheets import, such as a font file.
 *
 * @param specifier - The package path, such as `@fontsource/roboto/400.css`
 * @returns The file's absolute path, or null when it can't be found
 */
function findUiModule(specifier) {
  if (specifier.split('/').includes('..')) return null;
  try {
    return resolveUiImport(specifier);
  } catch {
    return null;
  }
}

/**
 * Sends a file a package path resolved to, rewriting a stylesheet's bare imports.
 *
 * @param response - The response to write
 * @param file - The file's absolute path, or null when it was not found
 * @param options - How to rewrite a stylesheet
 */
function sendModule(response, file, options) {
  if (file === null) {
    sendText(response, 404, 'Not found');
    return;
  }
  sendFile(
    response,
    dirname(file),
    file.slice(dirname(file).length + 1),
    options,
  );
}

/**
 * Tells whether an address is one the canvas app routes: the index, a board or a frame.
 *
 * @param address - The decoded address
 * @returns True for `/`, `/<board>` and `/<board>/<frame>`
 */
function isCanvasAddress(address) {
  const segments = address.split('/').filter(Boolean);
  return segments.length <= 2 && segments.every(isId);
}

/**
 * Serves a board folder's frame in its shell, or one of its stylesheets or images.
 *
 * @param response - The response to write
 * @param path - `<board>/<frame>` or `<board>/<file>`
 * @param mockups - The repo's mockups settings
 */
function serveBoardFolder(response, path, mockups) {
  const { boardsDir } = mockups;
  const [boardId, name, ...rest] = path.split('/');
  if (rest.length > 0 || !isId(boardId) || !name) {
    sendText(response, 404, 'Not found');
  } else if (isId(name)) {
    sendFrame(response, boardId, name, mockups);
  } else if (BOARD_FILE_EXTENSIONS.includes(extname(name).toLowerCase())) {
    sendFile(response, boardsDir, path);
  } else {
    sendText(response, 404, 'Not found');
  }
}

/**
 * Sends one frame inside its shell.
 *
 * @param response - The response to write
 * @param boardId - The board's id
 * @param frameId - The frame's id
 * @param mockups - The repo's mockups settings
 */
function sendFrame(response, boardId, frameId, mockups) {
  const page = renderFrame(
    {
      boardsDir: mockups.boardsDir,
      shellsDir: mockups.shellsDir,
      stylesheets: mockups.stylesheets.map(repoAddress),
    },
    boardId,
    frameId,
  );
  if (page === null) {
    sendText(response, 404, `No frame at /${boardId}/${frameId}`);
    return;
  }
  sendBody(response, 200, '.html', pinSavedTheme(page, mockups.optionsFile));
}

/**
 * Sends a file from inside one folder, refusing paths that leave it.
 *
 * @param response - The response to write
 * @param root - The folder the file must sit in
 * @param relative - The file's path inside the folder
 * @param options - `rewrite`, which changes a stylesheet's text before it is sent
 */
function sendFile(response, root, relative, { rewrite } = {}) {
  const file = resolve(root, relative);
  const inside = file.startsWith(root + sep);
  if (inside && existsSync(file) && statSync(file).isFile()) {
    const extension = extname(file);
    const body =
      rewrite && extension.toLowerCase() === '.css'
        ? rewrite(readFileSync(file, 'utf8'))
        : readFileSync(file);
    sendBody(response, 200, extension, body);
  } else {
    sendText(response, 404, 'Not found');
  }
}

/**
 * Sends a JSON reply, or an empty one when there is no value.
 *
 * @param response - The response to write
 * @param status - The HTTP status
 * @param value - The value to serialise
 */
function sendJson(response, status, value) {
  const body = value === undefined ? '' : JSON.stringify(value);
  sendBody(response, status, '.json', body);
}

/**
 * Sends a plain-text reply.
 *
 * @param response - The response to write
 * @param status - The HTTP status
 * @param text - The message
 */
function sendText(response, status, text) {
  sendBody(response, status, '.txt', text);
}

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/**
 * Sends a body with the content type its extension implies.
 *
 * @param response - The response to write
 * @param status - The HTTP status
 * @param extension - The extension naming the content type, such as `.css`
 * @param body - The body
 */
function sendBody(response, status, extension, body) {
  const type = CONTENT_TYPES[extension.toLowerCase()];
  response.writeHead(status, {
    'Content-Type': type ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  response.end(body);
}
