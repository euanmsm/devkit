// ============================================================================
// Comments Plugin
// ============================================================================
//
// Builds the Vite plugin that answers the comment overlay and Claude sessions
// inside a dev server, saving comments under one folder. Storybook and the web
// app each make one.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { answerComments } from './comments-api.mjs';
import { addressOfCommentsFile, plainFolder } from './comments-store.mjs';
import { openEventStream, sendEvent } from './events.mjs';
import { answerOptionsApi } from './options.mjs';
import { findRepoDir } from './repo.mjs';
import {
  answerSessionsApi,
  listenForComments,
  sendToConnectedSession,
} from './sessions.mjs';

/**
 * Builds the Vite plugin serving comments, options, change events and sessions.
 *
 * @param setup - The plugin's name, comments folder, options file, address pattern, whether only this computer may call it, and the repo's root when not the one found from the working directory
 * @returns The plugin, whose routes run in the dev server
 */
export function commentsPlugin({
  name,
  commentsDir,
  optionsFile,
  addressPattern,
  loopbackOnly = false,
  repoDir = findRepoDir(),
}) {
  const folder = plainFolder(commentsDir);
  const routes = buildRoutes({ folder, optionsFile, addressPattern, repoDir });
  return {
    name,
    configureServer(server) {
      mkdirSync(folder.dir, { recursive: true });
      watchComments(server.watcher, folder);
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

/**
 * Maps each address the overlay and channel call to what answers it.
 *
 * @param setup - The comments folder, options file, address pattern and repo root
 * @returns Each route, by its pathname
 */
function buildRoutes({ folder, optionsFile, addressPattern, repoDir }) {
  const answerSessions = async (request, response, url) =>
    reply(response, await answerSessionsApi(request, url.pathname));
  return {
    '/_/api/comments': async (request, response, url) =>
      reply(
        response,
        await answerCommentsIn(request, url, {
          folder,
          addressPattern,
          repoDir,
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
 * Answers the comments API for addresses the pattern accepts, sending new ones on.
 *
 * @param request - The incoming request
 * @param url - The parsed request URL
 * @param setup - The comments folder, address pattern and repo root
 * @returns The HTTP status and the JSON body
 */
function answerCommentsIn(request, url, { folder, addressPattern, repoDir }) {
  return answerComments(request, url, {
    folder,
    lookUpAddress: (address) => (addressPattern.test(address) ? {} : null),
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
