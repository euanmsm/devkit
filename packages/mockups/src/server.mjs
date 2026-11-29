// ============================================================================
// Mockups Server
// ============================================================================
//
// Serves each mockup state inside its shell, the index page, the repository's
// stylesheets and component CSS, the comments, options and sessions APIs,
// live-reload events, and the held-open streams Claude sessions listen on.

import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerCommentsApi } from './comments-api.mjs';
import { buildComponentsCss } from './component-css.mjs';
import { resolvePort } from './config.mjs';
import { openEventStream, sendEvent, startLiveReload } from './live-reload.mjs';
import { answerOptionsApi } from './options.mjs';
import { findState, listMissingStates, listMockups } from './pages.mjs';
import { answerSessionsApi, listenForComments } from './sessions.mjs';

/**
 * Starts the server and the file watchers for one repository's mockups.
 *
 * @param mockups - The repository's mockups settings, from `loadMockups`
 * @param setup - The port to listen on, when not the configured one, and whether to print the address
 * @returns The address it listens at, and a function that stops it
 * @throws When no port is given or configured
 */
export async function startServer(mockups, { port, quiet = false } = {}) {
  const listenPort = port ?? resolvePort(mockups.server);
  if (listenPort === null || listenPort === undefined) {
    throw new Error(
      `No port for the mockups server. Set ${mockups.server.portEnv}, or "port" in .mockups/config.json.`,
    );
  }
  mkdirSync(mockups.pagesDir, { recursive: true });
  mkdirSync(mockups.localDir, { recursive: true });
  if (!quiet) warnAboutMissingStates(mockups.pagesDir);
  const stopWatching = startLiveReload({
    pagesDir: mockups.pagesDir,
    shellsDir: mockups.shellsDir,
    cssDirs: cssFolders(mockups),
  });
  const server = createServer((request, response) =>
    handleRequest(mockups, request, response),
  );
  await new Promise((done) => server.listen(listenPort, HOST, done));
  const actualPort = server.address().port;
  if (!quiet) {
    console.log(
      `Mockups at http://mockups.${mockups.name}.localhost:${actualPort}`,
    );
  }
  return {
    port: actualPort,
    stop: () => {
      stopWatching();
      server.closeAllConnections();
      return new Promise((done) => server.close(done));
    },
  };
}

// ---- Helpers ----------------------------------------------------------------

const HOST = '127.0.0.1';
const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT_DIR = join(PACKAGE_DIR, 'client');
const OVERLAY_DIR = join(PACKAGE_DIR, 'overlay');
const BUILT_IN_SHELLS_DIR = join(PACKAGE_DIR, 'templates/shells');
const REPO_PREFIX = '/_/repo/';
const PACKAGES_PREFIX = '/_/node_modules/';

/**
 * Lists every folder whose CSS changes should reload the open page.
 *
 * @param mockups - The repository's mockups settings
 * @returns The folders, without repeats
 */
function cssFolders(mockups) {
  const dirs = [
    ...stylesheetRoots(mockups),
    ...(mockups.cssModules ? [mockups.cssModules.dir] : []),
  ];
  return [...new Set(dirs)];
}

/**
 * Lists the folders the server may send repository files from.
 *
 * @param mockups - The repository's mockups settings
 * @returns Each stylesheet's folder, and the folder CSS modules compose from
 */
function stylesheetRoots(mockups) {
  const dirs = mockups.stylesheets.map((path) =>
    dirname(join(mockups.repoDir, path)),
  );
  if (mockups.cssModules?.globals) dirs.push(mockups.cssModules.globals);
  return [...new Set(dirs)];
}

/**
 * Prints a warning for each listed state with no HTML file.
 *
 * @param pagesDir - The pages folder
 */
function warnAboutMissingStates(pagesDir) {
  for (const path of listMissingStates(pagesDir)) {
    console.warn(`No file for state ${path}`);
  }
}

/**
 * Answers one request, sending any thrown error back as a 500.
 *
 * @param mockups - The repository's mockups settings
 * @param request - The incoming request
 * @param response - The response to write
 */
async function handleRequest(mockups, request, response) {
  try {
    await routeRequest(mockups, request, response);
  } catch (error) {
    console.error(error);
    if (!response.headersSent) {
      sendText(response, 500, String(error?.stack ?? error));
    }
  }
}

/**
 * Sends a request to the API, the session stream, the GET routes, or a refusal.
 *
 * @param mockups - The repository's mockups settings
 * @param request - The incoming request
 * @param response - The response to write
 */
