// ============================================================================
// Session Button
// ============================================================================
//
// The board page's button that connects a running Claude session, so new
// comments go straight to it, with its menu of sessions to connect or drop.

import { escapeHtml } from '/_/overlay/escape-html.js';
import { ICONS } from './icons.js';
import { placeMenu } from './menu-place.js';
import { serverEvents } from './server-events.js';

/**
 * Draws the session buttons now and again whenever the sessions change.
 */
export function watchSessions() {
  const stream = serverEvents();
  stream.addEventListener('session', refreshSessions);
  stream.addEventListener('open', refreshSessions);
  document.addEventListener('pointerdown', closeMenuOutside);
  refreshSessions();
}

/**
 * Opens the session menu beside a button, or closes it when already open.
 *
 * @param button - The session button pressed
 */
export function toggleSessionMenu(button) {
  if (closeMenu()) return;
  const menu = document.createElement('div');
  menu.className = 'cv-chrome cv-menu cv-session-menu';
  menu.innerHTML = menuHtml();
  for (const item of menu.querySelectorAll('[data-session]')) {
    item.onclick = () => chooseSession(item.dataset.session || null);
  }
  document.body.append(menu);
  placeMenu(menu, button);
}

// ---- Helpers ----------------------------------------------------------------

let known = { sessions: [], connected: null };

/**
 * Reads the sessions and redraws the buttons, hiding them when the server can't say.
 */
async function refreshSessions() {
  try {
    const response = await fetch('/_/api/sessions');
    drawButtons(response.ok ? await response.json() : null);
  } catch {
    drawButtons(null);
  }
}

/**
 * Draws each button as "Connect session", or a green dot and the session's name.
 *
 * @param reply - The sessions reply, or null when it could not be read
 */
function drawButtons(reply) {
  if (reply) known = reply;
  const connected = connectedSession();
  for (const button of document.querySelectorAll('.cv-session')) {
    button.hidden = !reply;
    button.innerHTML = connected
      ? `<span class="cv-dot"></span><span>${escapeHtml(connected.name)}</span>`
      : `${ICONS.session}<span>Connect session</span>`;
    button.title = connected
      ? `Connected to ${connected.name}`
      : 'Send new comments to a Claude session';
  }
}

/**
 * Builds the menu's items: Disconnect when connected, then every other session.
 *
 * @returns The menu's HTML
 */
function menuHtml() {
  const items = known.sessions
    .filter((session) => session.id !== known.connected)
    .map(
      (session) =>
        `<button data-session="${escapeHtml(session.id)}">${escapeHtml(session.name)}</button>`,
    );
  if (connectedSession()) {
    items.unshift(`<button data-session="">Disconnect</button>`);
  }
  if (!known.sessions.length) {
    items.push(
      `<p>No sessions running. Run <code>claude</code> in a terminal to start one.</p>`,
    );
  }
  return items.join('');
}

/**
 * Connects the chosen session, or disconnects, then redraws the buttons.
 *
 * @param id - The session's id, or null to disconnect
 */
async function chooseSession(id) {
  closeMenu();
  await fetch('/_/api/sessions/connected', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  });
  await refreshSessions();
}

/**
 * Closes the menu when a press lands outside it and its buttons.
 *
 * @param event - The pointer down
 */
function closeMenuOutside(event) {
  if (event.target.closest?.('.cv-session-menu, .cv-session')) return;
  closeMenu();
}

/**
 * Closes the menu, if one is open.
 *
 * @returns True when a menu was open
 */
function closeMenu() {
  const menu = document.querySelector('.cv-session-menu');
  menu?.remove();
  return Boolean(menu);
}

/**
 * Finds the connected session in the list.
 *
 * @returns The connected session, or undefined when none is connected
 */
function connectedSession() {
  return known.sessions.find((session) => session.id === known.connected);
}
