#!/usr/bin/env node
// ============================================================================
// Mockups CLI
// ============================================================================
//
// One command for everything mockups: `dev` starts the server, `boards` runs
// the boards CLI, `init` sets a repo up, and `skill` refreshes the Claude Code
// skill. Comments are listed, resolved and sent to Claude by the comments
// package's own `comments` command.

const [command, ...rest] = process.argv.slice(2);

const USAGE = `Usage: mockups <command>

  dev
      Start the mockups server on MOCKUPS_PORT, or 6008
  boards <command> …
      Make, change, print and render boards. Run mockups boards --help
  init
      Set this repo up: .comments/, .mockups/, .mcp.json, the npm scripts and the skill
  skill
      Write or refresh the Claude Code skill in .claude/skills/mockups/

List and resolve comments with the comments command: npx comments --help`;

switch (command) {
  case 'dev':
    await runDev();
    break;
  case 'boards':
    process.exitCode = await (
      await import('../scripts/boards.mjs')
    ).runBoards(rest);
    break;
  case 'init':
    await (await import('../server/init.mjs')).runInit(process.cwd());
    break;
  case 'skill':
    await runSkill();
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
 * Loads the repo's `.env`, then starts the server for its `.mockups/` folder,
 * unlisted in the comments registry when a render starts it.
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
  startMockupsServer(mockups, { register: !process.env.MOCKUPS_UNLISTED });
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
