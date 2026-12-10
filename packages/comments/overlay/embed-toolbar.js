// ============================================================================
// Embedded Toolbar
// ============================================================================
//
// The floating bar inside another app's dev server: a grip to drag it by,
// Comments with the open count, the Claude session, + Comment, the menu that
// moves the bar to any edge, and the button that minimises it to a dot.

import { minimiseBar, showBar, toggleSideMenu, wireBar } from './bar.js';
import { countOpen, miniLabel } from './chrome.js';
import { ICONS } from './icons.js';
import { togglePanel } from './panel.js';
import { startPicking, stopPicking } from './pick.js';
import { overlay } from './shared.js';

/**
 * Draws the toolbar and its minimised dot into the overlay's root.
 *
 * @param root - The overlay's root element
 */
export function drawEmbeddedToolbar(root) {
  const open = countOpen();
  const bar = document.createElement('div');
  bar.className = 'mk-toolbar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Comments');
  bar.innerHTML = `
    <span class="mk-grip" title="Drag to move the bar">${ICONS.grip}</span>
    <button data-act="panel" title="Comments">${ICONS.comments}<span class="mk-label">Comments</span> <span class="mk-count">${open}</span></button>
    <button data-act="session" class="mk-session" hidden></button>
    <button data-act="pick" class="mk-comment-btn" title="Comment (C)">${ICONS.plus}<span class="mk-label">Comment</span> <kbd>C</kbd></button>
    <span class="mk-sep"></span>
    <button data-act="side" class="mk-icon" aria-haspopup="menu" aria-label="Move the bar" title="Move the bar (M)">${ICONS.dock}</button>
    <button data-act="minimise" class="mk-icon" aria-label="Minimise the bar" title="Minimise">${ICONS.minimise}</button>`;
  const dot = document.createElement('button');
  dot.className = 'mk-mini';
  dot.title = 'Show the comment bar';
  dot.innerHTML = `${ICONS.comments}<span class="mk-count"${open ? '' : ' hidden'}>${open}</span>`;
  dot.setAttribute('aria-label', miniLabel(open));
  onClick(bar, 'panel', togglePanel);
  onClick(bar, 'pick', () =>
    overlay.picking ? stopPicking() : startPicking(),
  );
  onClick(bar, 'side', () =>
    toggleSideMenu(bar.querySelector('[data-act="side"]')),
  );
  onClick(bar, 'minimise', minimiseBar);
  wireBar(bar, dot);
  showBar(overlay.options);
  root.append(bar, dot);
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
