// ============================================================================
// Overlay Fit Size
// ============================================================================
//
// Shrinks a `fit` frame's page to its content and tells the canvas the
// content's size now and whenever it changes.

import { tellCanvas } from './chrome.js';

/**
 * Lets the page take only the size its content needs, and reports that size to the canvas.
 */
export function fitToContent() {
  const root = document.documentElement;
  root.style.width = 'max-content';
  for (const el of [root, document.body]) el.style.height = 'auto';
  reportSize();
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Tells the canvas the content's size now and whenever it changes.
 */
function reportSize() {
  let last = { width: 0, height: 0 };
  let queued = false;
  const report = () => {
    queued = false;
    const next = measureContent();
    if (next.width === last.width && next.height === last.height) return;
    last = next;
    tellCanvas({ type: 'size', ...next });
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    setTimeout(report, 50);
  };
  const observer = new ResizeObserver(schedule);
  observer.observe(document.documentElement);
  observer.observe(document.body);
  window.addEventListener('load', schedule);
  report();
}

/**
 * Measures the content of a page shrunk to fit it.
 *
 * @returns The width and height in pixels
 */
function measureContent() {
  return {
    width: Math.ceil(document.documentElement.getBoundingClientRect().width),
    height: Math.ceil(document.body.getBoundingClientRect().height),
  };
}
