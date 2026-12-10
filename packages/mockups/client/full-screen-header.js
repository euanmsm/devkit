// ============================================================================
// Full Screen Header
// ============================================================================
//
// The bar across the top of full screen: back to the canvas, the board, the
// section and frame menus, stepping, the frame's route and description, and
// the comment, theme and session buttons.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { framesInOrder, groupOfFrame } from './board-order.js';
import { canvas, findFrame, openCountOf } from './canvas.js';
import { toggleDropdown } from './dropdown.js';
import { toggleFrameList } from './frame-list.js';
import {
  closeFullScreen,
  openFullScreen,
  stepFullScreen,
} from './full-screen.js';
import { sectionName, toggleSectionMenu } from './section-menu.js';

/**
 * Wires the header's buttons.
 */
export function listenToFullScreenHeader() {
  const header = fullHeader();
  header.querySelector('[data-act="back"]').onclick = closeFullScreen;
  header.querySelector('[data-act="previous"]').onclick = () =>
    stepFullScreen(-1);
  header.querySelector('[data-act="next"]').onclick = () => stepFullScreen(1);
  header.querySelector('[data-full="section"]').onclick = (event) =>
    toggleSectionMenu(event.currentTarget);
  header.querySelector('[data-full="frame"]').onclick =
    toggleFullScreenFramesMenu;
  header.querySelector('[data-full="notes"]').onclick = toggleNotes;
}

/**
 * Fills the header for the frame showing full screen.
 *
 * @param id - The frame's id
 */
export function drawFullScreenHeader(id) {
  const frame = findFrame(id);
  const frames = framesInOrder(canvas.board);
  const header = fullHeader();
  setText(header, '.cv-full-board', canvas.board.title);
  setText(
    header,
    '.cv-full-section',
    sectionName(groupOfFrame(canvas.board, id)),
  );
  setText(header, '.cv-full-frame', frame.title);
  setText(
    header,
    '.cv-full-position',
    `${frames.indexOf(frame) + 1} of ${frames.length}`,
  );
  setText(header, '.cv-full-route', frame.route ?? '');
  setText(header, '.cv-full-desc', frame.description ?? '');
  header.querySelector('[data-full="notes"]').hidden = !frame.notes;
  showFullScreenCount(openCountOf(id));
}

/**
 * Shows the frame's open comment count on the frame menu and comment buttons.
 *
 * @param open - The count
 */
export function showFullScreenCount(open) {
  for (const count of fullHeader().querySelectorAll('.cv-count')) {
    count.textContent = String(open);
    count.hidden = !open;
  }
  fullHeader()
    .querySelector('[data-act="comment"]')
    .setAttribute('aria-label', open ? `Comment, ${open} open` : 'Comment');
}

/**
 * Opens the menu of the frames in the full screen frame's section, or closes it.
 */
export function toggleFullScreenFramesMenu() {
  const group = groupOfFrame(canvas.board, canvas.fullScreen);
  if (!group) return;
  toggleFrameList(fullHeader().querySelector('[data-full="frame"]'), {
    groups: [{ section: null, frames: group.frames }],
    current: canvas.fullScreen,
    pick: openFullScreen,
  });
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Finds the full screen header.
 *
 * @returns The header element
 */
function fullHeader() {
  return document.querySelector('.cv-full-header');
}

/**
 * Sets one header element's text, and its title to the same for when it is cut short.
 *
 * @param header - The header
 * @param selector - The element's selector
 * @param text - The text
 */
function setText(header, selector, text) {
  const element = header.querySelector(selector);
  element.textContent = text;
  element.title = text;
}

/**
 * Opens the frame's notes under their button, or closes them when open.
 *
 * @param event - The click on the notes button
 */
function toggleNotes(event) {
  const frame = findFrame(canvas.fullScreen);
  toggleDropdown(event.currentTarget, {
    className: 'cv-notes-menu',
    html: `<p class="cv-menu-heading">Notes</p><p class="cv-notes-text">${escapeHtml(frame?.notes ?? '')}</p>`,
  });
}
