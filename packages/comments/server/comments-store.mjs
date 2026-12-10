// ============================================================================
// Comments Store
// ============================================================================
//
// Reads and writes the comments file each address has in a comments folder.
// Every write goes to a temporary file first, then is renamed over the old one.

import { randomBytes } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

/**
 * The boards folder, where `/<board>/<frame>` and `/<board>` name a frame's and a board's comments.
 *
 * @param dir - The folder, when not `MOCKUPS_BOARDS_DIR`
 * @returns The folder and its layout
 */
export function boardsFolder(dir = defaultBoardsDir()) {
  return { dir: resolve(dir), layout: 'boards' };
}

/**
 * A plain folder, where an address's segments are the comments file's path.
 *
 * @param dir - The folder
 * @returns The folder and its layout
 */
export function plainFolder(dir) {
  return { dir: resolve(dir), layout: 'plain' };
}

/**
 * Reads one address's comments.
 *
 * @param address - The address, such as `/explain-it/step-card`
 * @param folder - The comments folder, when not the boards folder
 * @returns The address's comments, or an empty list when it has no file
 */
export function readComments(address, folder = boardsFolder()) {
  const file = commentsFileOf(address, folder);
  if (!existsSync(file)) return [];
  return JSON.parse(readFileSync(file, 'utf8'));
}

/**
 * Adds an open comment to an address, pinned to an element or, for a board note, a point.
 *
 * @param address - The address
 * @param fields - The note with the element's selector and text, or with the point `at`, and the source file when known
 * @param folder - The comments folder, when not the boards folder
 * @returns The new comment
 */
export function addComment(
  address,
  { selector, text, at, note, file },
  folder = boardsFolder(),
) {
  const comment = {
    id: newCommentId(),
    ...(file ? { file } : {}),
    ...(at ? { at: { x: at.x, y: at.y } } : { selector, text }),
    note,
    status: 'open',
    created: new Date().toISOString(),
  };
  const comments = readComments(address, folder);
  writeComments(address, [...comments, comment], folder);
  return comment;
}

/**
 * Changes a comment's note or status.
 *
 * @param address - The address
 * @param id - The comment's id
 * @param changes - The new `note`, `status`, or both
 * @param folder - The comments folder, when not the boards folder
 * @returns The changed comment
 * @throws When the address has no comment with that id
 */
export function updateComment(address, id, changes, folder = boardsFolder()) {
  const comments = readComments(address, folder);
  const comment = applyChanges(findComment(comments, address, id), changes);
  writeComments(
    address,
    comments.map((each) => (each.id === id ? comment : each)),
    folder,
  );
  return comment;
}

/**
 * Deletes a comment from an address.
 *
 * @param address - The address
 * @param id - The comment's id
 * @param folder - The comments folder, when not the boards folder
 * @throws When the address has no comment with that id
 */
export function deleteComment(address, id, folder = boardsFolder()) {
  const comments = readComments(address, folder);
  findComment(comments, address, id);
  writeComments(
    address,
    comments.filter((each) => each.id !== id),
    folder,
  );
}

/**
 * Marks a comment resolved with a note of what changed.
 *
 * @param address - The address
 * @param id - The comment's id
 * @param resolution - What changed, in one line
 * @param folder - The comments folder, when not the boards folder
 * @returns The resolved comment
 * @throws When the address has no comment with that id
 */
export function resolveComment(
  address,
  id,
  resolution,
  folder = boardsFolder(),
) {
  const comments = readComments(address, folder);
  const comment = {
    ...findComment(comments, address, id),
    status: 'resolved',
    resolved: new Date().toISOString(),
    resolution,
  };
  writeComments(
    address,
    comments.map((each) => (each.id === id ? comment : each)),
    folder,
  );
  return comment;
}

/**
 * Lists the open comments at every address, sorted by address.
 *
 * @param folder - The comments folder, when not the boards folder
 * @returns Each address with open comments, and those comments
 */
export function listOpenComments(folder = boardsFolder()) {
  return findCommentsFiles(folder.dir)
    .map((file) => addressOfCommentsFile(file, folder))
    .filter((address) => address !== null)
    .sort()
    .map((address) => ({
      address,
      comments: readComments(address, folder).filter(
        (comment) => comment.status === 'open',
      ),
    }))
    .filter((entry) => entry.comments.length > 0);
}

