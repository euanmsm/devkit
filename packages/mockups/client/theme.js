// ============================================================================
// Theme
// ============================================================================
//
// Light or dark for the whole app and every frame in it, kept in the saved
// options. The server pins each page to the saved theme as it serves it.

import { changeOptions } from '/_/overlay/api.js';
import { tellEveryFrame } from './frame-messages.js';

/**
 * Switches between light and dark everywhere, and saves the choice.
 */
export function toggleTheme() {
  const theme = currentTheme() === 'dark' ? 'light' : 'dark';
  showTheme(theme);
  changeOptions({ theme });
}

/**
 * Shows a theme on the page and in every frame, when it differs from the one showing.
 *
 * @param theme - "light", "dark" or "system"
 */
export function showTheme(theme) {
  const root = document.documentElement;
  if ((root.dataset.theme ?? 'system') === theme) return;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  tellEveryFrame({ type: 'theme', theme: currentTheme() });
}

/**
 * Reads the theme showing now.
 *
 * @returns "light" or "dark"
 */
export function currentTheme() {
  const pinned = document.documentElement.dataset.theme;
  if (pinned) return pinned;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
