// ============================================================================
// Overlay Start
// ============================================================================
//
// Starts the comment overlay on a state: reads which state this is, loads the
// mockup list, this state's comments and the options, then draws it all.

import { fetchComments, fetchMockups, fetchOptions } from './api.js';
import {
  listenForKeys,
  restoreTheme,
  restoreToolbarSide,
  toggleTheme,
} from './keys.js';
import { listenForChanges } from './live.js';
import { drawPins, keepPinsOnTheirElements } from './pins.js';
import { overlay } from './state.js';
import { drawToolbar, stepPage, stepState } from './toolbar.js';

/**
 * Loads the overlay's data and draws it over the state.
 */
export async function startOverlay() {
  overlay.statePath = readStatePath();
  overlay.root = createRoot();
  restoreTheme();
  restoreToolbarSide();
  const [mockups, comments, options] = await Promise.all([
    fetchMockups(),
    fetchComments(overlay.statePath),
    fetchOptions(),
  ]);
  overlay.mockups = mockups;
  overlay.comments = comments;
  overlay.options = options;
  drawToolbar();
  drawPins();
  keepPinsOnTheirElements();
  listenForKeys(mockupShortcuts());
  listenForChanges();
}

whenReady(startOverlay);

// ---- Helpers ----------------------------------------------------------------

/**
 * Reads this state's path from the meta tag the server adds.
 *
 * @returns The state's path, or the address when the tag is missing
 */
function readStatePath() {
  const meta = document.querySelector('meta[name="mockup-state"]');
  return meta?.content ?? decodeURI(location.pathname);
}

/**
 * Adds the element every piece of overlay DOM goes inside.
 *
 * @returns The overlay's root element
 */
function createRoot() {
  const root = document.createElement('div');
  root.id = 'mk-root';
  document.body.append(root);
  return root;
}

/**
 * Maps the keys only mockups have, theme and the state and mockup arrows, to what they do.
 *
 * @returns The actions, keyed by KeyboardEvent.key
 */
function mockupShortcuts() {
  return {
    t: toggleTheme,
    ArrowLeft: () => stepState(-1),
    ArrowRight: () => stepState(1),
    ArrowUp: () => stepPage(-1),
    ArrowDown: () => stepPage(1),
  };
}

/**
 * Runs a function once the document has been parsed.
 *
 * @param run - The function to run
 */
function whenReady(run) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
    return;
  }
  run();
}
