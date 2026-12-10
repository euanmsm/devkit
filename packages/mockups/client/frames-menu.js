// ============================================================================
// Frames Menu
// ============================================================================
//
// The canvas header's list of the board's frames, grouped by section with
// their open comment counts. Picking one selects it and flies the canvas to it.

import { groupFrames } from './board-order.js';
import { canvas } from './canvas.js';
import { toggleFrameList } from './frame-list.js';
import { select } from './selection.js';
import { flyToFrame } from './zoom.js';

/**
 * Opens the frames menu under its header button, or closes it when open.
 */
export function toggleFramesMenu() {
  const selected =
    canvas.selected?.kind === 'frame' ? canvas.selected.id : null;
  toggleFrameList(document.querySelector('[data-header="frames"]'), {
    groups: groupFrames(canvas.board),
    current: selected,
    pick: pickFrame,
  });
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Selects the frame and flies the canvas to it.
 *
 * @param id - The frame's id
 */
function pickFrame(id) {
  select({ kind: 'frame', id });
  flyToFrame(id);
}
