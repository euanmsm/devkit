// ============================================================================
// Session Button
// ============================================================================
//
// The toolbar button that connects a running Claude session, so new comments
// go straight to it, with its menu of sessions to connect, switch or drop.

import { connectSession, fetchSessions } from './api.js';
import { placeMenuByBar } from './bar-place.js';
import { escapeHtml } from './escape-html.js';
import { ICONS } from './icons.js';
import { closePopovers } from './popovers.js';
import { overlay } from './shared.js';

/**
 * Reads the sessions from the server and redraws the button, hidden when they can't be read.
 */
export async function refreshSessions() {
  if (!overlay.root?.querySelector('.mk-session')) return;
  try {
    drawSessionButton(await fetchSessions());
  } catch {
    drawSessionButton(null);
  }
}

// ---- Helpers ----------------------------------------------------------------

let known = { sessions: [], connected: null };

/**
 * Draws the button as "Connect session", or a green dot and the connected session's name.
 * On a left or right bar only the plug icon or the dot shows.
 *
 * @param reply - The sessions reply, or null when it could not be read
 */
function drawSessionButton(reply) {
  const button = overlay.root?.querySelector('.mk-session');
  if (!button) return;
  button.hidden = !reply;
  if (!reply) return;
  known = reply;
  const connected = connectedSession();
  button.innerHTML = connected
    ? `<span class="mk-dot"></span><span class="mk-session-name mk-label">${escapeHtml(connected.name)}</span>`
    : `${ICONS.plug}<span class="mk-label">Connect session</span>`;
  button.title = connected
    ? `Connected session: ${connected.name}`
    : 'Send new comments to a Claude session';
  button.onclick = openSessionMenu;
}

/**
 * Opens the session menu beside the button, away from the bar's edge, or closes it when already open.
 */
function openSessionMenu() {
  const existing = overlay.root.querySelector('.mk-menu');
  closePopovers();
  if (existing?.dataset.kind === 'session') return;
  const menu = document.createElement('div');
  menu.className = 'mk-menu mk-session-menu';
  menu.dataset.kind = 'session';
  menu.innerHTML = sessionMenuHtml();
  menu.querySelectorAll('[data-session]').forEach((item) => {
    item.onclick = () => chooseSession(item.dataset.session || null);
  });
  const button = overlay.root.querySelector('.mk-session');
  menu.style.minWidth = `${button.getBoundingClientRect().width}px`;
  overlay.root.append(menu);
  placeMenuByBar(menu, button);
}

/**
 * Builds the menu's items: Disconnect when connected, then every other session.
 *
 * @returns The menu's HTML
 */
function sessionMenuHtml() {
  const others = known.sessions.filter((s) => s.id !== known.connected);
  const items = others.map(
    (s) =>
      `<button data-session="${escapeHtml(s.id)}"><span>${escapeHtml(s.name)}</span></button>`,
  );
  if (connectedSession())
    items.unshift(`<button data-session=""><span>Disconnect</span></button>`);
  if (!known.sessions.length)
    items.push(
      `<p>No sessions running. Run <code>claude</code> in a terminal to start one.</p>`,
    );
  return items.join('');
}

/**
 * Connects the chosen session, or disconnects, then redraws the button.
 *
 * @param id - The session's id, or null to disconnect
 */
async function chooseSession(id) {
  closePopovers();
  try {
    drawSessionButton(await connectSession(id));
  } catch {
    await refreshSessions();
  }
}

/**
 * Finds the connected session in the list.
 *
 * @returns The connected session, or undefined when none is connected
 */
function connectedSession() {
  return known.sessions.find((s) => s.id === known.connected);
}
