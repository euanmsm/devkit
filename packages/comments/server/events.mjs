// ============================================================================
// Events
// ============================================================================
//
// Streams server-sent events to every open `/_/events` request: `comments`
// with the address when a comments file changes, `options` with the saved
// options, `session` when the Claude sessions change, and whatever else the
// server running it sends, such as the mockups' `reload` and `board`.

/**
 * Holds a request open as a server-sent event stream.
 *
 * @param response - The response to stream on
 */
export function openEventStream(response) {
  response.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  response.write(': connected\n\n');
  eventClients.add(response);
  response.on('close', () => eventClients.delete(response));
}

/**
 * Sends a named event to every open stream shortly, merging the repeats one save fires.
 *
 * @param event - The event name
 * @param data - The event's data, on one line
 */
export function sendEvent(event, data) {
  scheduleEvent(event, data);
}

/**
 * Writes one chunk to every open event stream at once, such as a heartbeat's `: ping`.
 *
 * @param chunk - The text to write
 */
export function writeToClients(chunk) {
  for (const client of eventClients) client.write(chunk);
}

// ---- Helpers ----------------------------------------------------------------

const EVENT_DELAY_MS = 50;
const eventClients = new Set();
const pendingEvents = new Map();

/**
 * Sends an event shortly, merging the repeats one save fires.
 *
 * @param event - The event name
 * @param data - The event's data
 */
function scheduleEvent(event, data) {
  const key = `${event}\n${data}`;
  clearTimeout(pendingEvents.get(key));
  const timer = setTimeout(() => {
    pendingEvents.delete(key);
    writeToClients(`event: ${event}\ndata: ${data}\n\n`);
  }, EVENT_DELAY_MS);
  pendingEvents.set(key, timer);
}
