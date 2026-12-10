// ============================================================================
// Board Edits
// ============================================================================
//
// The boards CLI's adds, reorders and edits that the boards module has no
// change function for, each from a board to a changed copy.

/**
 * Makes an empty board.
 *
 * @param fields - The board's title and description
 * @returns The board
 */
export function createBoard({ title, description }) {
  const lists = { sections: [], frames: [] };
  return { ...withFields({ title }, { description }), ...lists };
}

/**
 * Adds a section, after another or at the end.
 *
 * @param board - The board
 * @param fields - The section's id, title, description and the section to follow
 * @returns The changed board
 */
export function addSection(board, { id, title, description, after }) {
  const next = structuredClone(board);
  const section = withFields({ id, title }, { description });
  next.sections = placeItem(next.sections, section, { after }, 'section');
  return next;
}

/**
 * Moves a section first or after another.
 *
 * @param board - The board
 * @param fields - The section's id and where it goes
 * @returns The changed board
 */
export function moveSection(board, { id, after, first }) {
  const next = structuredClone(board);
  const section = findItem(next.sections, id, 'section');
  const rest = next.sections.filter((item) => item.id !== id);
  next.sections = placeItem(rest, section, { after, first }, 'section');
  return next;
}

/**
 * Adds a frame, after another or at the end of its section.
 *
 * @param board - The board
 * @param fields - The frame's id, title, section, description, notes, route, width, height and the frame to follow
 * @returns The changed board
 */
export function addFrame(board, { after, ...fields }) {
  const next = structuredClone(board);
  const section = frameSection(next, { section: fields.section, after });
  const frame = withFields(
    { id: fields.id, title: fields.title },
    {
      description: fields.description,
      notes: fields.notes,
      route: fields.route,
      section,
      width: fields.width,
      height: fields.height,
    },
  );
  next.frames = placeItem(next.frames, frame, { after }, 'frame');
  return next;
}

/**
 * Changes a frame's route, width or height.
 *
 * @param board - The board
 * @param fields - The frame's id, its route, its width and its height, each optional
 * @returns The changed board
 */
export function editFrame(board, { id, route, width, height }) {
  const next = structuredClone(board);
  withFields(findItem(next.frames, id, 'frame'), { route, width, height });
  return next;
}

/**
 * Moves a frame to another section or place in order.
 *
 * @param board - The board
 * @param move - The frame's id, its section, or none, and where it goes in order
 * @returns The changed board
 */
export function moveFrame(board, { id, section, noSection, after, first }) {
  const next = structuredClone(board);
  const frame = findItem(next.frames, id, 'frame');
  const target = noSection ? '' : frameSection(next, { section, after });
  withFields(frame, { section: target });
  const rest = next.frames.filter((item) => item.id !== id);
  next.frames = placeItem(rest, frame, { after, first }, 'frame');
  return next;
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Sets each given field on an item, deleting those given as an empty string.
 *
 * @param item - The item, changed in place
 * @param fields - The fields, undefined ones left alone
 * @returns The item
 */
function withFields(item, fields) {
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    if (value === '') delete item[key];
    else item[key] = value;
  }
  return item;
}

/**
 * Finds an item by id.
 *
 * @param list - The board's list of that kind
 * @param id - The item's id
 * @param kind - The kind's name, for the error
 * @returns The item
 * @throws When no item has that id
 */
function findItem(list, id, kind) {
  const item = list.find((entry) => entry.id === id);
  if (!item) throw new Error(`No ${kind} "${id}" on this board.`);
  return item;
}

/**
 * Puts an item first, after another, or at the end.
 *
 * @param list - The list without the item
 * @param item - The item
 * @param place - The id to follow, or `first`
 * @param kind - The kind's name, for the error
 * @returns The list with the item in place
 * @throws When the id to follow is not in the list
 */
function placeItem(list, item, { after, first }, kind) {
  if (first) return [item, ...list];
  if (!after) return [...list, item];
  const index = list.indexOf(findItem(list, after, kind));
  return [...list.slice(0, index + 1), item, ...list.slice(index + 1)];
}

/**
 * Picks a frame's section: the one given, else the section of the frame it follows.
 *
 * @param board - The board
 * @param place - The section given and the frame to follow
 * @returns The section's id, or undefined to leave it
 * @throws When the section and the followed frame's section differ
 */
function frameSection(board, { section, after }) {
  if (!after) return section;
  const followed = findItem(board.frames, after, 'frame');
  if (section && followed.section !== section) {
    throw new Error(`Frame "${after}" is not in section "${section}".`);
  }
  return followed.section ?? '';
}
