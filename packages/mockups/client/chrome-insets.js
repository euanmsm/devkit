// ============================================================================
// Chrome Insets
// ============================================================================
//
// How far the header and the toolbar reach in from each window edge, for
// fitting things into the part of the canvas they leave free.

/**
 * Measures how much of each window edge the header and the toolbar cover.
 *
 * @param size - The window's width and height
 * @returns The covered depth in pixels from the left, right, top and bottom
 */
export function chromeInsets(size) {
  const insets = { left: 0, right: 0, top: headerInset(), bottom: 0 };
  const toolbar = document.querySelector('.cv-controls');
  const rect = toolbar?.getBoundingClientRect();
  if (!rect?.width) return insets;
  const side = document.documentElement.dataset.toolbar ?? 'bottom';
  const depth = {
    left: rect.right,
    right: size.width - rect.left,
    top: rect.bottom,
    bottom: size.height - rect.top,
  }[side];
  insets[side] = Math.max(insets[side], depth);
  return insets;
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Measures how much of the window's top edge the header covers.
 *
 * @returns The covered height in pixels, zero when the header is hidden
 */
function headerInset() {
  const rect = document.querySelector('.cv-header')?.getBoundingClientRect();
  return rect?.height ? rect.bottom : 0;
}
