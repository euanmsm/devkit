// ============================================================================
// Comment Overlay Loader
// ============================================================================
//
// Loads the overlay's modules into a state, and does nothing inside an iframe
// such as an index thumbnail. Works as a classic or a module script.

if (window.self === window.top) import('/_/overlay/start.js');
