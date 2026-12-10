// ============================================================================
// Server Events
// ============================================================================
//
// The page's one stream of server events, passed on to every frame's overlay.
// Frames share it, so a board of many frames holds one connection open.

import { tellEveryFrame } from './frame-messages.js';

/**
 * Opens the event stream, once, and starts passing its events on to the frames.
 *
 * @returns The event stream
 */
export function serverEvents() {
  if (stream) return stream;
  stream = new EventSource('/_/events');
  for (const name of RELAYED) {
    stream.addEventListener(name, (event) =>
      tellEveryFrame({ type: 'server-event', name, data: event.data ?? '' }),
    );
  }
  return stream;
}

// ---- Helpers ----------------------------------------------------------------

const RELAYED = ['reload', 'comments', 'options', 'session', 'open'];
let stream = null;
