// ============================================================================
// Mockups Channel
// ============================================================================
//
// MCP channel server that registers a Claude Code session with the mockups
// server and every other source in `.mockups/config.json`, and turns each
// comment it is sent into a channel message.

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { resolvePort } from './config.mjs';

/**
 * Connects the MCP transport and, in channel sessions, listens for comments.
 *
 * @param mockups - The repository's mockups settings
 */
export async function runChannel(mockups) {
  const server = new Server(
    { name: 'mockups', version: '0.0.0' },
    {
      capabilities: { experimental: { 'claude/channel': {} } },
      instructions: buildInstructions(mockups.sources),
    },
  );
  await server.connect(new StdioServerTransport());
  process.stdin.on('end', () => process.exit(0));
  if (process.env.MOCKUPS_CHANNEL !== '1') return;
  const session = { id: randomUUID(), name: buildSessionName(mockups.repoDir) };
  const servers = [{ name: 'mockups', ...mockups.server }, ...mockups.sources];
  for (const each of servers) {
    const port = resolvePort(each);
    if (!port) {
      console.error(
        `No port for ${each.name}${each.portEnv ? ` (${each.portEnv} is not set)` : ''}, so it is skipped.`,
      );
      continue;
    }
    void listenForever(server, each.name, buildListenUrl(port, session));
  }
}

/**
 * Builds the instructions telling the session what each source's comments mean.
 *
 * @param sources - The other dev servers in `.mockups/config.json`
 * @returns The instructions, as one paragraph
 */
export function buildInstructions(sources) {
  return [
    'Each mockups channel message is a comment left in the browser. The `source` attribute says where.',
    'For `mockups`, the comment is on a mockup state: edit the HTML file named in the `file` attribute to do what the note asks, then run',
    '`npx mockups comments resolve <comment_id> "<what changed>"`.',
    ...sources.map(
      ({ name, noun }) =>
        `For \`${name}\`, the comment is on a ${noun}, \`file\` is its source file and \`state\` the ${noun}'s path. Make the change, then run \`npx mockups comments ${name} resolve <comment_id> "<what changed>"\`.`,
    ),
    'If the note is unclear, ask in chat and leave the comment open.',
    'Never edit a *.comments.json file by hand.',
  ].join(' ');
}

// ---- Helpers ----------------------------------------------------------------

const RETRY_MS = 2000;

/**
 * Names the session by its folder, git branch and start time.
 *
 * @param repoDir - The repository root
 * @returns The name, such as `curricular · feat/recall · 14:02`
 */
function buildSessionName(repoDir) {
  const dir = process.env.CLAUDE_PROJECT_DIR || repoDir;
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
 * @param source - Where the comments come from, `mockups` or a source's name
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
  const { state, file, comment } = JSON.parse(data.slice('data: '.length));
  await server.notification({
    method: 'notifications/claude/channel',
    params: {
      content: `${comment.note}\nElement: "${comment.text}" (${comment.selector})`,
      meta: { source, state, file, comment_id: comment.id },
    },
  });
}
