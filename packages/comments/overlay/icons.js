// ============================================================================
// Overlay Icons
// ============================================================================
//
// The small line icons on the embedded bar and its minimised dot, drawn in
// the current text colour. The bar shows them in place of its labels when it
// stands on the left or right edge.

/** Each icon's SVG, keyed by name. */
export const ICONS = {
  comments: svg(
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3A2.5 2.5 0 0 1 4 10.5z"/>',
  ),
  plus: svg('<path d="M10 4v12M4 10h12"/>'),
  plug: svg('<path d="M7 3v4M13 3v4M5 7h10v3a5 5 0 0 1-10 0zM10 15v2"/>'),
  dock: svg(
    '<rect x="3" y="3" width="14" height="14" rx="2.5"/><path d="M6.5 13.5h7"/>',
  ),
  minimise: svg('<path d="M5 15h10M12 6l-5 5M7 7v4h4"/>'),
  grip: svg(
    '<circle cx="8" cy="6" r=".9"/><circle cx="12" cy="6" r=".9"/><circle cx="8" cy="10" r=".9"/><circle cx="12" cy="10" r=".9"/><circle cx="8" cy="14" r=".9"/><circle cx="12" cy="14" r=".9"/>',
  ),
};

// ---- Helpers ----------------------------------------------------------------

/**
 * Wraps an icon's paths in a 20 by 20 SVG, hidden from screen readers.
 *
 * @param paths - The icon's SVG elements
 * @returns The SVG's HTML
 */
function svg(paths) {
  return `<svg class="mk-svg" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
