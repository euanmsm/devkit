// ============================================================================
// Boards Print
// ============================================================================
//
// The text the boards CLI prints for `list` and `show`: boards one per line,
// and one board's sections and frames in display order.

/**
 * Formats every board as its id, title, frame count and open comments.
 *
 * @param boards - Each board's summary from the boards module
 * @returns The lines to print, joined
 */
export function formatBoardList(boards) {
  if (boards.length === 0) return 'No boards.';
  const width = Math.max(...boards.map((board) => board.id.length)) + 2;
  return boards
    .map(
      ({ id, title, frames, open }) =>
        `${id.padEnd(width)}${title}  (${plural(frames, 'frame')}, ${open} open)`,
    )
    .join('\n');
}

/**
 * Formats a board's title, description, and sections with their frames.
 *
 * @param id - The board's id
 * @param board - The board
 * @returns The lines to print, joined
 */
export function formatBoard(id, board) {
  return [
    `${id}  ${board.title}`,
    ...describe(board.description, '  '),
    ...formatUnsectioned(board.frames),
    ...board.sections.flatMap((section) =>
      formatSection(section, board.frames),
    ),
  ].join('\n');
}

// ---- Helpers ----------------------------------------------------------------

const DEFAULT_WIDTH = 1440;
const DEFAULT_HEIGHT = 900;

/**
 * Formats the frames with no section, under their own heading.
 *
 * @param frames - Every frame on the board
 * @returns The lines, none when every frame has a section
 */
function formatUnsectioned(frames) {
  const loose = frames.filter((frame) => !frame.section);
  if (loose.length === 0) return [];
  return ['', 'No section', ...loose.flatMap(formatFrame)];
}

/**
 * Formats a section's heading, description and frames.
 *
 * @param section - The section
 * @param frames - Every frame on the board
 * @returns The lines
 */
function formatSection(section, frames) {
  const inside = frames.filter((frame) => frame.section === section.id);
  return [
    '',
    `Section ${section.id}  ${section.title}`,
    ...describe(section.description, '  '),
    ...(inside.length === 0 ? ['  (no frames)'] : inside.flatMap(formatFrame)),
  ];
}

/**
 * Formats a frame as its id, title, route and size, then its description and notes.
 *
 * @param frame - The frame
 * @returns The lines
 */
function formatFrame(frame) {
  const route = frame.route ? `  ${frame.route}` : '';
  return [
    `  ${frame.id}  ${frame.title}${route}  ${frameSize(frame)}`,
    ...describe(frame.description, '    '),
    ...formatNotes(frame.notes),
  ];
}

/**
 * Formats a frame's size as width × height, or `fit`.
 *
 * @param frame - The frame
 * @returns The size, such as `1440 × 900`
 */
function frameSize(frame) {
  if (frame.width === 'fit') return 'fit';
  return `${frame.width ?? DEFAULT_WIDTH} × ${frame.height ?? DEFAULT_HEIGHT}`;
}

/**
 * Formats a frame's notes under a heading, one indented line per line of text.
 *
 * @param notes - The notes, or undefined
 * @returns The lines, none when there are no notes
 */
function formatNotes(notes) {
  if (!notes) return [];
  return ['    Notes:', ...notes.split('\n').map((line) => `      ${line}`)];
}

/**
 * Formats a description as an indented line, or nothing when there is none.
 *
 * @param description - The description, or undefined
 * @param indent - The spaces before it
 * @returns The lines
 */
function describe(description, indent) {
  return description ? [`${indent}${description}`] : [];
}

/**
 * Counts a noun, adding an "s" for any count but one.
 *
 * @param count - The count
 * @param noun - The singular noun
 * @returns The count and the noun
 */
function plural(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
