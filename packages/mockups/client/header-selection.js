// ============================================================================
// Header Selection
// ============================================================================
//
// The header's right end naming the selected item, with what can be done to
// it: open a frame full screen or delete it.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { canvas, findFrame } from './canvas.js';
import { openFullScreen } from './full-screen.js';
import { deleteSelected } from './removal.js';

/**
 * Shows the selected item in the header, or hides the spot when nothing is selected.
 */
export function drawHeaderSelection() {
  const spot = document.querySelector('.cv-header-selection');
  const item = canvas.selected;
  const name = item && nameOf(item);
  spot.hidden = !name;
  if (!name) return;
  spot.innerHTML = `
    <span class="cv-header-kind">${item.kind}</span>
    <span class="cv-header-name">${escapeHtml(name)}</span>
    ${item.kind === 'frame' ? button('open', 'Open', '↵') : ''}
    ${button('delete', 'Delete', '⌫')}`;
  spot
    .querySelector('[data-act="open"]')
    ?.addEventListener('click', () => openFullScreen(item.id));
  spot
    .querySelector('[data-act="delete"]')
    .addEventListener('click', deleteSelected);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Names the selected item.
 *
 * @param item - The item's kind and id
 * @returns Its title, or null when it is gone
 */
function nameOf({ kind, id }) {
  const found =
    kind === 'frame'
      ? findFrame(id)
      : canvas.board.sections.find((section) => section.id === id);
  return found?.title ?? null;
}

/**
 * Builds one of the header's selection buttons.
 *
 * @param act - The button's `data-act`
 * @param label - Its words
 * @param key - The key that does the same
 * @returns The button's HTML
 */
function button(act, label, key) {
  return `<button class="cv-text-btn cv-header-act" data-act="${act}">${label}<kbd class="mk-kbd__kbd">${key}</kbd></button>`;
}
