// ============================================================================
// Comments Plugin
// ============================================================================
//
// Builds the Vite plugin that answers the comment overlay and Claude sessions
// inside a dev server, saving comments under `.comments/<source>/`, sharing
// the options in `.comments/.local/options.json`, and registering the server
// in `.comments/.local/servers.json` for the channel to find. Storybook's
// addon and an app's Vite config each make one.

import { mkdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { answerComments } from './comments-api.mjs';
import { commentsFolder, localDir, optionsFileOf } from './comments-root.mjs';
import { addressOfCommentsFile } from './comments-store.mjs';
import { openEventStream, sendEvent } from './events.mjs';
import { answerOptionsApi } from './options.mjs';
import { registerWhenListening } from './registry.mjs';
import { findRepoDir } from './repo.mjs';
import {
  answerSessionsApi,
  listenForComments,
  sendToConnectedSession,
} from './sessions.mjs';

/**
 * Builds the Vite plugin serving comments, options, change events and sessions.
 *
 * @param setup - The source's name; whether only this computer may call it; the pattern every address must match, when not any safe slash-led path; the repo's root when not the one found from the working directory; the HTTP server to register, when Vite runs in middleware mode and has none of its own; and `filesFrom`, the folder the browser's file paths are relative to when not the repo's root, which the plugin turns them to
 * @returns The plugin, whose routes run in the dev server only
 */
export function commentsPlugin({
  source = 'app',
  loopbackOnly = false,
  addressPattern,
  repoDir = findRepoDir(),
  httpServer,
  filesFrom = repoDir,
} = {}) {
  const folder = commentsFolder(source, repoDir);
  const isAddress = addressPattern
    ? (address) => addressPattern.test(address)
    : isSafeAddress;
  const toRepoFile = (file) =>
    file ? relative(repoDir, resolve(filesFrom, file)) : file;
  const routes = buildRoutes({ folder, isAddress, repoDir, toRepoFile });
  return {
    name: `comments:${source}`,
    apply: 'serve',
    configureServer(server) {
      mkdirSync(folder.dir, { recursive: true });
      mkdirSync(localDir(repoDir), { recursive: true });
      watchComments(server.watcher, folder);
      const http = httpServer ?? findHttpServer(server);
      if (http) registerWhenListening(http, source, repoDir);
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

/**
 * Tells whether an address is a safe slash-led path: no empty, `.` or `..` segments and no backslashes.
 *
 * @param address - The address, such as `/classes/[classId]`
 * @returns True for an address the plugin accepts without a pattern
 */
export function isSafeAddress(address) {
  if (typeof address !== 'string' || !address.startsWith('/')) return false;
  if (/[\\\0]/.test(address)) return false;
  return address
    .slice(1)
    .split('/')
    .every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

// ---- Helpers ----------------------------------------------------------------

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Maps each address the overlay and channel call to what answers it.
 *
 * @param setup - The comments folder, the address check, the repo root and the turn of a browser file path into one from the root
 * @returns Each route, by its pathname
 */
function buildRoutes({ folder, isAddress, repoDir, toRepoFile }) {
  const optionsFile = optionsFileOf(repoDir);
  const answerSessions = async (request, response, url) =>
    reply(response, await answerSessionsApi(request, url.pathname));
  return {
    '/_/api/comments': async (request, response, url) =>
      reply(
        response,
        await answerCommentsIn(request, url, {
          folder,
          isAddress,
          repoDir,
          toRepoFile,
        }),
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
 * Finds the HTTP server a Vite dev server answers on: its own, or in
 * middleware mode the one its host passed for websockets, as Storybook does.
 *
 * @param server - The Vite dev server
 * @returns The Node HTTP server, or null when there is none to find
 */
function findHttpServer(server) {
  const options = server.config?.server ?? {};
  return server.httpServer ?? options.ws?.server ?? options.hmr?.server ?? null;
}

/**
 * Sends a `comments` event naming the address whenever one of its comments files changes.
 *
 * @param watcher - The dev server's file watcher
 * @param folder - The comments folder
 */
function watchComments(watcher, folder) {
  watcher.add(folder.dir);
  const onChange = (file) => {
    const address = addressOfCommentsFile(file, folder);
    if (address) sendEvent('comments', address);
  };
  for (const event of ['add', 'change', 'unlink']) watcher.on(event, onChange);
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
 * Answers the comments API for addresses the check accepts, sending new ones on.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param setup - The comments folder, the address check, the repo root and the turn of a browser file path into one from the root
 * @returns The HTTP status and the JSON body
 */
function answerCommentsIn(
  request,
  url,
  { folder, isAddress, repoDir, toRepoFile },
) {
  return answerComments(request, url, {
    folder,
    toFile: toRepoFile,
    lookUpAddress: (address) => (isAddress(address) ? {} : null),
    onAdded: (address, comment) =>
      sendToConnectedSession(
        address,
        comment,
        join(repoDir, comment.file ?? ''),
        repoDir,
      ),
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
