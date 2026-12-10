// ============================================================================
// Icons
// ============================================================================
//
// The 16px line icons the board and index chrome use, drawn in currentColor.

/** Each icon's SVG markup by name. */
export const ICONS = {
  back: svg('<path d="M9.5 3.5 5 8l4.5 4.5"/>'),
  next: svg('<path d="M6.5 3.5 11 8l-4.5 4.5"/>'),
  chevron: svg('<path d="m4.5 6.5 3.5 3.5 3.5-3.5"/>'),
  frames: svg(
    '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
  ),
  minus: svg('<path d="M3.5 8h9"/>'),
  plus: svg('<path d="M3.5 8h9M8 3.5v9"/>'),
  fit: svg(
    '<path d="M2.5 6V3.5a1 1 0 0 1 1-1H6M10 2.5h2.5a1 1 0 0 1 1 1V6M13.5 10v2.5a1 1 0 0 1-1 1H10M6 13.5H3.5a1 1 0 0 1-1-1V10"/>',
  ),
  comment: svg(
    '<path d="M2.5 4a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 13.5 4v5.5A1.5 1.5 0 0 1 12 11H7l-3 2.5V11a1.5 1.5 0 0 1-1.5-1.5Z"/>',
  ),
  theme: svg(
    '<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5a5.5 5.5 0 0 0 0 11Z" fill="currentColor"/>',
  ),
  close: svg('<path d="m4 4 8 8M12 4l-8 8"/>'),
  trash: svg('<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 9h6l.5-9"/>'),
  dock: svg(
    '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M5 10.5h6"/>',
  ),
  info: svg('<circle cx="8" cy="8" r="5.5"/><path d="M8 7.5v3M8 5.25v.01"/>'),
  mouse: svg(
    '<rect x="4" y="2" width="8" height="12" rx="4"/><path d="M8 4.5v2"/>',
  ),
  trackpad: svg(
    '<rect x="2" y="3" width="12" height="10" rx="2"/><path d="M2 10h12M8 10v3"/>',
  ),
  session: svg(
    '<path d="M6 2.5v3M10 2.5v3M4.5 5.5h7V8a3.5 3.5 0 0 1-7 0ZM8 11.5v2"/>',
  ),
};

// ---- Helpers ----------------------------------------------------------------

/**
 * Wraps an icon's shapes in a 16px stroked SVG.
 *
 * @param shapes - The icon's paths and shapes
 * @returns The SVG markup
 */
function svg(shapes) {
  return `<svg class="cv-svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;
}
