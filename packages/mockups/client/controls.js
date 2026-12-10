// ============================================================================
// Controls
// ============================================================================
//
// The canvas's floating controls: zoom out, the zoom level, zoom in, fit, the
// mouse or trackpad mode, the comment, theme and session buttons the full
// screen header shares, and the button that moves the toolbar.

import { canvas } from './canvas.js';
import { toggleCommentMode } from './comment-mode.js';
import { toggleSessionMenu } from './session-button.js';
import { toggleTheme } from './theme.js';
import { toggleToolbarMenu } from './toolbar-side.js';
import { pickWheelMode, showSavedWheelMode } from './wheel-mode.js';
import { fitBoard, zoomIn, zoomOut, zoomToActualSize } from './zoom.js';

/**
 * Wires the controls, and keeps the zoom level showing as the camera moves.
 */
export function listenToControls() {
  const actions = {
    'zoom-in': zoomIn,
    'zoom-out': zoomOut,
    'zoom-reset': zoomToActualSize,
    fit: fitBoard,
    comment: toggleCommentMode,
    theme: toggleTheme,
    session: toggleSessionMenu,
    'toolbar-side': toggleToolbarMenu,
    'wheel-mode': pickWheelMode,
  };
  showSavedWheelMode();
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.cv-chrome [data-act]');
    actions[button?.dataset.act]?.(button);
  });
  const level = document.querySelector('.cv-zoom-level');
  canvas.viewport.addEventListener('camera', () => {
    level.textContent = `${Math.round(canvas.camera.zoom * 100)}%`;
  });
}
