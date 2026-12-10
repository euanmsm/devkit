// ============================================================================
// Storybook Preview
// ============================================================================
//
// The preview annotation the addon adds in Storybook's dev server: a decorator
// that shows the comments of the story being viewed, keyed by its id, and
// hides the overlay on docs pages. The addon never adds it to builds or tests.

import '../overlay/overlay.css';
import {
  hideOverlay,
  showAddress,
  startEmbeddedOverlay,
} from '../overlay/embed.js';

/**
 * Shows the comments of the story being viewed. Switching story or view mode
 * is all that changes the overlay; a re-render of the same story leaves it.
 *
 * @param Story - The story being decorated
 * @param context - The story's id, view mode and parameters
 * @returns The story, unchanged
 */
export function withComments(Story, context) {
  void showCommentsFor(context);
  return Story();
}

/** The decorators Storybook applies to every story. */
export const decorators = [withComments];

// ---- Helpers ----------------------------------------------------------------

/**
 * Switches the overlay to a story, or hides it on a docs page.
 *
 * @param context - The story's context
 */
async function showCommentsFor(context) {
  if (context.viewMode !== 'story') {
    hideOverlay();
    return;
  }
  await startEmbeddedOverlay({
    noun: 'story',
    listCommand: 'npm run comments',
    appRoot: document.getElementById('storybook-root'),
  });
  await showAddress(`/${context.id}`, { file: storyFile(context) });
}

/**
 * The story's source file, from the repo root.
 *
 * @param context - The story's context
 * @returns The path, such as `src/button.stories.tsx`
 */
function storyFile(context) {
  return String(context.parameters?.fileName ?? '').replace(/^\.\//, '');
}
