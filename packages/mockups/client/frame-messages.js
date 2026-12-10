// ============================================================================
// Frame Messages
// ============================================================================
//
// The postMessage link between this page and the overlays in its frames:
// each frame's messages go to the handler it was watched with.

/**
 * Sends a frame's messages to a handler, until the frame is forgotten.
 *
 * @param iframe - The frame's iframe
 * @param handler - Called with each message the frame posts
 */
export function watchFrame(iframe, handler) {
  listenOnce();
  watched.set(iframe, handler);
}

/**
 * Stops handling a frame's messages.
 *
 * @param iframe - The frame's iframe
 */
export function forgetFrame(iframe) {
  watched.delete(iframe);
}

/**
 * Posts a message to one frame.
 *
 * @param iframe - The frame's iframe
 * @param message - The message
 */
export function tellFrame(iframe, message) {
  iframe.contentWindow?.postMessage(message, location.origin);
}

/**
 * Posts a message to every watched frame.
 *
 * @param message - The message
 */
export function tellEveryFrame(message) {
  for (const iframe of watched.keys()) tellFrame(iframe, message);
}

// ---- Helpers ----------------------------------------------------------------

const watched = new Map();
let listening = false;

/**
 * Starts the one window listener every frame's messages arrive on.
 */
function listenOnce() {
  if (listening) return;
  listening = true;
  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin) return;
    for (const [iframe, handler] of watched) {
      if (iframe.contentWindow === event.source) handler(event.data ?? {});
    }
  });
}
