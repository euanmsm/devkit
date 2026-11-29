// ============================================================================
// Overlay Toolbar
// ============================================================================
//
// The floating bar at the bottom or top of every state: a link to the index,
// the mockup and state pickers with their lists, comments, session, + Comment,
// theme, and the switch that moves the bar to the other side.

import { countOpen } from './bar-buttons.js';
import { escapeHtml } from './escape-html.js';
import { toggleTheme, toggleToolbarSide } from './keys.js';
import { togglePanel } from './panel.js';
import { startPicking, stopPicking } from './pick.js';
import { closePopovers } from './popovers.js';
import { overlay } from './state.js';

/**
 * Draws the toolbar into the overlay's root.
 */
export function drawToolbar() {
  const { page, pageIndex, stateIndex } = currentPosition();
  const pageCount = Math.max(overlay.mockups.length, 1);
  const bar = document.createElement('div');
  bar.className = 'mk-toolbar';
  bar.innerHTML = `
    <a class="mk-icon" href="/" title="All mockups">☰</a>
    <span class="mk-sep"></span>
    ${pickerHtml({ kind: 'page', label: 'Mockup', value: page.path, position: `${pageIndex + 1}/${pageCount}` })}
    <span class="mk-sep"></span>
    ${pickerHtml({ kind: 'state', label: 'State', value: page.states[stateIndex].name, position: `${stateIndex + 1}/${page.states.length}` })}
    <span class="mk-sep"></span>
    <button data-act="panel">Comments <span class="mk-count">${countOpen()}</span></button>
    <button data-act="session" class="mk-session" hidden></button>
    <button data-act="pick" class="mk-comment-btn">+ Comment <kbd>C</kbd></button>
    <button data-act="theme" class="mk-icon" title="Light or dark (T)">◐</button>
    <button data-act="side" class="mk-icon" title="Move to the other edge (M)">⇅</button>`;
  bar.querySelector('[data-step="page-1"]').onclick = () => stepPage(-1);
  bar.querySelector('[data-step="page+1"]').onclick = () => stepPage(1);
  bar.querySelector('[data-step="state-1"]').onclick = () => stepState(-1);
  bar.querySelector('[data-step="state+1"]').onclick = () => stepState(1);
  bar.querySelector('[data-open="page"]').onclick = () => openPicker('page');
  bar.querySelector('[data-open="state"]').onclick = () => openPicker('state');
  bar.querySelector('[data-act="panel"]').onclick = togglePanel;
  bar.querySelector('[data-act="pick"]').onclick = () =>
    overlay.picking ? stopPicking() : startPicking();
  bar.querySelector('[data-act="theme"]').onclick = toggleTheme;
  bar.querySelector('[data-act="side"]').onclick = toggleToolbarSide;
  overlay.root.append(bar);
}

/**
 * Opens the first state of the page before or after this one, wrapping round.
 *
 * @param offset - -1 for the page before, 1 for the page after
 */
export function stepPage(offset) {
  const pages = overlay.mockups;
  if (!pages.length) return;
  const { pageIndex } = currentPosition();
  const next = pages[(pageIndex + offset + pages.length) % pages.length];
  location.assign(next.states[0].path);
}

/**
 * Opens the state before or after this one on the same page, wrapping round.
 *
 * @param offset - -1 for the state before, 1 for the state after
 */
export function stepState(offset) {
  const { page, stateIndex } = currentPosition();
  const states = page.states;
  location.assign(
    states[(stateIndex + offset + states.length) % states.length].path,
  );
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Finds this state's page and positions in the mockup list.
 *
 * @returns The page, its index, and the state's index within it
 */
function currentPosition() {
  const pageIndex = overlay.mockups.findIndex((p) =>
    p.states.some((s) => s.path === overlay.statePath),
  );
  if (pageIndex < 0)
    return { page: pageOfUnlistedState(), pageIndex: 0, stateIndex: 0 };
  const page = overlay.mockups[pageIndex];
  const stateIndex = page.states.findIndex((s) => s.path === overlay.statePath);
  return { page, pageIndex, stateIndex };
}

/**
 * Builds a page holding only this state, for a state missing from the list.
 *
 * @returns A page in the mockups API's shape
 */
function pageOfUnlistedState() {
  const cut = overlay.statePath.lastIndexOf('/');
  const name = overlay.statePath.slice(cut + 1);
  return {
    path: overlay.statePath.slice(0, cut),
    states: [{ name, path: overlay.statePath }],
  };
}

/**
 * Builds a fixed-width picker: back arrow, the current choice, forward arrow.
 *
 * @param picker - Its kind ("page" or "state"), label, current value and position such as "2/5"
 * @returns The picker's HTML
 */
function pickerHtml({ kind, label, value, position }) {
  const noun = label.toLowerCase();
  const [back, forward] = kind === 'page' ? ['↑', '↓'] : ['←', '→'];
  return `
    <span class="mk-picker mk-picker-${kind}">
      <button class="mk-icon" data-step="${kind}-1" title="Previous ${noun} (${back})">‹</button>
      <button class="mk-picker-value" data-open="${kind}" title="Choose a ${noun}">
        <small>${label} · ${position}</small><span>${escapeHtml(value)}</span>
      </button>
      <button class="mk-icon" data-step="${kind}+1" title="Next ${noun} (${forward})">›</button>
    </span>`;
}

/**
 * Opens the list of pages or states beside its picker, above it when the bar is
 * at the bottom and below it when the bar is at the top, or closes it when already open.
 *
 * @param kind - "page" or "state"
 */
function openPicker(kind) {
  const existing = overlay.root.querySelector('.mk-menu');
  closePopovers();
  if (existing?.dataset.kind === kind) return;
  const menu = document.createElement('div');
  menu.className = 'mk-menu';
  menu.dataset.kind = kind;
  menu.innerHTML = pickerItems(kind)
    .map(
      (item) =>
        `<a href="${escapeHtml(item.path)}" aria-current="${item.current}"><span>${escapeHtml(item.label)}</span><small>${item.meta}</small></a>`,
    )
    .join('');
  const anchor = overlay.root
    .querySelector(`.mk-picker-${kind}`)
    .getBoundingClientRect();
  menu.style.left = `${anchor.left}px`;
  menu.style.width = `${anchor.width}px`;
  if (document.documentElement.dataset.mkBar === 'top') {
    menu.style.top = `${anchor.bottom + 8}px`;
  } else {
    menu.style.bottom = `${window.innerHeight - anchor.top + 8}px`;
  }
  overlay.root.append(menu);
}

/**
 * Lists the choices a picker offers.
 *
 * @param kind - "page" or "state"
 * @returns Each choice's label, count, address and whether it is the current one
 */
function pickerItems(kind) {
  const { page } = currentPosition();
  if (kind === 'page') {
    return overlay.mockups.map((p) => ({
      label: p.path,
      meta: String(p.states.length),
      path: p.states[0].path,
      current: p.path === page.path,
    }));
  }
  return page.states.map((s) => ({
    label: s.name,
    meta: s.open ? String(s.open) : '',
    path: s.path,
    current: s.path === overlay.statePath,
  }));
}
