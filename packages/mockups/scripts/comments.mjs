// ============================================================================
// Mockup Comments
// ============================================================================
//
// Lists the open mockup comments grouped by board then frame, or resolves one
// by id with a note of what changed. Run as `npm run comments:mockups`.

import { runCommentsCli } from '@euanmsm/comments/cli';
import { boardsFolder } from '@euanmsm/comments/server';
import { loadMockups } from '../server/config.mjs';

/**
 * Runs `mockups comments` against the repo's boards folder.
 *
 * @param args - The words after `comments`
 */
export function runComments(args) {
  const mockups = loadMockups();
  runCommentsCli({
    args,
    folder: boardsFolder(mockups.boardsDir),
    command: 'npm run comments:mockups',
    repoDir: mockups.repoDir,
  });
}
