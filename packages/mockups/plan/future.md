# Sending comments straight into a Claude session — design

> Written while this package lived in Curricular as `packages/mockups`. Paths
> such as `packages/mockups/pages/` are now `.mockups/pages/`, and
> `npm run comments:mockups` is now `npx mockups comments`. The decisions still
> hold.

Without this, comments wait on disk until someone asks Claude to pick them up.
This connects the mockups to a running Claude Code session, so each new comment
arrives in that session as a message and Claude acts on it straight away. It
uses Claude Code **channels**: an MCP server that pushes messages into a
session. The [README](README.md#sending-comments-straight-to-a-claude-session)
covers setting it up, and [PLAN.md](PLAN.md) covers the rest of the package.

## What it does

1. Run `claude` in the repo as usual. A shell function, shown in the README,
   adds the channels flag, so every terminal session here also accepts mockup
   comments.
2. In the comment bar, click "Connect session" and pick that session from the
   list of running ones.
3. Every comment saved from then on is sent into that session. The message holds
   the note, the state path, the HTML file to edit, the element's text and
   selector, and the comment ID. Claude edits the file and resolves the comment
   with the usual script, and the pin turns grey.
4. The connection ends when you click "Disconnect", when the session ends, or
   when the mockups server stops.

## The parts

```
Browser overlay ──PUT /_/api/sessions/connected──▶ Mockups server
                ◀──── `session` events on /_/events ──┘   │
                                                          │ held-open request,
                                                          │ one per session
Claude session ◀─ channel message ─ mcp/channel.mjs ◀─────┘
```

### The channel server, `mcp/channel.mjs`

A small MCP server that Claude Code starts for each session, from the repo's
`.mcp.json`. It does three things:

- **Declares itself a channel.** It uses the official MCP SDK's `Server` and
  `StdioServerTransport`, with
  `capabilities: { experimental: { "claude/channel": {} } }` and no tools, so it
  only pushes. Its `instructions` string tells Claude what the messages are and
  what to do with them (below).
- **Registers with the mockups server** by opening one request,
  `GET /_/sessions/listen?id=<id>&name=<name>`, and keeping it open. The ID is
  random, made at start. The name is what the list in the browser shows: the
  repo folder name, the git branch and the start time, such as
  `curricular · feat/recall · 14:02`.
- **Turns each comment into a channel message.** The server sends comments down
  the open request as server-sent events, and the channel server passes each one
  on as a `notifications/claude/channel` notification.

If the request fails or closes (the mockups server isn't running, or it
restarted), it tries again every 2 seconds with the same ID, so starting the
mockups server after Claude works fine. `.mcp.json` loads `.env`, which gives
the channel server `MOCKUPS_PORT`, so each worktree's sessions talk to that
worktree's mockups server.

The message Claude sees looks like this. `meta` keys become attributes on the
tag, and may only use letters, digits and underscores:

```
<channel source="mockups" state="/classes/[classId]/results"
  file="packages/mockups/pages/classes/[classId]/results.html"
  comment_id="c_ab12cd">
Remove the "Live tasks" heading.
Element: "Live tasks" (main > section:nth-of-type(2) > h2)
</channel>
```

The `instructions` string says: each mockups channel message is a comment on a
mockup state. Edit the named file to do what the note asks, then run
`npm run comments:mockups -- resolve <comment_id> "<what changed>"`. If the note
is unclear, ask in chat and leave the comment open. Never edit a
`*.comments.json` file by hand.

### Sessions on the mockups server, `server/sessions.mjs`

Keeps the list of registered sessions in memory, and which one, if any, is
connected. Nothing is written to disk, so restarting the server clears the
connection.

| Address                         | What it does                                                                                                                                             |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /_/sessions/listen`        | Held open by a channel server. Adds the session to the list. When the request closes, removes it, and clears the connection if it was the connected one. |
| `GET /_/api/sessions`           | Returns `{ sessions: [{ id, name }], connected: id or null }` for the overlay.                                                                           |
| `PUT /_/api/sessions/connected` | Body `{ id }` connects that session. `{ id: null }` disconnects.                                                                                         |

Any change to the list or the connection sends a `session` event on the
`/_/events` stream, so every open tab redraws its button. Held-open listen
requests get a heartbeat, so a dead connection is noticed.

When the comments API adds a comment, it hands the comment to the connected
session's request as one event, with the state path and the state's HTML file.
Edits and deletions aren't sent, and nothing is sent when no session is
connected.

### The overlay button, `overlay/session.js`

A button in the comment bar:

- Not connected: "Connect session". Clicking opens a list of the registered
  sessions. If none are running, the list says to start one by running `claude`
  in a terminal.
- Connected: a green dot and the session's name. Clicking opens a menu with
  "Disconnect" and the other sessions to switch to.

It reads the sessions when the page loads, on every `session` event, and
whenever the event stream reconnects after the server restarts.

### Setup

- **`.mcp.json`** at the repo root lists the channel server.
- **A `claude` shell function in `~/.zshrc`**, which lives in your own shell
  config, not the repo. Claude Code has no setting that turns on a channel we
  wrote ourselves, only the command-line flag, so the function adds the flag. It
  only does so inside a repo whose `.mcp.json` lists the `mockups` server, so
  `claude` behaves normally everywhere else. The README shows it.
- **`.claude/settings.json`** allows `npm run comments:mockups`, so resolving a
  comment doesn't stop for a permission prompt.
- **`.claude/rules/mockup-comments.md`** says comments that arrive as mockups
  channel messages follow the same steps.

## Decisions taken to keep it simple

- **Only new comments are sent.** Edits and deletions stay in the file. Claude
  reads the file when it acts, so a quick edit before then is still seen.
- **Comments typed while disconnected aren't sent on connect.** They wait for
  the on-request flow, `npm run comments:mockups`.
- **One connection per mockups server, not per tab.** Every open tab shows and
  changes the same connection.
- **No reply tool.** Comments have no threads, and the rule already says to ask
  in chat when a note is unclear. Claude resolves through the script, so there's
  one way to resolve.
- **No "delivered" state.** Claude Code doesn't confirm delivery. If Claude is
  busy, messages queue and arrive together on its next turn. The pin turning
  grey is the confirmation.

## Things to know about channels

These come from <https://code.claude.com/docs/en/channels-reference.md> and
<https://code.claude.com/docs/en/mcp.md>, as of November 2026.

- **It's a research preview.** The flag and message format may change, and they
  don't appear in `claude --help`.
- **The flag shows a warning screen each time,** because the channel isn't on
  Anthropic's approved list. With the shell function, that means every terminal
  session in this repo starts with it, and it can't be turned off. The first run
  also asks to approve the `.mcp.json` server.
- **Sessions not started from a terminal don't get the flag.** The desktop app,
  the IDE extension and `claude -p` don't use the shell function. They still
  start the channel server but can't receive its messages, so the channel server
  only registers when `MOCKUPS_CHANNEL=1` is set, which only the function sets.
  That keeps them out of the list.
- **Every terminal session in the repo appears in the list.** With several
  running, the names (folder, branch, start time) tell them apart.
- **It needs a claude.ai login or a Console API key.** It doesn't work through
  Bedrock, Vertex or Foundry, or with `claude -p`. On Team and Enterprise plans
  an admin has to turn channels on.
- **The protocol note.** Claude Code now asks stdio servers for the 2026-07-28
  MCP protocol by default, and a channel server that agrees to it isn't
  registered as a channel. Two guards keep us on the older handshake: the 1.x
  SDK, pinned to an exact version in this package, which doesn't offer the new
  protocol, and `MCP_PROTOCOL_NEGOTIATION=legacy`, which Claude Code itself
  reads.
- **`/clear` and `/resume`.** The docs don't say whether they restart MCP
  servers. If they do, the session gets a new ID and the connection drops, and
  you connect again.
