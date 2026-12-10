// ============================================================================
// Selection
// ============================================================================
//
// The one selected item on the canvas: a frame or section, marked on the
// canvas and named in the header.

import { canvas } from './canvas.js';
import { leaveFrame, showEntered } from './entering.js';
import { drawHeaderSelection } from './header-selection.js';
import { itemElement } from './scene.js';
import { saveView } from './viewport.js';

/**
 * Selects an item, or clears the selection with null, leaving an entered frame it moves off.
 *
 * @param item - The item's kind and id, or null
 */
export function select(item) {
  if (item?.kind !== 'frame' || item.id !== canvas.entered) leaveFrame();
  canvas.selected = item;
  showSelection();
  saveView();
}

/**
 * Marks the selected item and the entered frame on the canvas and in the header, after a redraw too.
 */
export function showSelection() {
  for (const el of canvas.world.querySelectorAll('[data-selected]'))
    el.removeAttribute('data-selected');
  drawHeaderSelection();
  showEntered();
  const item = canvas.selected;
  if (item) itemElement(canvas.world, item)?.setAttribute('data-selected', '');
}
