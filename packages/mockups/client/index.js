// ============================================================================
// Mockup Index
// ============================================================================
//
// Fills the index page from the mockups API: a file tree of pages and their
// states in the sidebar, and a card with a live thumbnail for each page.

document.addEventListener('DOMContentLoaded', showIndex);

/**
 * Loads the pages, draws the tree and cards, and redraws when a page changes.
 */
async function showIndex() {
  drawIndex(await fetchMockups());
  scaleThumbnails();
  new EventSource('/_/events').addEventListener('reload', () =>
    location.reload(),
  );
}

// ---- Helpers ----------------------------------------------------------------

const THUMB_WIDTH = 1440;

/**
 * Fetches every page and its states.
 *
 * @returns The pages, sorted by path
 * @throws When the server replies with an error status
 */
async function fetchMockups() {
  const response = await fetch('/_/api/mockups');
  if (!response.ok)
    throw new Error(`GET /_/api/mockups failed with ${response.status}`);
  return response.json();
}

/**
 * Draws the summary line, the tree and the cards, or one line when there are no pages.
 *
 * @param pages - The pages from the mockups API
 */
function drawIndex(pages) {
  const summary = document.querySelector('.lib-summary');
  if (!pages.length) {
    summary.textContent =
      'No pages yet. Add a folder with a page.json under .mockups/pages/.';
    return;
  }
  const stateCount = pages.reduce((sum, page) => sum + page.states.length, 0);
  summary.textContent = `${countOf(pages.length, 'page')}, ${countOf(stateCount, 'state')}. Click a page to open its first state.`;
  document.querySelector('.tree').innerHTML = pages.map(folderHtml).join('');
  document.querySelector('.lib-pages').innerHTML = pages.map(cardHtml).join('');
}

/**
 * Words a count with its noun, plural when it isn't one.
 *
 * @param count - The number
 * @param noun - The singular noun
 * @returns Words such as "1 page" or "3 states"
 */
function countOf(count, noun) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/**
 * Builds a page's folder in the tree, holding its states as files.
 *
 * @param page - The page
 * @returns The folder's HTML
 */
function folderHtml(page) {
  const files = page.states
    .map(
      (s) =>
        `<a class="tree-row" href="${escapeHtml(s.path)}" title="${escapeHtml(s.path)}"><span class="tree-icon">◇</span><span>${escapeHtml(s.name)}</span></a>`,
    )
    .join('');
  return `
    <details open>
      <summary class="tree-row tree-folder" title="${escapeHtml(page.path)}"><span class="tree-chev">▼</span><span class="tree-icon">▣</span><span>${escapeHtml(page.path)}</span></summary>
      <div class="tree-states">${files}</div>
    </details>`;
}

/**
 * Builds a page's card: a live thumbnail of its first state, its path and its state names.
 *
 * @param page - The page
 * @returns The card's HTML
 */
function cardHtml(page) {
  const first = escapeHtml(page.states[0]?.path ?? '');
  return `
    <a class="lib-card" href="${first}">
      <div class="lib-thumb"><iframe src="${first}" loading="lazy" tabindex="-1" title="${escapeHtml(page.path)}"></iframe></div>
      <span class="lib-card-path">${escapeHtml(page.path)}</span>
      <span class="lib-card-states">${page.states.map((s) => escapeHtml(s.name)).join(' · ')}</span>
    </a>`;
}

/**
 * Scales each thumbnail's full-size iframe down to its card's width.
 */
function scaleThumbnails() {
  for (const thumb of document.querySelectorAll('.lib-thumb')) {
    new ResizeObserver(([entry]) =>
      thumb.style.setProperty(
        '--thumb-scale',
        String(entry.contentRect.width / THUMB_WIDTH),
      ),
    ).observe(thumb);
  }
}

/**
 * Escapes the characters HTML treats as markup.
 *
 * @param text - Any text
 * @returns The text with &, <, >, " and ' escaped
 */
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}
