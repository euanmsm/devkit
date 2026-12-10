// ============================================================================
// Embedded Overlay
// ============================================================================
//
// Runs the comment overlay inside another app's dev server, Storybook or the
// web app, where the app says which address shows and when the overlay hides.

import { fetchOptions } from './api.js';
import { drawEmbeddedToolbar } from './embed-toolbar.js';
import { listenForKeys, showToolbarSide } from './keys.js';
import { listenForChanges } from './live.js';
import { stopPicking } from './pick.js';
import { drawPins, keepPinsOnTheirElements, refreshComments } from './pins.js';
import { closePopovers } from './popovers.js';
import { overlay } from './shared.js';

/**
 * Draws the toolbar and starts the listeners, once however often it is called.
 *
 * @param setup - What the panel calls the thing commented on, the command it says Claude runs, and the app's root element
 * @returns The overlay's root element
 */
export function startEmbeddedOverlay(setup) {
  starting ??= start(setup);
  return starting;
}

/**
 * Shows the overlay at an address, loading its comments when it is a new one.
 *
 * @param address - The address, such as a story id or route pattern after a slash
 * @param commentFields - Extra fields saved with each new comment, such as its file
 */
export async function showAddress(address, commentFields) {
  overlay.root.hidden = false;
  if (overlay.address === address) return;
  stopPicking();
  closePopovers();
  overlay.address = address;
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
  overlay.address = '';
}

// ---- Helpers ----------------------------------------------------------------

let starting = null;

/**
 * Draws the toolbar and starts the listeners every address shares.
 *
 * @param setup - The panel's noun, the list command and the app's root element
 * @returns The overlay's root element
 */
async function start({ noun, listCommand, appRoot }) {
  const root = createRoot();
  overlay.noun = noun;
  overlay.listCommand = listCommand;
  overlay.root = root;
  overlay.options = await fetchOptions();
  showToolbarSide(overlay.options.overlayBarSide);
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
