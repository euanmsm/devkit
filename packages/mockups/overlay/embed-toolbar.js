// ============================================================================
// Embedded Toolbar
// ============================================================================
//
// The floating bar inside another app's dev server: Comments with the open
// count, the Claude session, + Comment, and the switch that moves the bar to
// the other edge.

import { countOpen } from './bar-buttons.js';
import { toggleToolbarSide } from './keys.js';
import { togglePanel } from './panel.js';
import { startPicking, stopPicking } from './pick.js';
import { overlay } from './state.js';

/**
 * Draws the toolbar into the overlay's root.
 *
 * @param root - The overlay's root element
 */
export function drawEmbeddedToolbar(root) {
  const bar = document.createElement('div');
  bar.className = 'mk-toolbar';
  bar.innerHTML = `
    <button data-act="panel">Comments <span class="mk-count">${countOpen()}</span></button>
    <button data-act="session" class="mk-session" hidden></button>
    <button data-act="pick" class="mk-comment-btn">+ Comment <kbd>C</kbd></button>
    <button data-act="side" class="mk-icon" title="Move to the other edge (M)">⇅</button>`;
  onClick(bar, 'panel', togglePanel);
  onClick(bar, 'pick', () =>
    overlay.picking ? stopPicking() : startPicking(),
  );
  onClick(bar, 'side', toggleToolbarSide);
  root.append(bar);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Runs a function when one of the bar's buttons is clicked.
 *
 * @param bar - The toolbar
 * @param act - The button's `data-act` value
 * @param run - What the click does
 */
function onClick(bar, act, run) {
  bar
    .querySelector(`[data-act="${act}"]`)
    ?.addEventListener('click', () => run());
}
