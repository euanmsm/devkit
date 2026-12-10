// ============================================================================
// Section Menu
// ============================================================================
//
// Full screen's list of the board's sections with their frame counts. Picking
// one opens its first frame.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { groupFrames, groupOfFrame } from './board-order.js';
import { canvas } from './canvas.js';
import { closeDropdown, toggleDropdown } from './dropdown.js';
import { openFullScreen } from './full-screen.js';

/**
 * Opens the section menu under its button, or closes it when already open.
 *
 * @param button - The header's section button
 */
export function toggleSectionMenu(button) {
  const menu = toggleDropdown(button, {
    className: 'cv-section-menu',
    html: sectionMenuHtml(),
  });
  if (!menu) return;
  menu.onclick = (event) => {
    const item = event.target.closest('[data-first]');
    if (!item) return;
    closeDropdown();
    openFullScreen(item.dataset.first);
  };
}

/**
 * Names a frame group the way the section menu and its button do.
 *
 * @param group - The section, or null for frames outside any section
 * @returns The section's title, or "No section"
 */
export function sectionName({ section }) {
  return section?.title ?? 'No section';
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds the menu: one item per section, the full screen frame's section marked.
 *
 * @returns The menu's HTML
 */
function sectionMenuHtml() {
  const current = groupOfFrame(canvas.board, canvas.fullScreen);
  return groupFrames(canvas.board)
    .map((group) => itemHtml(group, group.section === current?.section))
    .join('');
}

/**
 * Builds one section's item, with its frame count, disabled when it has no frames.
 *
 * @param group - The section and its frames
 * @param isCurrent - Whether the full screen frame sits in it
 * @returns The item's HTML
 */
function itemHtml(group, isCurrent) {
  const first = group.frames[0]?.id;
  const count = group.frames.length;
  return `
    <button role="menuitem" aria-current="${isCurrent}" ${first ? `data-item data-first="${escapeHtml(first)}"` : 'disabled'}>
      <span class="cv-menu-label">${escapeHtml(sectionName(group))}</span>
      <span class="cv-menu-meta">${count} ${count === 1 ? 'frame' : 'frames'}</span>
    </button>`;
}
