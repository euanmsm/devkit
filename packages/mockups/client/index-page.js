// ============================================================================
// Index Page
// ============================================================================
//
// Lists every board as a card with a live, scaled-down view of its canvas,
// its title, description, frame count and open comments.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { fetchBoards } from './api.js';
import { ICONS } from './icons.js';
import { showMiniBoard } from './mini-board.js';
import { serverEvents } from './server-events.js';
import { toggleTheme } from './theme.js';

/**
 * Draws the index, and draws it again when any board changes.
 */
export async function showIndexPage() {
  document.title = 'Mockups';
  document.body.className = 'ix-page';
  document.body.innerHTML = INDEX_MARKUP;
  document.querySelector('[data-act="theme"]').onclick = toggleTheme;
  await drawCards();
  const events = serverEvents();
  events.addEventListener('board', (event) => redrawBoard(event.data.trim()));
  events.addEventListener('comments', drawCards);
}

// ---- Helpers ----------------------------------------------------------------

const INDEX_MARKUP = `
  <main class="ix">
    <header class="cv-chrome ix-head">
      <div>
        <h1>Boards</h1>
        <p class="ix-summary"></p>
      </div>
      <button class="cv-icon-btn" data-act="theme" title="Light or dark">${ICONS.theme}</button>
    </header>
    <div class="ix-grid"></div>
  </main>`;

/**
 * Fetches the boards and draws a card for each, leaving drawn cards where they are.
 */
async function drawCards() {
  const boards = await fetchBoards();
  const grid = document.querySelector('.ix-grid');
  document.querySelector('.ix-summary').textContent = summaryOf(boards);
  const drawn = new Map(
    [...grid.children].map((card) => [card.dataset.board, card]),
  );
  const ids = new Set(boards.map((board) => board.id));
  for (const [id, card] of drawn) if (!ids.has(id)) card.remove();
  for (const board of boards) {
    const card = drawn.get(board.id) ?? grid.appendChild(newCard(board));
    fillCard(card, board);
  }
}

/**
 * Draws one board's card afresh, preview and all.
 *
 * @param id - The board's id
 */
function redrawBoard(id) {
  document.querySelector(`.ix-card[data-board="${CSS.escape(id)}"]`)?.remove();
  drawCards();
}

/**
 * Describes how many boards and frames there are.
 *
 * @param boards - Every board's summary
 * @returns A line such as "3 boards, 24 frames", or how to start one when there are none
 */
function summaryOf(boards) {
  if (!boards.length)
    return 'No boards yet. Agents add them with npm run boards.';
  const frames = boards.reduce((sum, board) => sum + board.frames, 0);
  return `${countOf(boards.length, 'board')}, ${countOf(frames, 'frame')}`;
}

/**
 * Builds a board's card, its preview drawn once it scrolls into view.
 *
 * @param board - The board's summary
 * @returns The card element
 */
function newCard(board) {
  const card = document.createElement('a');
  card.className = 'ix-card';
  card.href = `/${encodeURIComponent(board.id)}`;
  card.dataset.board = board.id;
  card.innerHTML = `
    <div class="ix-preview"></div>
    <div class="ix-meta">
      <h2 class="ix-title"></h2>
      <p class="ix-desc"></p>
      <div class="ix-facts"><span class="ix-frames"></span><span class="ix-open"></span></div>
    </div>`;
  const preview = card.querySelector('.ix-preview');
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    showMiniBoard(preview, board.id);
  }).observe(preview);
  return card;
}

/**
 * Writes a board's title, description and counts into its card.
 *
 * @param card - The card element
 * @param board - The board's summary
 */
function fillCard(card, board) {
  card.querySelector('.ix-title').textContent = board.title;
  card.querySelector('.ix-desc').textContent = board.description ?? '';
  card.querySelector('.ix-frames').textContent = countOf(board.frames, 'frame');
  const open = card.querySelector('.ix-open');
  open.innerHTML = board.open
    ? `${ICONS.comment}${escapeHtml(String(board.open))} open`
    : '';
  open.hidden = !board.open;
}

/**
 * Words a count with its noun, plural when it isn't one.
 *
 * @param count - The number
 * @param noun - The singular noun
 * @returns Words such as "1 frame" or "3 boards"
 */
function countOf(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
