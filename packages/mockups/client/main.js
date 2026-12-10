// ============================================================================
// Mockups App
// ============================================================================
//
// The one page behind `/`, `/<board>` and `/<board>/<frame>`: reads the
// address and shows the index, or a board's canvas with any frame full screen.

import { showBoardPage } from './board-page.js';
import { showIndexPage } from './index-page.js';
import { readRoute } from './route.js';

const { board, frame } = readRoute(location.pathname);
if (board) showBoardPage(board, frame);
else showIndexPage();
