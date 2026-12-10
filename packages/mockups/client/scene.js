// ============================================================================
// Scene
// ============================================================================
//
// Draws a board's sections and frames into the canvas's world element, and
// puts each where the layout says.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { drawFrames } from './scene-frames.js';

/**
 * Draws a board into a world element, keeping frames already loaded.
 *
 * @param world - The element the board is drawn in
 * @param board - The board
 * @param options - Whether frames load only near the window, and the hook each new iframe is passed to
 * @returns Each frame's element by id
 */
export function drawScene(
  world,
  board,
  { lazy = false, onFrame = () => {} } = {},
) {
  const layers = layersOf(world);
  layers.sections.innerHTML = (board.sections ?? []).map(sectionHtml).join('');
  return drawFrames(layers.frames, board, { lazy, onFrame });
}

/**
 * Puts every drawn item where a layout places it.
 *
 * @param world - The element the board is drawn in
 * @param layout - The board's layout
 */
export function placeScene(world, layout) {
  const layers = layersOf(world);
  placeEach(layers.sections, layout.sections);
  placeEach(layers.frames, layout.frames);
}

/**
 * Finds a drawn item's element.
 *
 * @param world - The element the board is drawn in
 * @param item - The item's kind and id
 * @returns The element, or null
 */
export function itemElement(world, { kind, id }) {
  return world.querySelector(
    `[data-kind="${kind}"][data-id="${CSS.escape(id)}"]`,
  );
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Finds the world's layers, adding them the first time.
 *
 * @param world - The element the board is drawn in
 * @returns The sections and frames layers
 */
function layersOf(world) {
  if (!world.querySelector('.cv-layer')) {
    world.insertAdjacentHTML(
      'afterbegin',
      `<div class="cv-layer cv-sections"></div><div class="cv-layer cv-frames"></div>`,
    );
  }
  return {
    sections: world.querySelector('.cv-sections'),
    frames: world.querySelector('.cv-frames'),
  };
}

/**
 * Builds a section's box and its heading.
 *
 * @param section - The section
 * @returns The section's HTML
 */
function sectionHtml(section) {
  return `
    <div class="cv-section" data-kind="section" data-id="${escapeHtml(section.id)}">
      <div class="cv-section-head">
        <span class="cv-section-title" data-field="title">${escapeHtml(section.title)}</span>
        <span class="cv-section-desc" data-field="description">${escapeHtml(section.description ?? '')}</span>
      </div>
    </div>`;
}

/**
 * Sets the position and size of each element in a layer from its rect.
 *
 * @param layer - The layer holding the elements
 * @param rects - Each item's rect by id
 */
function placeEach(layer, rects) {
  for (const el of layer.children) {
    const rect = rects.get(el.dataset.id);
    el.hidden = !rect;
    if (!rect) continue;
    el.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    el.style.setProperty('--w', String(rect.width));
  }
}
