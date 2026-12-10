#!/usr/bin/env node
// ============================================================================
// Mockups Channel
// ============================================================================
//
// MCP channel server that registers a Claude Code session with the mockups
// server, Storybook and the web app's dev server, and turns each comment it is
// sent into a channel message. Each source is a `name=PORT_VARIABLE`
// argument, such as `storybook=STORYBOOK_PORT`; with none it listens to
// mockups, Storybook and the app. The repo's `.env` fills in unset variables.

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { findRepoDir, loadRepoEnv } from '../server/repo.mjs';

const INSTRUCTIONS = [
  'Each mockups channel message is a comment on a mockup frame or board, a Storybook story or a page of the running web app.',
  'The `source` attribute says which, and `address` says where the comment was left.',
  'For `mockups`, the address `/<board>/<frame>` is a frame: edit the HTML file named in the `file` attribute to do what the note asks.',
  "The address `/<board>` is a board note, and `file` is that board's `board.json`: change the board with `npm run boards`, never by hand.",
  'Then run `npm run comments:mockups -- resolve <comment_id> "<what changed>"`.',
  'For `storybook`, `file` is the story file, and the change usually belongs in the component or page it shows.',
  'Make it, then run `npm run comments:storybook -- resolve <comment_id> "<what changed>"`.',
  'For `app`, `file` is the page file, and `address` is its route pattern.',
  'Make the change, then run `npm run comments:app -- resolve <comment_id> "<what changed>"`.',
  'If the note is unclear, ask in chat and leave the comment open.',
  'Never edit a *.comments.json file by hand.',
].join(' ');

/**
 * Connects the MCP transport and, in channel sessions, listens for comments.
 */
async function main() {
  loadRepoEnv(findRepoDir(process.env.CLAUDE_PROJECT_DIR || process.cwd()));
  const sources = parseSources(process.argv.slice(2));
  const server = new Server(
    { name: 'mockups', version: '0.0.0' },
    {
      capabilities: { experimental: { 'claude/channel': {} } },
      instructions: INSTRUCTIONS,
    },
  );
  await server.connect(new StdioServerTransport());
  process.stdin.on('end', () => process.exit(0));
  if (process.env.MOCKUPS_CHANNEL !== '1') return;
  const session = { id: randomUUID(), name: buildSessionName() };
  for (const source of sources) {
    const port = process.env[source.portVariable];
    if (!port) {
      console.error(
        `${source.portVariable} is not set, so ${source.name} is skipped.`,
      );
      continue;
    }
    void listenForever(server, source.name, buildListenUrl(port, session));
  }
}

// ---- Helpers ----------------------------------------------------------------

const RETRY_MS = 2000;
const DEFAULT_SOURCES = [
  { name: 'mockups', portVariable: 'MOCKUPS_PORT' },
  { name: 'storybook', portVariable: 'STORYBOOK_PORT' },
  { name: 'app', portVariable: 'WEB_PORT' },
];

/**
 * Reads the sources from the arguments, each `name=PORT_VARIABLE`.
 *
 * @param args - The command's arguments
 * @returns Each source's name and port variable, or the three defaults when there are no arguments
 */
function parseSources(args) {
  if (args.length === 0) return DEFAULT_SOURCES;
  return args.map((arg) => {
    const [name, portVariable] = arg.split('=');
    if (!name || !portVariable) {
      console.error(`Bad source "${arg}": give name=PORT_VARIABLE.`);
      process.exit(1);
    }
    return { name, portVariable };
  });
}

/**
 * Names the session by its folder, git branch and start time.
 *
 * @returns The name, such as `my-app · feat/recall · 14:02`
 */
function buildSessionName() {
  const dir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const git = spawnSync('git', ['branch', '--show-current'], {
    cwd: dir,
    encoding: 'utf8',
  });
  const branch = (git.stdout ?? '').trim();
  const time = new Date().toTimeString().slice(0, 5);
  return [basename(dir), branch, time].filter(Boolean).join(' · ');
}

/**
 * Builds the listen address carrying this session's id and display name.
 *
 * @param port - The server's port
 * @param session - The session's id and name
 * @returns The listen URL
 */
function buildListenUrl(port, session) {
  const url = new URL(`http://127.0.0.1:${port}/_/sessions/listen`);
  url.searchParams.set('id', session.id);
  url.searchParams.set('name', session.name);
  return url;
}

/**
 * Holds the listen request open, reopening it two seconds after it ends.
 *
 * @param server - The connected MCP server
 * @param source - Where the comments come from, `mockups`, `storybook` or `app`
 * @param url - The listen URL, reused on every attempt
 */
async function listenForever(server, source, url) {
  let failing = false;
  for (;;) {
    await listen(server, source, url).then(
      () => (failing = false),
      (error) => {
        if (!failing)
          console.error(`${source} listen failed: ${error.message}`);
        failing = true;
      },
    );
    await delay(RETRY_MS);
  }
}

/**
 * Reads the server-sent event stream and forwards each event until it ends.
 *
 * @param server - The connected MCP server
 * @param source - Where the comments come from
 * @param url - The listen URL
 * @throws When the server answers with an error status
 */
async function listen(server, source, url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`listen answered ${response.status}`);
  let buffer = '';
  for await (const chunk of response.body.pipeThrough(
    new TextDecoderStream(),
  )) {
    buffer += chunk;
    const events = buffer.split('\n\n');
    buffer = events.pop();
    for (const event of events) await forwardEvent(server, source, event);
  }
}

/**
 * Sends one `comment` event to the session as a channel message.
 *
 * @param server - The connected MCP server
 * @param source - Where the comment comes from
 * @param event - The raw event text, without its closing blank line
 */
async function forwardEvent(server, source, event) {
  const lines = event.split('\n');
  const data = lines.find((line) => line.startsWith('data: '));
  if (!lines.includes('event: comment') || !data) return;
  const { address, file, comment } = JSON.parse(data.slice('data: '.length));
  await server.notification({
    method: 'notifications/claude/channel',
    params: {
      content: `${comment.note}\n${describePlace(comment)}`,
      meta: { source, address, file, comment_id: comment.id },
    },
  });
}

/**
 * Says where a comment was left: a board note's point, or its element.
 *
 * @param comment - The comment's point, or its selector and text
 * @returns A line such as `Board note at 120, 40` or `Element: "Save" (.button)`
 */
function describePlace({ at, selector, text }) {
  return at
    ? `Board note at ${at.x}, ${at.y}`
    : `Element: "${text}" (${selector})`;
}

main();
