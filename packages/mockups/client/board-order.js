// ============================================================================
// Board Order
// ============================================================================
//
// The order a board's frames are read in: the unsectioned row, then each
// section's frames, sections in their listed order. Steps go a frame or a
// section at a time.

/**
 * Groups a board's frames under their sections, in reading order.
 *
 * @param board - The board
 * @returns One group per section, after one untitled group for unsectioned frames when there are any
 */
export function groupFrames(board) {
  const loose = board.frames.filter((frame) => !frame.section);
  const groups = (board.sections ?? []).map((section) => ({
    section,
    frames: board.frames.filter((frame) => frame.section === section.id),
  }));
  return loose.length ? [{ section: null, frames: loose }, ...groups] : groups;
}

/**
 * Lists a board's frames in reading order.
 *
 * @param board - The board
 * @returns The frames
 */
export function framesInOrder(board) {
  return groupFrames(board).flatMap((group) => group.frames);
}

/**
 * Finds the group a frame sits in.
 *
 * @param board - The board
 * @param frameId - The frame's id
 * @returns The frame's section, or null when it has none, and its frames, or undefined for no such frame
 */
export function groupOfFrame(board, frameId) {
  return groupFrames(board).find((group) =>
    group.frames.some((frame) => frame.id === frameId),
  );
}

/**
 * Finds the frame one step from another in reading order, stopping at the ends.
 *
 * @param board - The board
 * @param fromId - The frame stepped from, or null to start at the first frame
 * @param step - "next", "previous", "next-section" or "previous-section"
 * @returns The frame's id, or null when there is none that way
 */
export function stepFrame(board, fromId, step) {
  const rows = groupFrames(board)
    .map((group) => group.frames.map((frame) => frame.id))
    .filter((row) => row.length);
  const row = rows.findIndex((ids) => ids.includes(fromId));
  if (row < 0) return rows[0]?.[0] ?? null;
  return STEPS[step](rows, row, rows[row].indexOf(fromId)) ?? null;
}

// ---- Helpers ----------------------------------------------------------------

const STEPS = {
  next: (rows, row, column) => rows[row][column + 1] ?? rows[row + 1]?.[0],
  previous: (rows, row, column) =>
    rows[row][column - 1] ?? rows[row - 1]?.at(-1),
  'next-section': (rows, row) => rows[row + 1]?.[0],
  'previous-section': (rows, row, column) =>
    column > 0 ? rows[row][0] : rows[row - 1]?.[0],
};
