// ============================================================================
// Overlay State
// ============================================================================
//
// What every overlay module shares: this state's path, the mockup list, this
// state's comments, the saved options, the root element and what the view is doing.

/** The overlay's shared state. */
export const overlay = {
  /** This state's path, such as "/classes/[classId]/recall/loaded". */
  statePath: '',
  /** What the panel calls the thing being commented on, such as "state". */
  noun: 'state',
  /** The command the panel says Claude runs to pick up comments. */
  listCommand: 'npx mockups comments',
  /** Extra fields saved with each new comment, such as the story's file. */
  commentFields: {},
  /** Every page and its states, from the mockups API. */
  mockups: [],
  /** This state's comments, in the order they were made. */
  comments: [],
  /** The element holding every piece of overlay DOM. */
  root: null,
  /** The saved choices from the options API, such as `showResolved`. */
  options: { showResolved: true },
  /** Whether pick mode is on. */
  picking: false,
  /** Whether a note is being typed. */
  typing: false,
  /** Whether a reload arrived while a note was being typed. */
  reloadPending: false,
};

/**
 * Tells whether a node is part of the overlay's own DOM.
 *
 * @param node - Any node
 * @returns True when the node sits inside the overlay's root
 */
export function isOverlayNode(node) {
  return Boolean(overlay.root?.contains(node));
}
