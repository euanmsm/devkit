// ============================================================================
// Boards
// ============================================================================
//
// Makes, changes, prints and renders mockup boards, writing each `board.json`
// through the boards module's validator. Run as `npm run boards -- <command>`.

import { loadMockups } from '../server/config.mjs';
import { runBoardsCli } from './boards-cli.mjs';
import { renderBoard } from './boards-render.mjs';

/**
 * Runs `mockups boards` against the repo's `.mockups/` folder.
 *
 * @param args - The words after `boards`
 * @returns The exit code
 */
export async function runBoards(args) {
  const mockups = loadMockups();
  return runBoardsCli(args, {
    boardsDir: mockups.boardsDir,
    commentsDir: mockups.commentsDir,
    shellsDir: mockups.shellsDir,
    render: (target) => renderBoard({ ...target, repoDir: mockups.repoDir }),
    log: (text) => console.log(text),
    error: (text) => console.error(text),
  });
}
