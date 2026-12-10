// ============================================================================
// Mini Board
// ============================================================================
//
// A board's whole canvas scaled down to fit a card on the index, its frames
// live, laid out again as each fit frame reports its size.

import { fetchBoard } from './api.js';
import { fitRect } from './camera.js';
import { watchFrame } from './frame-messages.js';
import { layoutBoard } from './layout.js';
import { drawScene, placeScene } from './scene.js';
import { moveWorld } from './world-transform.js';

/**
 * Draws a board into a card's preview area.
 *
 * @param preview - The preview element
 * @param boardId - The board's id
 */
export async function showMiniBoard(preview, boardId) {
  const board = await fetchBoard(boardId);
  const world = document.createElement('div');
  world.className = 'cv-world';
  preview.append(world);
  const sizes = new Map();
  const place = () =>
    placeMini({ preview, world, layout: layoutBoard(board, sizes) });
  drawScene(world, board, {
    lazy: true,
    onFrame: (iframe, id) =>
      watchFrame(iframe, (message) => {
        if (message.type !== 'size') return;
        sizes.set(id, { width: message.width, height: message.height });
        place();
      }),
  });
  place();
  new ResizeObserver(place).observe(preview);
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Lays the board out and scales it to fit the preview.
 *
 * @param mini - The preview, its world element and the board's layout
 */
function placeMini({ preview, world, layout }) {
  placeScene(world, layout);
  const viewport = { width: preview.clientWidth, height: preview.clientHeight };
  const camera = fitRect(layout.bounds, viewport, { margin: 16, maxZoom: 1 });
  moveWorld(world, camera, viewport);
}
