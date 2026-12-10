# Sending comments straight into a Claude session — design

Without this, comments wait on disk until someone asks Claude to pick them up.
This connects the mockups to a running Claude Code session, so each new comment
arrives in that session as a message and Claude acts on it straight away. It
uses Claude Code **channels**: an MCP server that pushes messages into a
session. The
[setup guide](setup.md#8-send-comments-straight-to-a-claude-session) covers
setting it up, and [PLAN.md](PLAN.md) covers the rest of the package. The
channel server and the sessions live in `@euanmsm/comments`, and
`comments channel` runs the channel server. It serves Storybook and the web app
as well as the mockups server.

## What it does

1. Run `claude` in the repo as usual. A shell function, shown in the comments
   package's README, adds the channels flag, so every terminal session here also
   accepts comments.
2. Beside the canvas's controls, click "Connect session" and pick that session
   from the list of running ones. Storybook's and the web app's comment toolbars
   have the same button.
3. Every comment saved from then on is sent into that session. The message holds
   the note, the comment's address, the file to edit, the element's text and
   selector (or a board note's point), and the comment ID. Claude edits the file
   and resolves the comment with `npx comments resolve`, and the pin turns grey.
4. The connection ends when you click "Disconnect", when the session ends, or
   when the server stops.

## The parts

```
Canvas or toolbar ──PUT /_/api/sessions/connected──▶ Mockups server
                  ◀──── `session` events on /_/events ──┘   │ lists itself in
                                                            │ .comments/.local/
                                                            │ servers/mockups.json
                                                            │
                                                            │ held-open request,
                                                            │ one per session
Claude session ◀─ channel message ─ mcp/channel.mjs ◀───────┘
```

### The channel server, `mcp/channel.mjs`

A small MCP server in `@euanmsm/comments` that Claude Code starts for each
session, from the repo's `.mcp.json`, as `npx --no-install comments channel`.
Its MCP name is `comments`. It does three things:

- **Declares itself a channel.** It uses the official MCP SDK's `Server` and
  `StdioServerTransport`, with
  `capabilities: { experimental: { "claude/channel": {} } }` and no tools, so it
  only pushes. Its `instructions` string tells Claude what the messages are and
  what to do with them (below).
- **Registers with every running dev server** (the mockups server, Storybook and
  the web app) by opening one request to each,
  `GET /_/sessions/listen?id=<id>&name=<name>`, and keeping it open. The ID is
  random, made at start. The name is what the list in the browser shows: the
  repo folder name, the git branch and the start time, such as
  `my-app · feat/recall · 14:02`.
- **Turns each comment into a channel message.** Each server sends comments down
  the open request as server-sent events, and the channel server passes each one
  on as a `notifications/claude/channel` notification.

It finds the servers in `.comments/.local/servers/`. Each dev server writes its
own file there when it starts listening, `<source>.json` with its port and
process ID, and deletes it when it stops. No server touches another's file, so
servers stopping together leave nothing behind. The channel server watches that
folder and checks it every 2 seconds, so it connects to a server that starts
after Claude, and drops one that stopped or whose process died. If a request
fails or closes (the server restarted, say), it tries again every 2 seconds with
the same ID. No port variables are needed, and because the folder sits in each
worktree's own `.comments/`, each worktree's sessions talk to that worktree's
servers.

The message Claude sees looks like this. `meta` keys become attributes on the
tag, and may only use letters, digits and underscores:

```
<channel source="mockups" address="/explain-it/step-card"
  file=".mockups/boards/explain-it/step-card.html"
  comment_id="c_ab12cd">
Remove the "Live tasks" heading.
Element: "Live tasks" (main > section:nth-of-type(2) > h2)
</channel>
```

`source` is the server's source, its file's name in `servers/`: `mockups`,
`storybook` or `app`. `file` is relative to the repo's root. For a mockup, an
address of `/<board>/<frame>` is a frame and `file` its HTML. An address of
`/<board>` is a board note, `file` is the board's `board.json`, and the second
line reads `Board note at x, y`. For Storybook, `file` is the story file. For
the app, `address` is the page's route pattern and `file` its page file.

A message can end with one more line, a hint on how to act on it. The mockups
server sends one with each board note: the file is the board's `board.json`,
which only `npm run boards` changes. Other sources take their hint from
`.comments/config.json`, under `sources.<source>.hint`, and Storybook and the
app have defaults: the story usually shows a component or page where the change
belongs, and the app's address is a route pattern. A hint the server sends wins
over the config's.

The `instructions` string is the same for every source. It says what the
attributes mean, to make the change in the named file, guided by the hint, then
run `npx comments resolve <comment_id> "<what changed>"`. If the note is
unclear, Claude asks in chat and leaves the comment open. It never edits a
`*.comments.json` file by hand.

### Sessions on each server, `server/sessions.mjs`

Keeps the list of registered sessions in memory, and which one, if any, is
connected. Nothing is written to disk, so restarting the server clears the
connection. The mockups server answers these addresses itself, and Storybook and
the web app answer them through the comments plugin.

| Address                         | What it does                                                                                                                                             |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /_/sessions/listen`        | Held open by a channel server. Adds the session to the list. When the request closes, removes it, and clears the connection if it was the connected one. |
| `GET /_/api/sessions`           | Returns `{ sessions: [{ id, name }], connected: id or null }`.                                                                                           |
| `PUT /_/api/sessions/connected` | Body `{ id }` connects that session. `{ id: null }` disconnects.                                                                                         |

Any change to the list or the connection sends a `session` event on the
`/_/events` stream, so every open tab redraws its button. Held-open listen
requests get a heartbeat, so a dead connection is noticed.

When the comments API adds a comment, it hands the comment to the connected
session's request as one event, with its address and the file to edit. Edits and
deletions aren't sent, and nothing is sent when no session is connected.

### The session button

On the board canvas, `client/session-button.js` draws the button beside the
controls and in the full screen header. In Storybook and the app, the overlay's
toolbar draws it with `overlay/session.js`. Both work the same way:

- Not connected: "Connect session". Clicking opens a list of the registered
  sessions. If none are running, the list says to start one by running `claude`
  in a terminal.
- Connected: a green dot and the session's name. Clicking opens a menu with
  "Disconnect" and the other sessions to switch to.

It reads the sessions when the page loads, on every `session` event, and
whenever the event stream reconnects after the server restarts.

### Setup

- **`.mcp.json`** at the repo root lists the channel server as `comments`.
  `comments init`, which `mockups init` runs first, adds it.
- **A `claude` shell function in `~/.zshrc`**, which lives in your own shell
  config, not the repo. Claude Code has no setting that turns on a channel we
  wrote ourselves, only the command-line flag, so the function adds the flag. It
  only does so inside a repo whose `.mcp.json` lists the `comments` server, so
  `claude` behaves normally everywhere else. The comments package's README shows
  it.
- **The `mockups` skill** says comments that arrive as channel messages follow
  the same steps.

## Decisions taken to keep it simple

- **Only new comments are sent.** Edits and deletions stay in the file. Claude
  reads the file when it acts, so a quick edit before then is still seen.
- **Comments typed while disconnected aren't sent on connect.** They wait for
  the on-request flow, `npm run comments`.
- **One connection per server, not per tab.** Every open tab shows and changes
  the same connection.
- **No reply tool.** Comments have no threads, and the rule already says to ask
  in chat when a note is unclear. Claude resolves through
  `npx comments resolve`, so there's one way to resolve.
- **No "delivered" mark.** Claude Code doesn't confirm delivery. If Claude is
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
  only registers when `COMMENTS_CHANNEL=1` is set, which only the function sets.
  That keeps them out of the list.
- **Every terminal session in the repo appears in the list.** With several
  running, the names (folder, branch, start time) tell them apart.
- **It needs a claude.ai login or a Console API key.** It doesn't work through
  Bedrock, Vertex or Foundry, or with `claude -p`. On Team and Enterprise plans
  an admin has to turn channels on.
- **The protocol note.** Claude Code asks stdio servers for the 2026-07-28 MCP
  protocol by default, and a channel server that agrees to it isn't registered
  as a channel. Two guards keep the older handshake: the 1.x SDK, pinned to an
  exact version in `@euanmsm/comments`, which doesn't offer the new protocol,
  and `MCP_PROTOCOL_NEGOTIATION=legacy`, which Claude Code itself reads.
- **`/clear` and `/resume`.** The docs don't say whether they restart MCP
  servers. If they do, the session gets a new ID and the connection drops, and
  you connect again.
