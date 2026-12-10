// ============================================================================
// Live Changes
// ============================================================================
//
// Listens to the server's events: a reload touching this address, held back
// while a note is typed, and changed comments, options or sessions redraw.

import { showToolbarSide } from './keys.js';
import { refreshPanel } from './panel.js';
import { drawPins, refreshComments } from './pins.js';
import { refreshSessions } from './session.js';
import { overlay } from './shared.js';

/**
 * Handles the server's events, and rereads the sessions on each connect.
 * In a board frame they come from the canvas page, which holds the one stream.
 */
export function listenForChanges() {
  const handlers = {
    reload: (data) => onReload(data.trim()),
    comments: (data) => {
      if (data.trim() === overlay.address) refreshComments();
    },
    options: (data) => applyOptions(JSON.parse(data)),
    session: refreshSessions,
    open: refreshSessions,
  };
  if (overlay.inFrame) {
    listenToCanvasEvents(handlers);
    return;
  }
  const events = new EventSource('/_/events');
  for (const [name, handle] of Object.entries(handlers))
    events.addEventListener(name, (event) => handle(event.data ?? ''));
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Takes the server's events as the canvas page passes them on.
 *
 * @param handlers - Each event's handler by name, called with its data
 */
function listenToCanvasEvents(handlers) {
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== location.origin)
      return;
    if (event.data?.type !== 'server-event') return;
    handlers[event.data.name]?.(event.data.data);
  });
}

/**
 * Reloads for a change to this address, its board or everything, held back while a note is typed.
 *
 * @param changed - The changed address, or empty for everything
 */
function onReload(changed) {
  if (!touchesThisAddress(changed)) return;
  if (overlay.typing) {
    overlay.reloadPending = true;
    return;
  }
  location.reload();
}

/**
 * Tells whether a reload's address covers this one.
 *
 * @param changed - The changed address, or empty for everything
 * @returns True for everything, this address, or the board this frame is on
 */
function touchesThisAddress(changed) {
  if (!changed || changed === overlay.address) return true;
  return overlay.address.startsWith(`${changed}/`);
}

/**
 * Takes options saved in any tab, moving an app's toolbar and redrawing the pins and panel.
 *
 * @param options - Every option after the change
 */
function applyOptions(options) {
  overlay.options = options;
  if (!overlay.inFrame) showToolbarSide(options.overlayBarSide);
  drawPins();
  refreshPanel();
}
