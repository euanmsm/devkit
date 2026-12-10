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
import { overlaySwitcher } from '../app/switch-overlay.js';

/**
 * Shows the comments of the story being viewed. Switching story or view mode
 * is all that changes the overlay; a re-render of the same story leaves it.
 *
 * @param Story - The story being decorated
 * @param context - The story's id, view mode and parameters
 * @returns The story, unchanged
 */
export function withComments(Story, context) {
  void switchTo(findPlace(context));
  return Story();
}

/** The decorators Storybook applies to every story. */
export const decorators = [withComments];

// ---- Helpers ----------------------------------------------------------------

/** Shows a story's comments, or hides the bar; only the latest switch takes effect. */
const switchTo = overlaySwitcher({
  start: () =>
    startEmbeddedOverlay({
      noun: 'story',
      listCommand: 'npm run comments',
      appRoot: document.getElementById('storybook-root'),
    }),
  show: showAddress,
  hide: hideOverlay,
});

/**
 * Finds the place the overlay shows for a story: its id, with its file.
 *
 * @param context - The story's context
 * @returns The address and the fields saved with each new comment, or null on a docs page
 */
function findPlace(context) {
  if (context.viewMode !== 'story') return null;
  return { address: `/${context.id}`, fields: { file: storyFile(context) } };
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
