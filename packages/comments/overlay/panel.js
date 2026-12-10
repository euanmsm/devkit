// ============================================================================
// Comments Panel
// ============================================================================
//
// The side panel listing this address's comments, with a Show resolved toggle
// and a section for comments whose element can't be found.

import { changeOptions } from './api.js';
import { escapeHtml } from './escape-html.js';
import { drawPins } from './pins.js';
import { closePopovers } from './popovers.js';
import { overlay } from './shared.js';
import { findTarget } from './target.js';
import { openThread } from './thread.js';
import { timeAgo } from './time-ago.js';

/**
 * Opens the panel, or closes it when it is already open.
 */
export function togglePanel() {
  if (overlay.root.querySelector('.mk-panel')) {
    closePopovers();
    return;
  }
  openPanel();
}

/**
 * Opens the panel listing every comment at this address.
 */
export function openPanel() {
  closePopovers();
  const panel = document.createElement('aside');
  panel.className = 'mk-panel';
  panel.innerHTML = panelHtml();
  panel.querySelector('[data-act="close"]').onclick = closePopovers;
  panel.querySelector('[data-act="resolved"]').onclick = toggleResolved;
  panel.querySelectorAll('li[data-id]').forEach((row) => {
    row.onclick = () => showComment(row.dataset.id);
  });
  overlay.root.append(panel);
}

/**
 * Redraws the panel when it is open.
 */
export function refreshPanel() {
  if (overlay.root.querySelector('.mk-panel')) openPanel();
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds the panel's HTML: header, filter, the placed comments, then the detached ones.
 *
 * @returns The panel's inner HTML
 */
function panelHtml() {
  const shown = overlay.comments.filter(
    (c) => c.status === 'open' || overlay.options.showResolved,
  );
  const placed = shown.filter((c) => findTarget(c));
  const detached = shown.filter((c) => !findTarget(c));
  const detachedRows = detached.length
    ? `<li class="mk-panel-section">Can't find these elements</li>${detached.map(detachedRow).join('')}`
    : '';
  const empty = shown.length
    ? ''
    : `<li class="mk-panel-empty">No comments on this ${overlay.noun}.</li>`;
  return `
    <div class="mk-panel-head"><div><h2>Comments on this ${overlay.noun}</h2><code class="mk-meta">${escapeHtml(overlay.address)}</code></div><button class="mk-btn" data-act="close">Close</button></div>
    <div class="mk-panel-filters">
      <button class="mk-chip" data-act="resolved" aria-pressed="${overlay.options.showResolved}">Show resolved</button>
    </div>
    <ul class="mk-panel-list">${placed.map(placedRow).join('')}${detachedRows}${empty}</ul>
    <div class="mk-panel-foot">Ask Claude to pick up comments. It runs <code>${escapeHtml(overlay.listCommand)}</code>.</div>`;
}

/**
 * Builds the row for a comment whose element is on the page.
 *
 * @param comment - The comment
 * @returns The row's HTML
 */
function placedRow(comment) {
  const label = comment.status === 'open' ? 'Open' : 'Resolved';
  const resolution = comment.resolution
    ? `<span class="mk-meta">Claude: ${escapeHtml(comment.resolution)}</span>`
    : '';
  return `
    <li class="${comment.status}" data-id="${escapeHtml(comment.id)}">
      ${rowHead(comment, comment.status, label)}
      <span>${escapeHtml(comment.note)}</span>
      ${resolution}
    </li>`;
}

/**
 * Builds the row for a comment whose element can't be found.
 *
 * @param comment - The comment
 * @returns The row's HTML
 */
function detachedRow(comment) {
  return `
    <li class="detached">
      ${rowHead(comment, 'detached', 'Element gone')}
      <span>${escapeHtml(comment.note)}</span>
      <span class="mk-meta">Was on <code class="mk-code">${escapeHtml(comment.selector)}</code> "${escapeHtml(comment.text)}"</span>
    </li>`;
}

/**
 * Builds a row's first line: number, badge and age.
 *
 * @param comment - The comment
 * @param badge - The badge's style: open, resolved or detached
 * @param label - The badge's words
 * @returns The line's HTML
 */
function rowHead(comment, badge, label) {
  const number = overlay.comments.indexOf(comment) + 1;
  return `<span class="mk-row"><span class="mk-num">${number}</span><span class="mk-badge ${badge}">${label}</span><span class="mk-meta">${timeAgo(comment.created)}</span></span>`;
}

/**
 * Scrolls a comment's element into view and opens its thread.
 *
 * @param id - The comment's id
 */
function showComment(id) {
  const comment = overlay.comments.find((c) => c.id === id);
  const target = comment && findTarget(comment);
  if (!target) return;
  target.scrollIntoView({ block: 'nearest' });
  openThread(comment);
}

/**
 * Shows or hides resolved comments, in the panel and as pins, and saves the choice.
 *
 * @returns Nothing useful once the choice is saved
 */
function toggleResolved() {
  const showResolved = !overlay.options.showResolved;
  overlay.options = { ...overlay.options, showResolved };
  drawPins();
  openPanel();
  return changeOptions({ showResolved });
}
