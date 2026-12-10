// ============================================================================
// Comment Overlay Loader
// ============================================================================
//
// Starts the overlay's modules in a board frame once the page is parsed.
// Works as a classic or a module script.

import('/_/overlay/start.js').then(({ startOverlay }) => startOverlay());
