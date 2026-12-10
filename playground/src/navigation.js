// A tiny client-side router: links push a path and tell the app to redraw.

import { useSyncExternalStore } from 'react';

const NAVIGATE = 'playground:navigate';

/**
 * Moves to a path without reloading the page.
 *
 * @param path - The path, such as `/classes/9-maths`
 */
export function navigate(path) {
  history.pushState(null, '', path);
  window.dispatchEvent(new Event(NAVIGATE));
}

/**
 * The current path, redrawing on every move.
 *
 * @returns The path, such as `/home`
 */
export function usePathname() {
  return useSyncExternalStore(subscribe, () => location.pathname);
}

function subscribe(onChange) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATE, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATE, onChange);
  };
}
