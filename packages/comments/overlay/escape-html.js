// ============================================================================
// Escape HTML
// ============================================================================
//
// Makes text safe to put inside the overlay's HTML strings.

/**
 * Escapes the characters HTML treats as markup.
 *
 * @param text - Any text
 * @returns The text with &, <, >, " and ' escaped
 */
export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

// ---- Helpers ----------------------------------------------------------------

const ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