/**
 * The address a comments file belongs to.
 *
 * @param file - Any file's absolute path
 * @param folder - The comments folder
 * @returns The address, or null for a file that is not a comments file in the folder
 */
export function addressOfCommentsFile(file, folder) {
  const path = relative(folder.dir, file);
  if (path.startsWith('..') || !path.endsWith(COMMENTS_SUFFIX)) return null;
  const segments = path.slice(0, -COMMENTS_SUFFIX.length).split(sep);
  if (folder.layout === 'plain') return `/${segments.join('/')}`;
  if (segments.length !== 2) return null;
  const [board, frame] = segments;
  return frame === BOARD_NOTES ? `/${board}` : `/${board}/${frame}`;
}

// ---- Helpers ----------------------------------------------------------------

const COMMENTS_SUFFIX = '.comments.json';
const BOARD_NOTES = 'board';

/**
 * The boards folder from `MOCKUPS_BOARDS_DIR`, since this package has no boards of its own.
 *
 * @returns The absolute boards folder
 * @throws When `MOCKUPS_BOARDS_DIR` is not set
 */
function defaultBoardsDir() {
  if (!process.env.MOCKUPS_BOARDS_DIR) {
    throw new Error('Give boardsFolder a folder, or set MOCKUPS_BOARDS_DIR');
  }
  return resolve(process.env.MOCKUPS_BOARDS_DIR);
}

/**
 * The comments file for an address.
 *
 * @param address - The address
 * @param folder - The comments folder
 * @returns The absolute file path
 * @throws When the address is not one the folder's layout holds
 */
function commentsFileOf(address, folder) {
  const segments = String(address).split('/').filter(Boolean);
  if (!fitsLayout(segments, folder.layout)) {
    throw new Error(`Bad address: "${address}"`);
  }
  const path = folder.layout === 'boards' ? boardsPath(segments) : segments;
  return join(folder.dir, ...path) + COMMENTS_SUFFIX;
}

/**
 * Tells whether an address's segments name a file the layout holds.
 *
 * @param segments - The address's segments
 * @param layout - `boards` or `plain`
 * @returns True for a safe address of the right shape
 */
function fitsLayout(segments, layout) {
  if (segments.length === 0 || segments.includes('..')) return false;
  if (layout === 'plain') return true;
  return segments.length <= 2 && segments[1] !== BOARD_NOTES;
}

/**
 * The file path segments for a boards address.
 *
 * @param segments - The board id, and the frame id when there is one
 * @returns The board folder and the file's name without its suffix
 */
function boardsPath([board, frame]) {
  return [board, frame ?? BOARD_NOTES];
}

/**
 * Makes a comment id, `c_` and six random base36 characters.
 *
 * @returns The new id
 */
function newCommentId() {
  const digits = [...randomBytes(6)].map((byte) => (byte % 36).toString(36));
  return `c_${digits.join('')}`;
}

/**
 * Writes an address's comments to a temporary file, then renames it into place.
 *
 * @param address - The address
 * @param comments - Every comment the address has
 * @param folder - The comments folder
 */
function writeComments(address, comments, folder) {
  const file = commentsFileOf(address, folder);
  const temporary = join(
    dirname(file),
    `.${basename(file)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  );
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(temporary, `${JSON.stringify(comments, null, 2)}\n`);
  renameSync(temporary, file);
}

/**
 * Finds a comment by id.
 *
 * @param comments - The address's comments
 * @param address - The address, for the error message
 * @param id - The comment's id
 * @returns The comment
 * @throws When there is no comment with that id
 */
function findComment(comments, address, id) {
  const comment = comments.find((each) => each.id === id);
  if (!comment) throw new Error(`No comment ${id} on ${address}`);
  return comment;
}

/**
 * Applies a note or status change, clearing the resolution on a reopen.
 *
 * @param comment - The comment as stored
 * @param changes - The new `note`, `status`, or both
 * @returns The changed comment
 */
function applyChanges(comment, { note, status }) {
  const changed = {
    ...comment,
    ...(note === undefined ? {} : { note }),
    ...(status === undefined ? {} : { status }),
  };
  if (status !== 'open') return changed;
  const { resolved: _resolved, resolution: _resolution, ...reopened } = changed;
  return reopened;
}

/**
 * Finds every comments file under a folder.
 *
 * @param dir - The folder
 * @returns The absolute paths of the files
 */
function findCommentsFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(COMMENTS_SUFFIX))
    .map((entry) => join(entry.parentPath, entry.name));
}
