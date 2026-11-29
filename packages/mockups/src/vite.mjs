// ============================================================================
// Comments Plugin
// ============================================================================
//
// Builds the Vite plugin that answers the comment overlay and Claude sessions
// inside another dev server, such as Storybook or the web app, saving that
// source's comments under `.mockups/comments/<source>/`.

import { mkdirSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { answerComments } from './comments-api.mjs';
import { loadMockups } from './config.mjs';
import { openEventStream, sendEvent } from './live-reload.mjs';
import { answerOptionsApi } from './options.mjs';
import {
  answerSessionsApi,
  listenForComments,
  sendToConnectedSession,
} from './sessions.mjs';

/**
 * Builds the Vite plugin serving comments, options, change events and sessions.
 *
 * @param setup - The source's name in `.mockups/config.json`, the pattern its state paths match, whether only this computer may call it, and the folder to search for `.mockups/` from
 * @returns The plugin, whose routes run only in the dev server
 */
export function commentsPlugin({
  source,
  statePattern,
  loopbackOnly = false,
  cwd = process.cwd(),
}) {
  return {
    name: `mockups-comments-${source}`,
    apply: 'serve',
    configureServer(server) {
      const { commentsDir, optionsFile } = findSource(cwd, source);
      const routes = buildRoutes({ commentsDir, optionsFile, statePattern });
      mkdirSync(commentsDir, { recursive: true });
      watchComments(server.watcher, commentsDir);
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url ?? '/', 'http://localhost');
        const route = routes[url.pathname];
        if (!route) return next();
        if (loopbackOnly && !isFromThisComputer(request)) {
          return reply(response, { status: 403, body: { error: 'forbidden' } });
        }
        route(request, response, url).catch(next);
      });
    },
  };
}

// ---- Helpers ----------------------------------------------------------------

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const COMMENTS_SUFFIX = '.comments.json';

/**
 * Finds a source's comments folder and the shared options file.
 *
 * @param cwd - The folder to search for `.mockups/` from
 * @param name - The source's name
 * @returns The comments folder and options file
 * @throws When `.mockups/config.json` does not list the source
 */
function findSource(cwd, name) {
  const mockups = loadMockups(cwd);
  const source = mockups.sources.find((each) => each.name === name);
  if (!source) {
    throw new Error(
      `.mockups/config.json has no source named "${name}". Add it under "sources".`,
    );
  }
  mkdirSync(mockups.localDir, { recursive: true });
  return { commentsDir: source.commentsDir, optionsFile: mockups.optionsFile };
}

/**
 * Maps each address the overlay and channel call to what answers it.
 *
 * @param setup - The comments folder, options file and state path pattern
 * @returns Each route, by its pathname
 */
function buildRoutes({ commentsDir, optionsFile, statePattern }) {
  const answerSessions = async (request, response, url) =>
    reply(response, await answerSessionsApi(request, url.pathname));
  return {
    '/_/api/comments': async (request, response, url) =>
      reply(
        response,
        await answerCommentsIn(request, url, { commentsDir, statePattern }),
      ),
    '/_/api/options': async (request, response) =>
      reply(response, await answerOptions(request, optionsFile)),
    '/_/events': async (_request, response) => openEventStream(response),
    '/_/api/sessions': answerSessions,
    '/_/api/sessions/connected': answerSessions,
    '/_/sessions/listen': async (_request, response, url) =>
      listenForComments(response, url),
  };
}

/**
 * Sends a `comments` event naming the state whenever one of its comments files changes.
 *
 * @param watcher - The dev server's file watcher
 * @param commentsDir - The comments folder
 */
function watchComments(watcher, commentsDir) {
  watcher.add(commentsDir);
  const onChange = (file) => {
    const statePath = toStatePath(file, commentsDir);
    if (statePath) sendEvent('comments', statePath);
  };
  for (const event of ['add', 'change', 'unlink']) watcher.on(event, onChange);
}

/**
 * The state path a comments file belongs to.
 *
 * @param file - Any changed file's absolute path
 * @param commentsDir - The comments folder
 * @returns The state path, or null for a file that is not a comments file in the folder
 */
function toStatePath(file, commentsDir) {
  const path = relative(commentsDir, file);
  if (path.startsWith('..') || !path.endsWith(COMMENTS_SUFFIX)) return null;
  return `/${path.slice(0, -COMMENTS_SUFFIX.length).split(sep).join('/')}`;
}

/**
 * Checks a request came from this computer.
 *
 * @param request - The incoming request
 * @returns Whether its address is a loopback one
 */
function isFromThisComputer(request) {
  return LOOPBACK.has(request.socket.remoteAddress ?? '');
}

/**
 * Answers the comments API for state paths the pattern accepts, sending new ones on.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param setup - The comments folder and state path pattern
 * @returns The HTTP status and the JSON body
 */
function answerCommentsIn(request, url, { commentsDir, statePattern }) {
  return answerComments(request, url, {
    commentsDir,
    lookUpState: (state) => (statePattern.test(state) ? {} : null),
    onAdded: (state, comment) =>
      sendToConnectedSession(state, comment, comment.file ?? ''),
  });
}

/**
 * Answers the options API and tells open overlays about a saved change.
 *
 * @param request - The incoming request
 * @param optionsFile - The options file's path
 * @returns The HTTP status and the JSON body
 */
async function answerOptions(request, optionsFile) {
  const answer = await answerOptionsApi(request, optionsFile);
  if (request.method === 'PATCH' && answer.status === 200) {
    sendEvent('options', JSON.stringify(answer.body));
  }
  return answer;
}

/**
 * Writes a JSON reply, or an empty one when there is no body.
 *
 * @param response - The response to write
 * @param answer - The HTTP status and the JSON body, if any
 */
function reply(response, { status, body }) {
  if (body === undefined) {
    response.writeHead(status);
    response.end();
    return;
  }
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}
