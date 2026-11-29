#!/usr/bin/env node
import { runChannel } from '../src/channel.mjs';
import { runComments } from '../src/comments-cli.mjs';
import { findRepoDir, loadEnvFile, loadMockups } from '../src/config.mjs';
import { runInit } from '../src/init.mjs';
import { startServer } from '../src/server.mjs';

const USAGE = `Usage:
  mockups serve                                      Serve the mockups, reloading as you edit
  mockups comments [<source>]                        List open comments, on mockups or a source
  mockups comments [<source>] resolve <id> "<note>"  Resolve a comment with what changed
  mockups init                                       Set this repository up for mockups
  mockups channel                                    The MCP server .mcp.json starts`;

const [command, ...args] = process.argv.slice(2);

/**
 * Loads the repository's mockups settings and its `.env`.
 *
 * @returns The repository's mockups settings
 */
function load() {
  const mockups = loadMockups();
  loadEnvFile(mockups.repoDir);
  return mockups;
}

try {
  switch (command) {
    case 'serve':
      await startServer(load());
      break;
    case 'comments':
      runComments(args, load());
      break;
    case 'init':
      runInit(findRepoDir(process.cwd()) ?? process.cwd());
      break;
    case 'channel':
      await runChannel(load());
      break;
    case undefined:
    case '--help':
    case '-h':
      console.log(USAGE);
      break;
    default:
      console.error(`Unknown command "${command}".\n\n${USAGE}`);
      process.exit(1);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