async function routeRequest(mockups, request, response) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const address = decodeAddress(url.pathname);
  if (address === null) {
    sendText(response, 400, 'Bad address');
  } else if (address.startsWith('/_/api/')) {
    await handleApi(mockups, request, response, url, address);
  } else if (request.method === 'GET' && address === '/_/sessions/listen') {
    listenForComments(response, url);
  } else if (request.method === 'GET' || request.method === 'HEAD') {
    serveGet(mockups, response, address);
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
 * Answers the mockups list and the comments, options and sessions APIs.
 *
 * @param mockups - The repository's mockups settings
 * @param request - The incoming request
 * @param response - The response to write
 * @param url - The parsed request URL
 * @param address - The decoded address
 */
async function handleApi(mockups, request, response, url, address) {
  if (request.method === 'GET' && address === '/_/api/mockups') {
    sendJson(response, 200, listMockups(mockups.pagesDir));
  } else if (address === '/_/api/comments') {
    const answer = await answerCommentsApi(request, url, mockups);
    sendJson(response, answer.status, answer.body);
  } else if (address === '/_/api/options') {
    await handleOptions(mockups, request, response);
  } else if (address.startsWith('/_/api/sessions')) {
    const answer = await answerSessionsApi(request, address);
    sendJson(response, answer.status, answer.body);
  } else {
    sendJson(response, 404, { error: 'not_found' });
  }
}

/**
 * Answers the options API and tells open tabs about a saved change.
 *
 * @param mockups - The repository's mockups settings
 * @param request - The incoming request
 * @param response - The response to write
 */
async function handleOptions(mockups, request, response) {
  const answer = await answerOptionsApi(request, mockups.optionsFile);
  if (request.method === 'PATCH' && answer.status === 200) {
    sendEvent('options', JSON.stringify(answer.body));
  }
  sendJson(response, answer.status, answer.body);
}

/**
 * Serves every address a GET can reach outside the API.
 *
 * @param mockups - The repository's mockups settings
 * @param response - The response to write
 * @param address - The decoded address
 */
function serveGet(mockups, response, address) {
  if (address === '/') {
    sendFile(response, CLIENT_DIR, 'index.html');
  } else if (address === '/_/events') {
    openEventStream(response);
  } else if (address === '/_/components.css') {
    sendComponentsCss(mockups, response);
  } else if (address.startsWith('/_/client/')) {
    sendFile(response, CLIENT_DIR, address.slice('/_/client/'.length));
  } else if (address.startsWith('/_/overlay/')) {
    sendFile(response, OVERLAY_DIR, address.slice('/_/overlay/'.length));
  } else if (address.startsWith(REPO_PREFIX)) {
    sendRepoFile(mockups, response, address.slice(REPO_PREFIX.length));
  } else if (address.startsWith(PACKAGES_PREFIX)) {
    const root = join(mockups.repoDir, 'node_modules');
    sendFile(response, root, address.slice(PACKAGES_PREFIX.length));
  } else if (address.endsWith(`/${PAGE_CSS}`) || isImage(address)) {
    sendFile(response, mockups.pagesDir, address.slice(1));
  } else {
    sendState(mockups, response, address);
  }
}

/**
 * Sends the component CSS modules as one stylesheet, or an empty one when there are none.
 *
 * @param mockups - The repository's mockups settings
 * @param response - The response to write
 */
function sendComponentsCss(mockups, response) {
  const modules = mockups.cssModules;
  const css = modules ? buildComponentsCss(modules.dir, modules.globals) : '';
  sendBody(response, 200, '.css', css);
}

/**
 * Sends a repository file from a folder holding a configured stylesheet.
 *
 * @param mockups - The repository's mockups settings
 * @param response - The response to write
 * @param path - The file's path from the repository root
 */
function sendRepoFile(mockups, response, path) {
  const file = resolve(mockups.repoDir, path);
  const root = stylesheetRoots(mockups).find((dir) =>
    file.startsWith(dir + sep),
  );
  if (root) sendFile(response, root, file.slice(root.length + 1));
  else sendText(response, 404, 'Not found');
}

/**
 * Tells whether an address names an image a page folder holds, such as a cover.
 *
 * @param address - The decoded address
 * @returns True for an SVG or PNG
 */
function isImage(address) {
  return ['.svg', '.png'].includes(extname(address));
}

/**
 * Points a stylesheet's imports of npm packages, such as `@fontsource/inter`, at the server.
 *
 * @param css - The stylesheet's text
 * @returns The stylesheet with each bare import sent to `/_/node_modules/`
 */
function pointImportsAtServer(css) {
  return css.replace(
    /@import\s+(url\(\s*)?(["'])(?![./]|[a-z]+:)([^"']+)\2/gi,
    (_match, url = '', quote, specifier) =>
      `@import ${url}${quote}${PACKAGES_PREFIX}${specifier}${quote}`,
  );
}

/**
 * Sends one state wrapped in its shell, with the head tags every state gets.
 *
 * @param mockups - The repository's mockups settings
 * @param response - The response to write
 * @param address - The decoded address
 */
function sendState(mockups, response, address) {
  const state = findState(mockups.pagesDir, address);
  if (!state) {
    sendText(response, 404, `No mockup state at ${address}`);
    return;
  }
  const content = readFileSync(state.htmlFile, 'utf8');
  const shellName = readShellName(content);
  const shellFile = findShell(mockups.shellsDir, shellName);
  if (!shellFile) {
    sendText(response, 500, `No shell named ${shellName}`);
    return;
  }
  const tags = headTags(
    mockups,
    toStatePath(state),
    pageCssAddress(mockups.pagesDir, state.pagePath),
  );
  const page = readFileSync(shellFile, 'utf8')
    .replace('</head>', () => `${tags}</head>`)
    .replace('<!-- content -->', () => content);
  sendBody(response, 200, '.html', page);
}

/**
 * Finds a shell's file, falling back to the built-in empty shell for `none`.
 *
 * @param shellsDir - The repository's shells folder
 * @param name - The shell's name
 * @returns The file's path, or null when there is no such shell
 */
function findShell(shellsDir, name) {
  const own = join(shellsDir, `${name}.html`);
  if (existsSync(own)) return own;
  const builtIn = join(BUILT_IN_SHELLS_DIR, `${name}.html`);
  return name === 'none' && existsSync(builtIn) ? builtIn : null;
}

/**
 * Reads the shell a state names on its first line.
 *
 * @param content - The state file's HTML
 * @returns The shell's name, or `none` when the state names none
 */
function readShellName(content) {
  return /^\s*<!--\s*shell:\s*([\w-]+)\s*-->/.exec(content)?.[1] ?? 'none';
}

/**
 * Joins a found state's page path and name.
 *
 * @param state - The state `findState` returned
 * @returns The state's path
 */
function toStatePath({ pagePath, stateName }) {
  return pagePath === '/' ? `/${stateName}` : `${pagePath}/${stateName}`;
}

const PAGE_CSS = 'page.css';

/**
 * Finds the address of a page's own stylesheet, when it has one.
 *
 * @param pagesDir - The pages folder
 * @param pagePath - The page's path
 * @returns The stylesheet's address, or null when the page has none
 */
function pageCssAddress(pagesDir, pagePath) {
  const address = `${pagePath === '/' ? '' : pagePath}/${PAGE_CSS}`;
  return existsSync(join(pagesDir, address)) ? address : null;
}

/**
 * Lists the stylesheets every state links, in order, before its page's own.
 *
 * @param mockups - The repository's mockups settings
 * @returns Each stylesheet's address
 */
function sharedStylesheets(mockups) {
  return [
    ...mockups.stylesheets.map((path) => `${REPO_PREFIX}${path}`),
    ...(mockups.cssModules ? ['/_/components.css'] : []),
    '/_/overlay/overlay.css',
  ];
}

/**
 * Builds the tags every state gets before `</head>`.
 *
 * @param mockups - The repository's mockups settings
 * @param statePath - The state's path
 * @param pageCss - The page's own stylesheet address, or null
 * @returns The meta, stylesheet and overlay script tags
 */
function headTags(mockups, statePath, pageCss) {
  const content = escapeAttribute(statePath);
  const sheets = sharedStylesheets(mockups);
  if (pageCss) sheets.push(pageCss);
  return [
    `<meta name="mockup-state" content="${content}" />`,
    ...sheets.map(
      (href) => `<link rel="stylesheet" href="${escapeAttribute(href)}" />`,
    ),
    `<script src="/_/overlay/overlay.js" defer></script>`,
    '',
  ].join('\n');
}

/**
 * Escapes text for a double-quoted HTML attribute.
 *
 * @param text - The raw text
 * @returns The escaped text
 */
function escapeAttribute(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');
}

/**
 * Sends a file from inside one folder, refusing paths that leave it.
 *
 * @param response - The response to write
 * @param root - The folder the file must sit in
 * @param relative - The file's path inside the folder
 */
function sendFile(response, root, relative) {
  const file = resolve(root, relative);
  const inside = file.startsWith(root + sep);
  if (inside && existsSync(file) && statSync(file).isFile()) {
    const extension = extname(file);
    const body =
      extension === '.css'
        ? pointImportsAtServer(readFileSync(file, 'utf8'))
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
