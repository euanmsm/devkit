// ============================================================================
// Board Markup
// ============================================================================
//
// The board page's fixed elements: the canvas, the header across its top, the
// controls and the full screen layer.

import { ICONS } from './icons.js';

/** The board page's HTML, filled in once the board loads. */
export const BOARD_MARKUP = `
  <main class="cv-viewport">
    <div class="cv-world"></div>
    <header class="cv-chrome cv-header">
      <a class="cv-back" href="/" title="Back to boards">${ICONS.back}<span>Boards</span></a>
      <span class="cv-sep"></span>
      <button class="cv-header-btn" data-header="board" aria-haspopup="menu" aria-expanded="false" title="Board">
        <span class="cv-header-title"></span><span class="cv-count" hidden></span>${ICONS.chevron}
      </button>
      <button class="cv-header-btn" data-header="frames" aria-haspopup="menu" aria-expanded="false" title="Frames (L)">
        ${ICONS.frames}<span>Frames</span><span class="cv-header-total"></span>${ICONS.chevron}
      </button>
      <div class="cv-header-end">
        <div class="cv-hint">Click an element in a frame, or empty canvas for a board note <kbd class="mk-kbd__kbd">Esc</kbd></div>
        <div class="cv-header-selection" hidden></div>
      </div>
    </header>
    <div class="cv-chrome cv-controls">
      <button class="cv-icon-btn" data-act="zoom-out" title="Zoom out (−)">${ICONS.minus}</button>
      <button class="cv-zoom-level" data-act="zoom-reset" title="Zoom to 100% (⇧0)">100%</button>
      <button class="cv-icon-btn" data-act="zoom-in" title="Zoom in (+)">${ICONS.plus}</button>
      <button class="cv-icon-btn" data-act="fit" title="Fit the board (⇧1)">${ICONS.fit}</button>
      <span class="cv-sep"></span>
      <button class="cv-icon-btn" data-act="wheel-mode" data-mode="mouse" aria-pressed="true" title="Mouse: the wheel scrolls frames">${ICONS.mouse}</button>
      <button class="cv-icon-btn" data-act="wheel-mode" data-mode="trackpad" aria-pressed="false" title="Trackpad: two fingers pan, pinch zooms">${ICONS.trackpad}</button>
      <span class="cv-sep"></span>
      <button class="cv-comment-btn" data-act="comment" aria-pressed="false" title="Comment (C)">${ICONS.comment}<span>Comment</span><kbd class="mk-kbd__kbd mk-kbd__inverse">C</kbd></button>
      <button class="cv-icon-btn" data-act="theme" title="Light or dark (T)">${ICONS.theme}</button>
      <button class="cv-icon-btn" data-act="toolbar-side" title="Move the toolbar (M)">${ICONS.dock}</button>
      <button class="cv-text-btn cv-session" data-act="session" hidden></button>
    </div>
  </main>
  <div class="cv-full">
    <header class="cv-chrome cv-header cv-full-header">
      <button class="cv-back" data-act="back" title="Back to the canvas (Esc)">${ICONS.back}<span>Canvas</span></button>
      <span class="cv-sep"></span>
      <span class="cv-full-board"></span>
      <span class="cv-full-slash">/</span>
      <button class="cv-header-btn" data-full="section" aria-haspopup="menu" aria-expanded="false">
        <span class="cv-full-section"></span>${ICONS.chevron}
      </button>
      <span class="cv-full-slash">/</span>
      <button class="cv-header-btn" data-full="frame" aria-haspopup="menu" aria-expanded="false">
        <span class="cv-full-frame"></span><span class="cv-count" hidden></span>${ICONS.chevron}
      </button>
      <span class="cv-sep"></span>
      <button class="cv-icon-btn" data-act="previous" title="Previous frame (←)">${ICONS.back}</button>
      <span class="cv-full-position"></span>
      <button class="cv-icon-btn" data-act="next" title="Next frame (→)">${ICONS.next}</button>
      <span class="cv-sep"></span>
      <div class="cv-full-info">
        <code class="cv-full-route"></code><span class="cv-full-desc"></span>
        <button class="cv-icon-btn" data-full="notes" aria-haspopup="menu" aria-expanded="false" title="Notes">${ICONS.info}</button>
      </div>
      <div class="cv-hint">Click an element to comment on it <kbd class="mk-kbd__kbd">Esc</kbd></div>
      <div class="cv-full-actions">
        <button class="cv-comment-btn" data-act="comment" aria-pressed="false" title="Comment (C)">${ICONS.comment}<span>Comment</span><span class="cv-count" hidden></span><kbd class="mk-kbd__kbd mk-kbd__inverse">C</kbd></button>
        <button class="cv-icon-btn" data-act="theme" title="Light or dark (T)">${ICONS.theme}</button>
        <button class="cv-text-btn cv-session" data-act="session" hidden></button>
      </div>
    </header>
  </div>`;
