// ============================================================================
// Follow Pages
// ============================================================================
//
// Tells its caller the path every time the page moves: on `popstate`, on any
// custom event the app names, and on every `history.pushState` and
// `replaceState`, which it wraps once so most routers need no setup.

/** The event the wrapped `history` methods fire on `window`. */
export const NAVIGATE_EVENT = 'comments:navigate';

/**
 * Runs a callback with the current path now and after every page move.
 *
 * @param setup - The callback, run with the path; the app's own navigation event names; and the window, when not the global one
 * @returns A function that stops following
 */
export function followPages({ onChange, navigationEvents = [], win = window }) {
  wrapHistory(win);
  const follow = () => onChange(win.location.pathname);
  const events = ['popstate', NAVIGATE_EVENT, ...navigationEvents];
  for (const name of events) win.addEventListener(name, follow);
  follow();
  return () => {
    for (const name of events) win.removeEventListener(name, follow);
  };
}

// ---- Helpers ----------------------------------------------------------------

const WRAPPED = Symbol.for('@euanmsm/comments/history-wrapped');

/**
 * Wraps `history.pushState` and `replaceState` so each fires the navigate event, once per window.
 *
 * @param win - The window
 */
function wrapHistory(win) {
  const { history } = win;
  if (history[WRAPPED]) return;
  history[WRAPPED] = true;
  for (const method of ['pushState', 'replaceState']) {
    const original = history[method];
    history[method] = function (...args) {
      const result = original.apply(this, args);
      win.dispatchEvent(new Event(NAVIGATE_EVENT));
      return result;
    };
  }
}
