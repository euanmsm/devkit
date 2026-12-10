// ============================================================================
// Board Render
// ============================================================================
//
// Draws the open board onto the canvas and lays it out again whenever a frame
// reports a size or the board changes.

import { placeBoardNotes } from './board-notes.js';
import { canvas, openCountOf } from './canvas.js';
import { watchCanvasFrame } from './frame-link.js';
import { drawHeader } from './header.js';
import { layoutBoard } from './layout.js';
import { drawScene, placeScene } from './scene.js';
import {
  measureLabelRooms,
  measureNotesRooms,
  showFrameCount,
} from './scene-frames.js';
import { showSelection } from './selection.js';

/**
 * Draws the whole board, keeping loaded frames, then lays it out.
 */
export function renderBoard() {
  frameElements = drawScene(canvas.world, canvas.board, {
    onFrame: watchCanvasFrame,
  });
  dropSelectionIfGone();
  drawHeader();
  placeBoard();
}

/**
 * Lays the board out again and moves everything to its place.
 */
export function placeBoard() {
  canvas.layout = layoutBoard(canvas.board, canvas.sizes, rooms);
  placeScene(canvas.world, canvas.layout);
  if (roomsChanged()) {
    placeBoard();
    return;
  }
  placeBoardNotes();
  showCounts();
  showSelection();
}

/**
 * Shows every frame's open comment count on its label and in the open frames menu.
 */
export function showCounts() {
  for (const [id, el] of frameElements) showFrameCount(el, openCountOf(id));
  for (const row of document.querySelectorAll('.cv-frames-menu [data-frame]')) {
    const count = row.querySelector('.cv-count');
    const open = openCountOf(row.dataset.frame);
    count.textContent = String(open);
    count.hidden = !open;
  }
}

// ---- Helpers ----------------------------------------------------------------

const LISTS = { frame: 'frames', section: 'sections' };
let frameElements = new Map();
let rooms = { labels: new Map(), notes: new Map() };

/**
 * Clears the selection when its item has left the board.
 */
function dropSelectionIfGone() {
  const item = canvas.selected;
  if (!item) return;
  const items = canvas.board[LISTS[item.kind]] ?? [];
  if (!items.some((x) => x.id === item.id)) canvas.selected = null;
}

/**
 * Measures every frame's label and notes again, now its frame is sized.
 *
 * @returns True when a label or notes need more or less room than the layout gave them
 */
function roomsChanged() {
  const next = {
    labels: measureLabelRooms(frameElements),
    notes: measureNotesRooms(frameElements),
  };
  const changed =
    differs(next.labels, rooms.labels) || differs(next.notes, rooms.notes);
  rooms = next;
  return changed;
}

/**
 * Tells whether two maps of heights by id hold different heights.
 *
 * @param next - The heights just measured
 * @param last - The heights the layout used
 * @returns True when any height or id differs
 */
function differs(next, last) {
  return (
    next.size !== last.size ||
    [...next].some(([id, height]) => last.get(id) !== height)
  );
}
