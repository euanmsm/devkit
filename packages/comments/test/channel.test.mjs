// ============================================================================
// Channel Tests
// ============================================================================
//
// Covers the MCP channel server's instructions and sources: it answers an MCP
// initialize with the mockups instructions, and refuses a malformed source.

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { describe, it } from 'node:test';

const CHANNEL = new URL('../mcp/channel.mjs', import.meta.url).pathname;

describe('comments-channel', () => {
  it('refuses a source that is not name=PORT_VARIABLE', () => {
    const result = spawnSync(process.execPath, [CHANNEL, 'storybook'], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.equal(
      result.stderr,
      'Bad source "storybook": give name=PORT_VARIABLE.\n',
    );
  });

  it('answers initialize as the mockups server with its instructions', async () => {
    const child = spawn(
      process.execPath,
      [CHANNEL, 'storybook=STORYBOOK_PORT'],
      {
        env: { ...process.env, MOCKUPS_CHANNEL: '' },
      },
    );
    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'test', version: '0' },
        },
      })}\n`,
    );
    const line = await new Promise((resolve) => {
      let text = '';
      child.stdout.on('data', (chunk) => {
        text += chunk;
        if (text.includes('\n')) resolve(text.split('\n')[0]);
      });
    });
    child.stdin.end();
    const { result } = JSON.parse(line);
    assert.equal(result.serverInfo.name, 'mockups');
    assert.deepEqual(result.capabilities.experimental, {
      'claude/channel': {},
    });
    assert.ok(
      result.instructions.startsWith(
        'Each mockups channel message is a comment on a mockup frame or board',
      ),
    );
  });
});
