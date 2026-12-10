// ============================================================================
// Overlay Shared
// ============================================================================
//
// What every overlay module shares: the address being commented on, its
// comments, the saved options, the root element and what the overlay is doing.

/** The overlay's shared values. */
export const overlay = {
  /** The address the comments belong to, such as "/explain-it/step-card". */
  address: '',
  /** What the panel calls the thing being commented on, such as "frame". */
  noun: 'frame',
  /** The command the panel says Claude runs to pick up comments. */
  listCommand: 'npm run comments:mockups',
  /** Extra fields saved with each new comment, such as the story's file. */
  commentFields: {},
  /** This address's comments, in the order they were made. */
  comments: [],
  /** The element holding every piece of overlay DOM. */
  root: null,
  /** The saved choices from the options API, such as `showResolved`. */
  options: { showResolved: true },
  /** Whether the overlay runs in a board frame, under the canvas. */
  inFrame: false,
  /** Whether the frame sits on the board canvas, not full screen. */
  onCanvas: false,
  /** The canvas's input mode, "mouse" or "trackpad". */
  wheelMode: 'mouse',
  /** Whether space is held down inside the frame. */
  spaceHeld: false,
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

/**
 * Tells whether an element takes typed text.
 *
 * @param el - A key press's target
 * @returns True for inputs, textareas, selects and editable content
 */
export function isTextField(el) {
  return (
    el instanceof Element &&
    (el.matches('input, textarea, select') || el.isContentEditable)
  );
}
