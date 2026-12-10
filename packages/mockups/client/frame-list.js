// ============================================================================
// Frame List
// ============================================================================
//
// The dropdown list of frames both headers open: frames under their section
// headings with open-comment counts, the current one marked.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { openCountOf } from './canvas.js';
import { closeDropdown, toggleDropdown } from './dropdown.js';

/**
 * Opens a list of frames under its button, or closes it when already open.
 *
 * @param button - The button that opens the list
 * @param list - The frame groups to show, the current frame's id, and what picking a frame does
 */
export function toggleFrameList(button, { groups, current, pick }) {
  const menu = toggleDropdown(button, {
    className: 'cv-frames-menu',
    html: listHtml(groups, current),
  });
  if (!menu) return;
  menu.onclick = (event) => {
    const item = event.target.closest('[data-frame]');
    if (!item) return;
    closeDropdown();
    pick(item.dataset.frame);
  };
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Builds the list: each group's heading and its frames.
 *
 * @param groups - The frame groups, each a section or null and its frames
 * @param current - The id of the frame to mark, or null
 * @returns The list's HTML
 */
function listHtml(groups, current) {
  if (!groups.some((group) => group.frames.length))
    return `<p class="cv-menu-empty">No frames yet</p>`;
  return groups.map((group) => groupHtml(group, current)).join('');
}

/**
 * Builds one section's heading and frame items.
 *
 * @param group - The section, or null for no heading, and its frames
 * @param current - The id of the frame to mark, or null
 * @returns The group's HTML
 */
function groupHtml({ section, frames }, current) {
  const heading = section
    ? `<p class="cv-menu-heading">${escapeHtml(section.title)}</p>`
    : '';
  const items = frames.map((frame) => itemHtml(frame, current)).join('');
  return `${heading}${items || '<p class="cv-menu-empty">No frames</p>'}`;
}

/**
 * Builds one frame's item, with its open count and a mark when it is current.
 *
 * @param frame - The frame
 * @param current - The id of the frame to mark, or null
 * @returns The item's HTML
 */
function itemHtml(frame, current) {
  const open = openCountOf(frame.id);
  return `
    <button data-item role="menuitem" data-frame="${escapeHtml(frame.id)}" aria-current="${frame.id === current}" title="${escapeHtml(frame.route ?? frame.title)}">
      <span class="cv-menu-label">${escapeHtml(frame.title)}</span>
      <span class="cv-count"${open ? '' : ' hidden'}>${open}</span>
    </button>`;
}
