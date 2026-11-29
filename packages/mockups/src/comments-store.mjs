// ============================================================================
// Comments Store
// ============================================================================
//
// Reads and writes each state's `<state>.comments.json` beside its HTML file.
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
import { basename, dirname, join, relative, sep } from 'node:path';

/**
 * Reads one state's comments.
 *
 * @param statePath - The state path, such as `/classes/[classId]/recall/loaded`
 * @param pagesDir - The comments folder
 * @returns The state's comments, or an empty list when it has no file
 */
export function readComments(statePath, pagesDir) {
  const file = commentsFile(statePath, pagesDir);
  if (!existsSync(file)) return [];
  return JSON.parse(readFileSync(file, 'utf8'));
}

/**
 * Adds an open comment to a state.
 *
 * @param statePath - The state path
 * @param fields - The element's selector, its text, the note, and the source file when known
 * @param pagesDir - The comments folder
 * @returns The new comment
 */
export function addComment(
  statePath,
  { selector, text, note, file },
  pagesDir,
) {
  const comment = {
    id: newCommentId(),
    ...(file ? { file } : {}),
    selector,
    text,
    note,
    status: 'open',
    created: new Date().toISOString(),
  };
  const comments = readComments(statePath, pagesDir);
  writeComments(statePath, [...comments, comment], pagesDir);
  return comment;
}

/**
 * Changes a comment's note or status.
 *
 * @param statePath - The state path
 * @param id - The comment's id
 * @param changes - The new `note`, `status`, or both
 * @param pagesDir - The comments folder
 * @returns The changed comment
 * @throws When the state has no comment with that id
 */
export function updateComment(statePath, id, changes, pagesDir) {
  const comments = readComments(statePath, pagesDir);
  const comment = applyChanges(findComment(comments, statePath, id), changes);
  writeComments(
    statePath,
    comments.map((each) => (each.id === id ? comment : each)),
    pagesDir,
  );
  return comment;
}

/**
 * Deletes a comment from a state.
 *
 * @param statePath - The state path
 * @param id - The comment's id
 * @param pagesDir - The comments folder
 * @throws When the state has no comment with that id
 */
export function deleteComment(statePath, id, pagesDir) {
  const comments = readComments(statePath, pagesDir);
  findComment(comments, statePath, id);
  writeComments(
    statePath,
    comments.filter((each) => each.id !== id),
    pagesDir,
  );
}

/**
 * Marks a comment resolved with a note of what changed.
 *
 * @param statePath - The state path
 * @param id - The comment's id
 * @param resolution - What changed, in one line
 * @param pagesDir - The comments folder
 * @returns The resolved comment
 * @throws When the state has no comment with that id
 */
export function resolveComment(statePath, id, resolution, pagesDir) {
  const comments = readComments(statePath, pagesDir);
  const comment = {
    ...findComment(comments, statePath, id),
    status: 'resolved',
    resolved: new Date().toISOString(),
    resolution,
  };
  writeComments(
    statePath,
    comments.map((each) => (each.id === id ? comment : each)),
    pagesDir,
  );
  return comment;
}

/**
 * Lists the open comments on every state, sorted by state path.
 *
 * @param pagesDir - The comments folder
 * @returns Each state with open comments, and those comments
 */
export function listOpenComments(pagesDir) {
  return findCommentsFiles(pagesDir)
    .map((file) => toStatePath(file, pagesDir))
    .sort()
    .map((statePath) => ({
      statePath,
      comments: readComments(statePath, pagesDir).filter(
        (comment) => comment.status === 'open',
      ),
    }))
    .filter((state) => state.comments.length > 0);
}

// ---- Helpers ----------------------------------------------------------------

const COMMENTS_SUFFIX = '.comments.json';

/**
 * The comments file for a state path.
 *
 * @param statePath - The state path
 * @param pagesDir - The pages folder
 * @returns The absolute file path
 * @throws When the state path is empty or climbs out of the pages folder
 */
function commentsFile(statePath, pagesDir) {
  const segments = statePath.split('/').filter(Boolean);
  if (segments.length === 0) throw new Error(`Bad state path: "${statePath}"`);
  if (segments.some((segment) => segment === '..')) {
    throw new Error(`Bad state path: "${statePath}"`);
  }
  return join(pagesDir, ...segments) + COMMENTS_SUFFIX;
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
 * Writes a state's comments to a temporary file, then renames it into place.
 *
 * @param statePath - The state path
 * @param comments - Every comment the state has
 * @param pagesDir - The pages folder
 */
function writeComments(statePath, comments, pagesDir) {
  const file = commentsFile(statePath, pagesDir);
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
 * @param comments - The state's comments
 * @param statePath - The state path, for the error message
 * @param id - The comment's id
 * @returns The comment
 * @throws When there is no comment with that id
 */
function findComment(comments, statePath, id) {
  const comment = comments.find((each) => each.id === id);
  if (!comment) throw new Error(`No comment ${id} on ${statePath}`);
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
 * Finds every comments file under the pages folder.
 *
 * @param pagesDir - The pages folder
 * @returns The absolute paths of the files
 */
function findCommentsFiles(pagesDir) {
  if (!existsSync(pagesDir)) return [];
  return readdirSync(pagesDir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(COMMENTS_SUFFIX))
    .map((entry) => join(entry.parentPath, entry.name));
}

/**
 * The state path for a comments file.
 *
 * @param file - The comments file's absolute path
 * @param pagesDir - The pages folder
 * @returns The state path, such as `/classes/[classId]/recall/loaded`
 */
function toStatePath(file, pagesDir) {
  const segments = relative(pagesDir, file).slice(0, -COMMENTS_SUFFIX.length);
  return `/${segments.split(sep).join('/')}`;
}
