// ============================================================================
// Embedded Overlay
// ============================================================================
//
// Runs the comment overlay inside another app's dev server, Storybook or the
// web app, where the app says which state shows and when the overlay hides.

import { fetchOptions } from './api.js';
import { drawEmbeddedToolbar } from './embed-toolbar.js';
import { listenForKeys, restoreToolbarSide } from './keys.js';
import { listenForChanges } from './live.js';
import { stopPicking } from './pick.js';
import { drawPins, keepPinsOnTheirElements, refreshComments } from './pins.js';
import { closePopovers } from './popovers.js';
import { overlay } from './state.js';

/**
 * Draws the toolbar and starts the listeners, once however often it is called.
 *
 * @param setup - What the panel calls a state, the source's name in `.mockups/config.json`, and the app's root element
 * @returns The overlay's root element
 */
export function startEmbeddedOverlay(setup) {
  starting ??= start(setup);
  return starting;
}

/**
 * Shows the overlay on a state, loading its comments when it is a new one.
 *
 * @param statePath - The state's path
 * @param commentFields - Extra fields saved with each new comment, such as its file
 */
export async function showState(statePath, commentFields) {
  overlay.root.hidden = false;
  if (overlay.statePath === statePath) return;
  stopPicking();
  closePopovers();
  overlay.statePath = statePath;
  overlay.commentFields = commentFields;
  await refreshComments();
}

/**
 * Hides the overlay and leaves pick mode, when it has started.
 */
export function hideOverlay() {
  if (!overlay.root) return;
  stopPicking();
  closePopovers();
  overlay.root.hidden = true;
  overlay.statePath = '';
}

// ---- Helpers ----------------------------------------------------------------

let starting = null;

/**
 * Draws the toolbar and starts the listeners every state shares.
 *
 * @param setup - The panel's noun, the source's name, an optional list command and the app's root element
 * @returns The overlay's root element
 */
async function start({ noun, source, listCommand, appRoot }) {
  const root = createRoot();
  overlay.noun = noun;
  overlay.listCommand = listCommand ?? `npx mockups comments ${source}`;
  overlay.root = root;
  restoreToolbarSide();
  overlay.options = await fetchOptions();
  drawEmbeddedToolbar(root);
  keepPinsOnTheirElements();
  redrawPinsWhenTheAppChanges(appRoot);
  listenForKeys();
  listenForChanges();
  return root;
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
 * Redraws the pins once a frame while the app's DOM changes, as data loads in.
 *
 * @param appRoot - The element the app renders into, if found
 */
function redrawPinsWhenTheAppChanges(appRoot) {
  if (!appRoot) return;
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      drawPins();
    });
  }).observe(appRoot, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}
