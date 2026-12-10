// ============================================================================
// Frame Scroll
// ============================================================================
//
// Scrolls the page of a frame that is not entered, for a wheel over it: the
// canvas catches the wheel and the frame's overlay scrolls its page.

import { tellFrame } from './frame-messages.js';

/**
 * Sends a wheel's scroll to the frame under it, when it landed on a frame's page.
 *
 * @param event - The wheel event on the canvas
 * @param scroll - The distance to scroll in pixels, `{ dx, dy }`
 */
export function scrollFrameUnder(event, scroll) {
  if (event.target.dataset?.kind !== 'frame') return;
  sendScroll(event.target, event, scroll);
}

/**
 * Sends a trackpad pan to a frame, whose overlay scrolls its page or sends the pan back up.
 *
 * @param frame - The frame's element
 * @param event - The wheel event on the canvas
 * @param pan - The distance in pixels, `{ dx, dy }`
 */
export function scrollFrameOrPan(frame, event, { dx, dy }) {
  sendScroll(frame, event, { dx, dy, orPan: true });
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Posts a scroll to a frame's overlay, with the wheel's point inside the frame.
 *
 * @param frame - The frame's element
 * @param event - The wheel event on the canvas
 * @param scroll - The distance in pixels, and whether a page that can't scroll pans the canvas
 */
function sendScroll(frame, event, { dx, dy, orPan = false }) {
  const iframe = frame.querySelector('iframe');
  if (!iframe) return;
  const box = iframe.getBoundingClientRect();
  const scale = box.width / (iframe.clientWidth || box.width || 1);
  tellFrame(iframe, {
    type: 'scroll-by',
    dx,
    dy,
    orPan,
    x: (event.clientX - box.left) / scale,
    y: (event.clientY - box.top) / scale,
  });
}
