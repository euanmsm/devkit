#!/usr/bin/env node
// ============================================================================
// Mockups CLI
// ============================================================================
//
// One command for everything mockups: `dev` starts the server, `boards` and
// `comments` run the boards and comments CLIs, `init` sets a repo up, `skill`
// refreshes the Claude Code skill, and `channel` runs the comments package's
// MCP channel server.

import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [command, ...rest] = process.argv.slice(2);

const USAGE = `Usage: mockups <command>

  dev
      Start the mockups server on MOCKUPS_PORT, or 6008
  boards <command> …
      Make, change, print and render boards. Run mockups boards --help
  comments [resolve <id> "<what changed>"]
      List the open mockup comments, or resolve one
  init
      Set this repo up: .mockups/, .mcp.json, the npm scripts and the skill
  skill
      Write or refresh the Claude Code skill in .claude/skills/mockups/
  channel [source=PORT_VARIABLE …]
      Run the MCP channel server that sends comments to a Claude session`;

switch (command) {
  case 'dev':
    await runDev();
    break;
  case 'boards':
    process.exitCode = await (
      await import('../scripts/boards.mjs')
    ).runBoards(rest);
    break;
  case 'comments':
    (await import('../scripts/comments.mjs')).runComments(rest);
    break;
  case 'init':
    await (await import('../server/init.mjs')).runInit(process.cwd());
    break;
  case 'skill':
    await runSkill();
    break;
  case 'channel':
    await runChannel(rest);
    break;
  case undefined:
  case '--help':
  case '-h':
  case 'help':
    console.log(USAGE);
    break;
  default:
    console.error(
      `Unknown command "${command}". Run mockups --help for usage.`,
    );
    process.exitCode = 1;
}

/**
 * Loads the repo's `.env`, then starts the server for its `.mockups/` folder.
 */
async function runDev() {
  const { loadRepoEnv } = await import('@euanmsm/comments/server');
  const { findMockupsRepo, loadMockups } = await import('../server/config.mjs');
  const { startMockupsServer } = await import('../server/server.mjs');
  const { describeSkillSync, syncSkill } = await import('../server/skill.mjs');
  const repoDir = findMockupsRepo();
  if (repoDir) loadRepoEnv(repoDir);
  const mockups = loadMockups();
  const skill = syncSkill(mockups.repoDir);
  if (skill.outcome === 'unmanaged') {
    console.warn(describeSkillSync(skill));
  } else if (skill.outcome !== 'current') {
    console.log(describeSkillSync(skill));
  }
  startMockupsServer(mockups);
}

/**
 * Writes or refreshes the skill in the repo `.mockups/` sits in, and says what it did.
 */
async function runSkill() {
  const { loadMockups } = await import('../server/config.mjs');
  const { describeSkillSync, syncSkill } = await import('../server/skill.mjs');
  const skill = syncSkill(loadMockups().repoDir);
  if (skill.outcome === 'unmanaged') {
    console.warn(describeSkillSync(skill));
  } else {
    console.log(describeSkillSync(skill));
  }
}

/**
 * Runs the comments package's channel server in this process, with the sources given.
 *
 * @param sources - The `name=PORT_VARIABLE` arguments
 */
async function runChannel(sources) {
  const require = createRequire(import.meta.url);
  const packageDir = dirname(require.resolve('@euanmsm/comments/package.json'));
  const channel = join(packageDir, 'mcp/channel.mjs');
  process.argv = [process.argv[0], channel, ...sources];
  await import(pathToFileURL(channel).href);
}
