// ============================================================================
// Live
// ============================================================================
//
// Keeps the board page in step with the server's events: a changed board is
// fetched again, changed board notes or options redraw the pins, and a
// changed toolbar side or theme shows at once.

import { refreshBoard, refreshBoardNotes } from './board-data.js';
import { drawBoardNotes } from './board-notes.js';
import { canvas } from './canvas.js';
import { serverEvents } from './server-events.js';
import { showTheme } from './theme.js';
import { showToolbarSide } from './toolbar-side.js';

/**
 * Listens to the server's events for the open board.
 */
export function listenForBoardChanges() {
  const events = serverEvents();
  events.addEventListener('board', (event) => {
    if (event.data.trim() === canvas.boardId) refreshBoard();
  });
  events.addEventListener('comments', (event) => {
    if (event.data.trim() === `/${canvas.boardId}`) refreshBoardNotes();
  });
  events.addEventListener('options', (event) => {
    const options = JSON.parse(event.data);
    canvas.showResolved = options.showResolved;
    showToolbarSide(options.toolbarSide);
    showTheme(options.theme);
    drawBoardNotes();
  });
}
