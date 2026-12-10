// ============================================================================
// Board Rules
// ============================================================================
//
// Checks a parsed `board.json` against the board schema: known keys, kebab-case
// unique ids, text caps, frame sizes, and the sections frames name.

/** The longest description a board may have. */
export const BOARD_DESCRIPTION_CAP = 300;

/** The longest description a section or frame may have. */
export const ITEM_DESCRIPTION_CAP = 160;

/** The longest notes a frame may have. */
export const FRAME_NOTES_CAP = 1000;

/**
 * Tells whether a value is a kebab-case id.
 *
 * @param value - Any value
 * @returns True for a string such as `step-card`
 */
export function isId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

/**
 * Lists every schema rule a board breaks, leaving files on disk unchecked.
 *
 * @param board - The parsed `board.json`
 * @returns Each problem, empty when the board is valid
 */
export function listBoardProblems(board) {
  if (!isPlainObject(board)) return ['board.json must hold an object'];
  const problems = [
    ...checkKeys('board', board, BOARD_KEYS),
    ...checkTitle('board', board.title),
    ...checkText(
      'board',
      'description',
      board.description,
      BOARD_DESCRIPTION_CAP,
    ),
    ...LIST_KEYS.filter((key) => !Array.isArray(board[key])).map(
      (key) => `board "${key}" must be an array`,
    ),
  ];
  if (problems.length > 0) return problems;
  return [
    ...board.sections.flatMap(checkSection),
    ...board.frames.flatMap(checkFrame),
    ...checkIds(board),
    ...checkSectionNames(board),
  ];
}

// ---- Helpers ----------------------------------------------------------------

// Lowercase letters and digits in groups joined by single hyphens.
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const BOARD_KEYS = ['title', 'description', 'sections', 'frames'];
const LIST_KEYS = ['sections', 'frames'];
const SECTION_KEYS = ['id', 'title', 'description'];
const FRAME_KEYS = [
  'id',
  'title',
  'description',
  'notes',
  'route',
  'section',
  'width',
  'height',
];

/**
 * Checks one section.
 *
 * @param section - The section entry
 * @param index - Its place in the list
 * @returns The section's problems
 */
function checkSection(section, index) {
  const label = `section ${section?.id ?? index}`;
  if (!isPlainObject(section)) return [`${label} must be an object`];
  return [
    ...checkKeys(label, section, SECTION_KEYS),
    ...checkId(label, section.id),
    ...checkTitle(label, section.title),
    ...checkText(
      label,
      'description',
      section.description,
      ITEM_DESCRIPTION_CAP,
    ),
  ];
}

/**
 * Checks one frame.
 *
 * @param frame - The frame entry
 * @param index - Its place in the list
 * @returns The frame's problems
 */
function checkFrame(frame, index) {
  const label = `frame ${frame?.id ?? index}`;
  if (!isPlainObject(frame)) return [`${label} must be an object`];
  return [
    ...checkKeys(label, frame, FRAME_KEYS),
    ...checkId(label, frame.id),
    ...(frame.id === 'board' ? [`${label} may not be called "board"`] : []),
    ...checkTitle(label, frame.title),
    ...checkText(label, 'description', frame.description, ITEM_DESCRIPTION_CAP),
    ...checkText(label, 'notes', frame.notes, FRAME_NOTES_CAP),
    ...checkOptionalString(label, 'route', frame.route),
    ...checkOptionalString(label, 'section', frame.section),
    ...checkWidth(label, frame.width),
    ...checkHeight(label, frame),
  ];
}

/**
 * Checks that an object holds only known keys.
 *
 * @param label - What the object is, for messages
 * @param value - The object
 * @param known - The keys it may hold
 * @returns One problem per unknown key
 */
function checkKeys(label, value, known) {
  return Object.keys(value)
    .filter((key) => !known.includes(key))
    .map((key) => `${label} has an unknown key "${key}"`);
}

/**
 * Checks an id is kebab-case.
 *
 * @param label - What the item is, for messages
 * @param id - The id
 * @returns The problem, if any
 */
function checkId(label, id) {
  return isId(id) ? [] : [`${label} id must be kebab-case`];
}

/**
 * Checks a title is a non-empty string.
 *
 * @param label - What the item is, for messages
 * @param title - The title
 * @returns The problem, if any
 */
function checkTitle(label, title) {
  return typeof title === 'string' && title.trim()
    ? []
    : [`${label} needs a title`];
}

/**
 * Checks an optional text field is a string within its cap.
 *
 * @param label - What the item is, for messages
 * @param key - The field's name, such as `description`
 * @param text - The field's value, or undefined
 * @param cap - The most characters it may have
 * @returns The problem, if any
 */
function checkText(label, key, text, cap) {
  if (text === undefined) return [];
  if (typeof text !== 'string') return [`${label} ${key} must be a string`];
  return text.length > cap
    ? [`${label} ${key} is ${text.length} characters, over ${cap}`]
    : [];
}

/**
 * Checks an optional field is a string.
 *
 * @param label - What the item is, for messages
 * @param key - The field's name
 * @param value - The field's value
 * @returns The problem, if any
 */
function checkOptionalString(label, key, value) {
  return value === undefined || typeof value === 'string'
    ? []
    : [`${label} ${key} must be a string`];
}

/**
 * Checks an optional width is a positive number or `fit`.
 *
 * @param label - What the frame is, for messages
 * @param width - The width
 * @returns The problem, if any
 */
function checkWidth(label, width) {
  const valid =
    width === undefined ||
    width === 'fit' ||
    (typeof width === 'number' && width > 0);
  return valid ? [] : [`${label} width must be a positive number or "fit"`];
}

/**
 * Checks an optional height is a positive whole number on a frame that is not `fit`.
 *
 * @param label - What the frame is, for messages
 * @param frame - The frame entry
 * @returns The problem, if any
 */
function checkHeight(label, frame) {
  if (frame.height === undefined) return [];
  if (!Number.isInteger(frame.height) || frame.height <= 0)
    return [`${label} height must be a positive whole number`];
  return frame.width === 'fit'
    ? [`${label} height can't be set with width "fit"`]
    : [];
}

/**
 * Checks no two items on the board share an id.
 *
 * @param board - The board
 * @returns One problem per repeated id
 */
function checkIds(board) {
  const ids = LIST_KEYS.flatMap((key) => board[key].map((item) => item.id));
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
  return [...new Set(repeated)].map(
    (id) => `id "${id}" is used more than once`,
  );
}

/**
 * Checks every frame's section is on the board.
 *
 * @param board - The board
 * @returns One problem per missing section
 */
function checkSectionNames(board) {
  const sections = new Set(board.sections.map((section) => section.id));
  return board.frames
    .filter(
      (frame) => frame.section !== undefined && !sections.has(frame.section),
    )
    .map((frame) => `frame ${frame.id} names no section "${frame.section}"`);
}

/**
 * Tells whether a value is a JSON object.
 *
 * @param value - Any value
 * @returns True for an object that is not an array or null
 */
function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
