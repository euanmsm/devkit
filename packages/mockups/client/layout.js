// ============================================================================
// Board Layout
// ============================================================================
//
// Places a board's sections and frames in canvas pixels, from the board, each
// frame's size, and the room its label and notes take.

import { frameSize } from './frame-size.js';

/** Pixels between stacked sections, and between the unsectioned row and the first section. */
export const SECTION_GAP = 320;

/** Pixels between frames in a row. */
export const FRAME_GAP = 160;

/** Pixels between a section's edge and its frames. */
export const SECTION_PADDING = 128;

/**
 * Lays a board out on the canvas.
 *
 * @param board - The board, as `GET /_/api/boards/<board>` returns it
 * @param sizes - Each frame's measured size by id, `{ width, height }`
 * @param rooms - The height each frame's label takes above it and its notes below it, as maps by id
 * @returns Rects for frames, their labels, their notes and sections by id, and the bounds of it all
 */
export function layoutBoard(board, sizes, rooms = {}) {
  const place = {
    sizes,
    labels: rooms.labels ?? new Map(),
    notes: rooms.notes ?? new Map(),
    frames: new Map(),
  };
  const sections = new Map();
  const rowBottom = placeUnsectionedRow(board, place);
  let top = rowBottom === null ? 0 : rowBottom + SECTION_GAP;
  for (const section of board.sections ?? []) {
    const rect = placeSection(section, board, { ...place, top });
    sections.set(section.id, rect);
    top += rect.height + SECTION_GAP;
  }
  const labels = placeAbove(place.frames, place.labels);
  const notes = placeBelow(place.frames, place.notes);
  return {
    frames: place.frames,
    labels,
    notes,
    sections,
    bounds: boundsOf([place.frames, labels, notes, sections]),
  };
}

/**
 * Finds the rect a frame takes with its label above and its notes below.
 *
 * @param layout - The board's layout
 * @param id - The frame's id
 * @returns The rect, or null when the frame is not laid out
 */
export function frameExtent(layout, id) {
  const frame = layout.frames.get(id);
  if (!frame) return null;
  const parts = [layout.labels.get(id), frame, layout.notes.get(id)];
  return boundsOf(parts.filter(Boolean).map((rect) => new Map([[id, rect]])));
}

// ---- Helpers ----------------------------------------------------------------

const EMPTY_SECTION = { width: 640, height: 320 };

/**
 * Places the frames that belong to no section in one row at the top.
 *
 * @param board - The board
 * @param place - The frame sizes, their label and notes heights, and the frame rects to add to
 * @returns The row's bottom edge below the notes, or null when every frame has a section
 */
function placeUnsectionedRow(board, { sizes, labels, notes, frames }) {
  const row = board.frames.filter((frame) => !frame.section);
  if (!row.length) return null;
  const rects = rowOf(row, sizes, { x: 0, y: roomOf(row, labels) });
  for (const [id, rect] of rects) frames.set(id, rect);
  return bottomOf(rects, notes);
}

/**
 * Places a section and the frames inside it.
 *
 * @param section - The section
 * @param board - The board
 * @param place - The frame sizes, their label and notes heights, the frame rects to add to, and the next free top edge
 * @returns The section's rect
 */
function placeSection(section, board, { sizes, labels, notes, frames, top }) {
  const members = board.frames.filter((frame) => frame.section === section.id);
  const start = {
    x: SECTION_PADDING,
    y: top + SECTION_PADDING + roomOf(members, labels),
  };
  const rects = rowOf(members, sizes, start);
  for (const [id, rect] of rects) frames.set(id, rect);
  if (!rects.size) return { x: 0, y: top, ...EMPTY_SECTION };
  const right = Math.max(...[...rects.values()].map((r) => r.x + r.width));
  return {
    x: 0,
    y: top,
    width: Math.max(EMPTY_SECTION.width, right + SECTION_PADDING),
    height: Math.max(
      EMPTY_SECTION.height,
      bottomOf(rects, notes) - top + SECTION_PADDING,
    ),
  };
}

/**
 * Places frames left to right from a start point.
 *
 * @param row - The frames, in order
 * @param sizes - Each frame's measured size by id
 * @param start - Where the first frame's top left corner goes
 * @returns Each frame's rect by id
 */
function rowOf(row, sizes, start) {
  const rects = new Map();
  let x = start.x;
  for (const frame of row) {
    const size = frameSize(frame, sizes.get(frame.id));
    rects.set(frame.id, { x, y: start.y, ...size });
    x += size.width + FRAME_GAP;
  }
  return rects;
}

/**
 * Finds the room a row leaves above its frames for their labels.
 *
 * @param row - The frames
 * @param labels - Each frame's label height by id
 * @returns The tallest label's height, zero when none is measured
 */
function roomOf(row, labels) {
  return Math.max(0, ...row.map((frame) => labels.get(frame.id) ?? 0));
}

/**
 * Finds the lowest edge of a row of frames and the notes under them.
 *
 * @param rects - The row's frame rects by id
 * @param notes - Each frame's notes height by id
 * @returns The bottom edge in canvas pixels
 */
function bottomOf(rects, notes) {
  return Math.max(
    ...[...rects].map(([id, r]) => r.y + r.height + (notes.get(id) ?? 0)),
  );
}

/**
 * Places each frame's label in the room above it.
 *
 * @param frames - The frame rects
 * @param heights - Each frame's label height by id
 * @returns The labels' rects by frame id, for frames with a measured label
 */
function placeAbove(frames, heights) {
  return placeBeside(frames, heights, (frame, height) => frame.y - height);
}

/**
 * Places each frame's notes in the room under it.
 *
 * @param frames - The frame rects
 * @param heights - Each frame's notes height by id
 * @returns The notes' rects by frame id, for frames with notes
 */
function placeBelow(frames, heights) {
  return placeBeside(frames, heights, (frame) => frame.y + frame.height);
}

/**
 * Places a block as wide as each frame, at the top edge a rule picks.
 *
 * @param frames - The frame rects
 * @param heights - Each block's height by frame id
 * @param topOf - Gives a block's top edge from its frame's rect and its height
 * @returns The blocks' rects by frame id, for frames with a block
 */
function placeBeside(frames, heights, topOf) {
  const rects = new Map();
  for (const [id, height] of heights) {
    const frame = frames.get(id);
    if (!frame || !height) continue;
    rects.set(id, {
      x: frame.x,
      y: topOf(frame, height),
      width: frame.width,
      height,
    });
  }
  return rects;
}

/**
 * Finds the smallest rect holding every placed rect.
 *
 * @param groups - Maps of rects by id
 * @returns The bounds, a zero rect when there is nothing
 */
function boundsOf(groups) {
  const rects = groups.flatMap((group) => [...group.values()]);
  if (!rects.length) return { x: 0, y: 0, width: 0, height: 0 };
  const left = Math.min(...rects.map((r) => r.x));
  const top = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}
