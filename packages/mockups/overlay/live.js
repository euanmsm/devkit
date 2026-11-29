// ============================================================================
// Live Changes
// ============================================================================
//
// Listens to the server's events: a changed page reloads the state, held back
// while a note is being typed, and changed comments, options or sessions redraw.

import { refreshPanel } from './panel.js';
import { drawPins, refreshComments } from './pins.js';
import { refreshSessions } from './session.js';
import { overlay } from './state.js';

/**
 * Opens the event stream, handles its events, and rereads the sessions on each connect.
 */
export function listenForChanges() {
  const events = new EventSource('/_/events');
  events.addEventListener('reload', onReload);
  events.addEventListener('comments', (event) => {
    if (event.data.trim() === overlay.statePath) refreshComments();
  });
  events.addEventListener('options', (event) => {
    applyOptions(JSON.parse(event.data));
  });
  events.addEventListener('session', refreshSessions);
  events.addEventListener('open', refreshSessions);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Reloads the page, or marks a reload to run once the note being typed is closed.
 */
function onReload() {
  if (overlay.typing) {
    overlay.reloadPending = true;
    return;
  }
  location.reload();
}

/**
 * Takes options saved in any tab and redraws the pins and panel.
 *
 * @param options - Every option after the change
 */
function applyOptions(options) {
  overlay.options = options;
  drawPins();
  refreshPanel();
}
