#!/usr/bin/env node
// ============================================================================
// Comments Bin
// ============================================================================
//
// The `comments` command: lists and resolves the open comments, sets a repo
// up with `init`, and runs the MCP channel server with `channel`.

const [command] = process.argv.slice(2);

if (command === 'channel') {
  const { startChannel } = await import('../mcp/channel.mjs');
  await startChannel({ args: process.argv.slice(3) });
} else {
  const { runCommentsCli } = await import('../scripts/comments-cli.mjs');
  runCommentsCli({ args: process.argv.slice(2) });
}
