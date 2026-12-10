// ============================================================================
// Board Page
// ============================================================================
//
// Opens a board: draws the canvas and its chrome, loads the board and its
// notes, restores the view the address names, and starts every listener.

import { fetchBoard } from './api.js';
import { BOARD_MARKUP } from './board-markup.js';
import { refreshBoardNotes } from './board-data.js';
import { renderBoard } from './board-render.js';
import { canvas } from './canvas.js';
import { listenToControls } from './controls.js';
import { openFullScreen } from './full-screen.js';
import { listenToFullScreenHeader } from './full-screen-header.js';
import { listenForGestures } from './gestures.js';
import { listenToHeader } from './header.js';
import { listenForBoardChanges } from './live.js';
import { listenForPointer } from './pointer.js';
import { checkReady, fitWhenReady } from './ready.js';
import { readView } from './route.js';
import { watchSessions } from './session-button.js';
import { listenForShortcuts } from './shortcuts.js';
import { showToolbarSide } from './toolbar-side.js';
import { applyCamera, flyTo, setCamera } from './viewport.js';
import { flyToFrame } from './zoom.js';

/**
 * Shows a board, full screen on one frame when the address names it.
 *
 * @param boardId - The board's id
 * @param frameId - The frame to show full screen, or null for the canvas
 */
export async function showBoardPage(boardId, frameId) {
  document.body.innerHTML = BOARD_MARKUP;
  document.body.className = 'cv-page';
  canvas.boardId = boardId;
  canvas.viewport = document.querySelector('.cv-viewport');
  canvas.world = document.querySelector('.cv-world');
  startListening();
  const view = readView(location.search);
  if (view.fit) document.documentElement.dataset.bare = '';
  await loadOptions();
  canvas.board = await loadBoard(boardId);
  if (!canvas.board) return;
  document.title = `${canvas.board.title} · Mockups`;
  canvas.selected = view.frame ? { kind: 'frame', id: view.frame } : null;
  renderBoard();
  placeCamera(view, frameId);
  if (frameId) openFullScreen(frameId);
  await refreshBoardNotes();
  checkReady();
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Starts every listener the page needs, the pan gestures before clicks.
 */
function startListening() {
  listenForGestures();
  listenForPointer();
  listenForShortcuts();
  listenToHeader();
  listenToControls();
  listenToFullScreenHeader();
  listenForBoardChanges();
  watchSessions();
  window.addEventListener('resize', applyCamera);
}

/**
 * Fetches the board, or says on the page that it can't be found.
 *
 * @param boardId - The board's id
 * @returns The board, or null when it can't be fetched
 */
async function loadBoard(boardId) {
  try {
    return await fetchBoard(boardId);
  } catch {
    canvas.viewport.insertAdjacentHTML(
      'beforeend',
      `<div class="cv-missing"><h1>No board here</h1><p><a href="/">See every board</a></p></div>`,
    );
    return null;
  }
}

/**
 * Points the camera where the address says, at the named frame, or at the whole board.
 *
 * @param view - The view read from the address
 * @param frameId - The frame shown full screen, if any
 */
function placeCamera(view, frameId) {
  if (view.fit) fitWhenReady();
  if (view.camera) {
    setCamera(view.camera);
    return;
  }
  const focus = frameId ?? view.frame;
  if (focus && canvas.layout.frames.has(focus)) {
    flyToFrame(focus, { instant: true });
    return;
  }
  flyTo(canvas.layout.bounds, { instant: true });
}

/**
 * Reads whether resolved board notes show, and the toolbar's side, from the saved options.
 */
async function loadOptions() {
  const response = await fetch('/_/api/options');
  if (!response.ok) return;
  const options = await response.json();
  canvas.showResolved = options.showResolved;
  showToolbarSide(options.toolbarSide);
}
