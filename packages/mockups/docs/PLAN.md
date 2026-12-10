# Mockups — design

Mockups are plain HTML files that use the repo's real styles, laid out as frames
on boards you pan and zoom. Comments typed in the browser are saved as JSON
files in `.comments/mockups/`. When you ask, Claude reads the open comments,
makes the changes, and marks each one resolved. This doc records the decisions
behind the package and the contract between its parts. The
[README](../README.md) covers using it, [setup.md](setup.md) setting it up in a
repo, and [future.md](future.md) sending comments straight into a running Claude
session.

It was first built inside one app's repo, and the examples (Explain it,
Northfield, the teacher and student shells) come from there. The comment
overlay, the comments store and API, the sessions, the `comments` command and
the channel server now live in `@euanmsm/comments`, which this package depends
on. Every host it serves, these boards, Storybook and an app, saves its comments
under one `.comments/` folder at the repo's root.

## What it looks like day to day

1. Run `npm run mockups`. It prints a local address.
2. The index page shows a card for every board, with a live, scaled-down view of
   its canvas, its frame count and open comments. Click one to open it.
3. The board is a canvas of sections and frames. Press C or the Comment button,
   click any element in a frame, and type a note. It is saved to that frame's
   comments file straight away, and a pin marks the element. Clicking empty
   canvas leaves a note on the board itself.
4. Tell Claude to pick up the mockup comments. Claude runs `npm run comments` to
   list every open comment, edits each frame's HTML, then marks each comment
   resolved with `npx comments resolve` and a one-line note on what changed.
5. The frame reloads when its HTML changes. Resolved pins turn grey and show
   Claude's note.

Without a connected session, comments wait on disk until you ask.

## The model

- A **board** is the designs for one piece of work, such as Explain it, which
  spans the teacher's room page, the drawer, the new-room page and the student's
  window. It has a title and a description of up to 300 characters.
- A **section** is a titled row on a board that groups frames, such as "Teacher
  room page". Its description is up to 160 characters.
- A **frame** is one mockup, an HTML file wrapped in a shell. It has a title, an
  optional description of up to 160 characters, and an optional page route
  saying where in the app that UI shows up. It can be a whole page or one
  component, alone or in each of its variations. Its **notes**, up to 1000
  characters of plain text with line breaks, explain what it shows, when it
  appears and what comes next.
- A page frame is a fixed window, 1440 × 900 unless it sets its own width and
  height, and its page scrolls inside it. A `fit` frame shrinks to its content
  and takes no height.
- A **comment** belongs to one frame, or to the board when it was left on empty
  canvas. It never shows anywhere else, even where the same element appears.

Each board owns its frames, styles and images. Boards never share HTML.

## Layout

Nothing on a board has coordinates. The browser lays it out, always the same
way, and the only way to move something is to reorder it:

- Frames with no section sit in an untitled row above the sections.
- Sections stack top to bottom in the order the board lists them, 320px apart.
- Frames sit left to right in their section, in listed order, 160px apart,
  inside 128px of section padding.
- Each row leaves room above for its tallest frame label and below for its
  tallest notes, measured in the browser.

Page frames take their fixed window size, and `fit` frames the size their
content reports.

## Agents manage boards through a script

`mockups boards` (`scripts/boards.mjs`), run as `npm run boards -- <command>`,
makes and changes boards, sections and frames. Every change goes through the
same validator as the server, and `board.json` is written through a temporary
file, so agents never edit it by hand. `add-frame` writes the frame's HTML file
with its shell line, and the mockup itself is written with Edit and Write.

`render <board>` and `render <board> <frame>` start the server on a free port,
open it in Chromium, and save a PNG of the board fitted to the window, frames at
their fixed sizes, or of one frame's whole page at the frame's width, so an
agent can check the layout and spot broken styles.

The `mockups` Claude Code skill, which `mockups init` writes to
`.claude/skills/mockups/SKILL.md` and `mockups dev` keeps current, tells agents
to build mockups this way.

## Frames

### A frame file

A frame file holds only that frame's content. Its first line names the shell,
and the server wraps the content in that shell when it serves the frame:

```html
<!-- shell: teacher -->
<h1 class="page-header__title">Year 9 Biology</h1>
<button class="button__button button__primary button__md">Set recall</button>
```

Each frame is a complete page of its own. That makes it simple for an agent to
write and for a person to open. The cost is some repetition between frames. The
shells take care of the biggest repeat, which is the app chrome.

### Data is typed into the HTML

There's no fake API and no seed data at runtime. Names and numbers are written
into the page. To keep frames consistent with each other, they use the people
and schools from the seed world (Northfield, Helen and so on).

## Styles

### The repo's stylesheets, as they are

The repo's global stylesheets, listed under `stylesheets` in
`.mockups/config.json`, are plain CSS, so every frame links them directly, in
that order. A stylesheet that imports a package by its name, such as
`@import "@fontsource/roboto/400.css"`, can't be loaded by a browser, so the
server rewrites those imports to real URLs as it serves the file.

### The real component CSS, not a hand-made copy

This is the most important decision. Plain HTML can't use the React components,
but each component's look lives in a plain `.module.css` file, such as
`button.module.css`. The server builds them into one stylesheet and renames each
class to `<file>__<class>`. So `.primary` in `button.module.css` becomes
`.button__primary`. That's the same idea as CSS modules, with names a person can
type.

A mockup button is then `class="button__button button__primary button__md"`. It
picks up any change to the real button with no copying. To get a component's
markup, the agent reads its `.tsx` file and writes the same elements and
classes.

Because the names come from the file name alone, two CSS modules with the same
name stop the server, and so does a module that composes from another module
file. Composing from `global`, such as `composes: pressable from global`, works.

### The board's own styles

Pieces that don't exist in the component library yet go in the board's
`board.css`, which every frame on the board links. Once two boards need the same
piece, that's a sign it belongs in the components package.

A frame is served from its board's folder, so `board.css`, icons and images sit
beside it and are reached by their file name.

## The canvas

The index page and the board canvas are one browser app in `client/`, with no
build step. The canvas draws every frame as an iframe of the frame's page,
scaled with the camera.

- The toolbar picks Mouse or Trackpad mode, kept in `localStorage` per browser
  and Mouse by default. In Trackpad mode a two-finger scroll pans the canvas,
  Shift pans only sideways, and a pinch zooms by the size of its delta. Over a
  frame the gesture scrolls the page if, at its first event, the page can scroll
  that way, and pans the canvas otherwise. Each gesture holds that choice, fling
  included, until the wheel is still for 150ms. Pans and zooms are added up and
  applied once per animation frame.
- In Mouse mode the wheel, or a trackpad's two-finger scroll, only ever scrolls
  frames: over a frame it scrolls that frame's page, and over empty canvas it
  does nothing. Pan with space and drag, or a middle-button drag. Zoom about the
  pointer with space and the wheel, ⌘ or ctrl and scroll, a pinch, or + and −.
  Shift+1 fits the board, F or Shift+2 the selected frame with its label and
  notes, Shift+0 goes to 100%.
- The arrow keys step through the frames in board order, the order of the frames
  menu and full screen: → and ← to the next and previous frame, ↓ to the first
  frame of the next section, ↑ to the first frame of this section, then of the
  one before. Each step selects the frame and zooms to it as F does, stopping at
  the ends, and with nothing selected starts at the first frame.
- Each frame's label sits above its top-left corner, always shown: its title
  with its open-comment count, its route in code type, and its description in
  muted text, wrapping within the frame's width. It is set large and scales with
  the frame like anything else on the canvas; only section headings grow as the
  canvas zooms out. Its notes sit under it the same way, in the same type as the
  route and description.
- A thin header, 48px, runs across the top of the canvas. From the left: back to
  boards, the board menu under the board's title, and the frames menu. The board
  menu shows the description, renames and describes the board in place and
  deletes it after a confirm, and its button counts the open board notes. The
  frames menu, opened from its button or with L, lists the frames by section
  with open-comment counts and the selected one marked. It scrolls, takes the
  arrow keys, Enter and Esc, and picking a frame flies the canvas to it, label
  and notes included. The header's right end names the selected frame or section
  with Open and Delete, or shows the hint while comment mode is on. Its menus
  open below it.
- The toolbar sits on the bottom, right, top or left edge, chosen from its move
  button's menu or with M, which cycles bottom, right, top, left. On top it sits
  under the header, and on the left or right it stacks its buttons as icons
  against the window's edge. Its menus open towards the canvas, and fitting
  leaves room for it as well as the header. The side is saved as `toolbarSide`
  in the options, so every board and reload keeps it. It is the canvas toolbar's
  alone: full screen has no toolbar.
- A frame is a picture until it is entered. Its iframe takes no pointer events,
  so a click selects it, and a wheel over it reaches the canvas, which passes
  the scroll on to the frame's page.
- A single click on a frame's page enters it, once the double-click window has
  passed. An entered frame takes clicks, typing, the arrow keys and the wheel
  like the real page, and a wide accent ring marks it. One frame is entered at a
  time, and Esc or a click on empty canvas leaves it. Its overlay sends ⌘ or
  ctrl wheels, pinches and wheels with space held up to the canvas to zoom,
  tells the canvas when space goes down or up so frames drop pointer events for
  a pan, and sends the canvas's shortcut keys up, leaving typing in the page's
  fields and Enter on its controls alone.
- In comment mode every frame takes clicks for picking, entered or not.
- The board, its sections and frames are renamed and described in place, and a
  frame's notes edited there. Frames (with their HTML and comments), sections
  (their frames move onto the board) and whole boards can be deleted. Nothing is
  created or moved from the browser: new boards, what's on them and their order
  come from agents through the script.
- Double-clicking a frame, or Enter on the selected one, opens it full screen as
  a real, working page filling the window below a header of its own. That header
  matches the canvas header's height, look and menus. From the left: back to the
  canvas, the board's title, the section menu, which lists the sections with
  their frame counts and opens a section's first frame, and the frame menu, the
  same list as the frames menu but holding only the current section's frames,
  opened from its button or with L. Then ‹ and › with "n of m" step through the
  board in board order, wrapping round, as ← and → do. The frame's route and
  description follow, cut short with the full text on hover, and an info button
  opens its notes when it has any. Comment mode swaps them for the hint. The
  comment button with the frame's open count, the theme button and the session
  button sit at the right end. Below 1400px wide the board's title hides. Esc
  closes an open menu, then comment mode, then goes back to the canvas where it
  was.
- The address tracks the board, the camera and the selected or full-screen
  frame, so a link or a reload reopens exactly that view.

## The server

A small Node server with no build step. It uses Lightning CSS to build the
component stylesheet. It:

- Serves the canvas app, and each frame wrapped in its shell with the overlay
- Serves the repo's stylesheets, the packages they import from `node_modules`,
  the component stylesheet, and each board's stylesheet and images
- Answers the boards API, which the canvas uses to read boards and to save edits
  and deletions
- Reloads what changed. A frame's HTML reloads that frame, a board's CSS or
  images reload its frames, and a shell or the components' CSS reloads
  everything. It does this with server-sent events (one long-lived request the
  server writes to). A change to `board.json` redraws the board, and a change to
  a comments file only redraws the pins.
- Answers the comments API, which the overlay and canvas use to add, change and
  delete comments
- Keeps every saved choice in the gitignored `.comments/.local/options.json`,
  which the comment bar on Storybook and apps shares: the theme, the toolbar's
  side, the app overlay bar's side and whether to show resolved comments.
  Nothing is saved in the browser. Each page it serves carries the saved theme
  on its `<html>` tag, so nothing flashes the wrong theme
- Lists itself in `.comments/.local/servers/mockups.json` while it runs, so the
  `comments` channel finds it. A server that `render` starts stays out of the
  list
- Listens only on `127.0.0.1`, because a comment can become an instruction to a
  Claude session

The server reads boards and comments files fresh on every request and keeps
nothing in memory. The server, the boards script and the `comments` command
write a file the same way: write a temporary file, then rename it over the old
one. A half-written file can never be read, and a comment typed while Claude is
resolving another one can't be lost.

## Comments

### The file

Each frame's comments file, `.comments/mockups/<board>/<frame>.comments.json`,
is a list:

```json
[
  {
    "id": "c_8f2k",
    "selector": "main > section:nth-of-type(2) > button",
    "text": "Set recall",
    "note": "This should be secondary, not primary",
    "file": ".mockups/boards/explain-it/step-card.html",
    "status": "open",
    "created": "2026-11-11T14:02:00Z"
  },
  {
    "id": "c_3m9q",
    "selector": "main > table > thead",
    "text": "Topic",
    "note": "Add when each topic was last recalled",
    "status": "resolved",
    "created": "2026-11-11T14:05:00Z",
    "resolved": "2026-11-11T14:20:00Z",
    "resolution": "Added a Last recalled column after Topic."
  }
]
```

- `status` is `open` or `resolved`. `resolved` and `resolution` appear only once
  it's resolved.
- `text` is a snippet of the element's text. When Claude edits a frame, the
  selector often stops matching. The overlay then looks for the snippet instead.
  If that fails too, the comment shows in a "Can't find these elements" list,
  rather than disappearing.
- A board note has `at: { "x", "y" }`, a point in canvas pixels, in place of
  `selector` and `text`. Board notes are kept in the board's
  `board.comments.json`.
- `file` is the file to edit, relative to the repo's root: the frame's HTML, or
  the board's `board.json` for a board note. Each new comment records it, so the
  list can show it. Older comments may not have it.

### The overlay

Plain browser scripts that every frame loads. In a board frame they:

- Highlight the element under the mouse in comment mode, then open a small box
  for the note
- Show a numbered pin on each commented element. Clicking a pin shows the note
  and, once resolved, Claude's resolution.
- Hold off a live reload while a note is being typed, so a reload can't throw
  the note away
- Send the canvas's keys, space going down and up, and zooming wheel turns up to
  the canvas page, so shortcuts, panning and zooming work while a frame has
  focus
- Scroll the page when the canvas passes on a wheel over a frame not entered
- Shrink a `fit` page to its content and report its size

The canvas page draws all the chrome around the frames. Storybook and the web
app load the same overlay with a small toolbar of their own.

### How Claude handles them

The `comments` command from `@euanmsm/comments`, run as `npm run comments` or
`npx comments`, covers every source in `.comments/`:

- With no arguments, it prints every open comment grouped by source. Mockup
  comments are grouped by board, then frame, with the HTML file to edit. Each
  one shows the comment ID, the selector, the element's text and the note.
- `npx comments resolve c_8f2k "Changed to secondary."` marks that comment
  resolved and saves the note. `--source mockups` picks the source when two
  share the ID.

Claude never edits a comments file by hand. It only goes through this command,
which keeps the file valid and avoids clashing with the server. The command
works whether or not the server is running.

The `mockups` skill tells Claude the loop: list the comments, make each change,
resolve each one with a one-line note, and ask in chat about any comment that's
unclear, leaving it open.

## Decisions

1. **Port and command.** It runs on `MOCKUPS_PORT`, or 6008 when that is unset,
   as `npm run mockups`.
2. **Comments are committed.** The `*.comments.json` files in `.comments/` go
   into git. The saved options and the list of running servers, in
   `.comments/.local/`, don't.
3. **Open questions live on the board.** What a design is waiting on, such as an
   API route or a decision, goes in the notes of the frame it's about.
4. **Light and dark.** T switches theme on the canvas and every frame, and the
   choice is saved in the options.
5. **One shared comment system.** Storybook and a web app's Vite dev server use
   the same comment code, from `@euanmsm/comments`. The thing a comment belongs
   to is its **address**: a frame or board here, a story ID in Storybook and a
   route pattern in the app.

## Contract between the parts

### Files

| Part     | Where                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| CLI      | `bin/mockups.mjs`                                                                                            |
| Server   | `server/`, with `server/config.mjs` reading `.mockups/config.json`                                           |
| Boards   | `server/boards.mjs`, `server/board-rules.mjs`, `server/board-changes.mjs`, `scripts/boards*.mjs`             |
| Comments | the store, the API and the `comments` command in `@euanmsm/comments`                                         |
| Canvas   | `client/`                                                                                                    |
| Overlay  | `overlay/` in `@euanmsm/comments`                                                                            |
| Shells   | `.mockups/shells/` in the repo, one complete HTML document per kind of chrome                                |
| Channel  | `mcp/channel.mjs`, `server/sessions.mjs` and `server/registry.mjs` in `@euanmsm/comments`, as future.md says |
| Setup    | `server/init.mjs`, which runs `comments init` first, `server/skill.mjs`, `templates/`, `skill/SKILL.md`      |

All code is plain JavaScript (`.mjs` on the server, `.js` in the browser), with
no build step.

### Disk

`.mockups/boards/<board>/` holds `board.json`, an optional `board.css`,
`<frame>.html`, and SVG and PNG images. Its comments sit apart, in
`.comments/mockups/<board>/`: `<frame>.comments.json` for each frame and
`board.comments.json` for board notes. Deleting a frame or a board, on the
canvas or with the script, deletes its comments too. Board and frame ids are
kebab-case and are the folder and file names. `board` is not a valid frame id,
and a frame and a section on one board can't share an id. `MOCKUPS_BOARDS_DIR`
points the server and scripts at another boards folder, which the tests and the
render command use.

`.comments/.local/` holds `options.json`, the saved choices, and `servers/`, one
file for each running server, which the channel reads. `.comments/config.json`,
which is optional, holds each source's hint for the channel.

### board.json

Array order is display order, and nothing holds a position.

```json
{
  "title": "Explain it",
  "description": "The room step where a student explains each idea in their own words.",
  "sections": [
    { "id": "teacher-room", "title": "Teacher room page", "description": "…" }
  ],
  "frames": [
    {
      "id": "step-card",
      "title": "Step card",
      "description": "…",
      "notes": "Shown once the room has started.\nIdeas come from the topic.",
      "route": "/study-rooms/[roomId]",
      "section": "teacher-room",
      "width": 1440,
      "height": 900
    }
  ]
}
```

`width` is a positive number or `"fit"`, 1440 when left out. `height` is a
positive whole number, 900 when left out, and not allowed with `"fit"`. `notes`
is plain text of up to 1000 characters, line breaks kept.

### Addresses

Board ids never start with `_`, so everything else the server serves lives under
`/_/`.

| Address                               | What it serves                                                                                                                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`                                   | the index                                                                                                                                                                                  |
| `/<board>`                            | the board canvas, with `?x=&y=&zoom=&frame=` for the view                                                                                                                                  |
| `/<board>/<frame>`                    | that frame full screen                                                                                                                                                                     |
| `/_/boards/<board>/<frame>`           | the frame's HTML in its shell, with the styles and overlay. `?fit=1` shrinks the page to its content                                                                                       |
| `/_/boards/<board>/<file>`            | the board's `.css`, `.svg` and `.png` files, beside its frames. `board.json` is never served                                                                                               |
| `/_/client/*`                         | files in `client/`                                                                                                                                                                         |
| `/_/overlay/*`                        | files in `@euanmsm/comments`'s `overlay/`                                                                                                                                                  |
| `/_/ui/*`                             | files in `@euanmsm/comments`'s `ui/`, the canvas's and overlay's own styles and fonts                                                                                                      |
| `/_/ui-modules/*`                     | packages the `ui/` stylesheets import by name, such as Roboto                                                                                                                              |
| `/_/repo/*`                           | the repo's configured stylesheets, and files in their folders, with bare package imports rewritten                                                                                         |
| `/_/modules/*`                        | packages the repo's stylesheets import by name, from the repo's `node_modules`                                                                                                             |
| `/_/components.css`                   | the output of `buildComponentsCss()`, or an empty sheet when `config.json` sets no `cssModules`                                                                                            |
| `/_/events`                           | server-sent events                                                                                                                                                                         |
| `GET /_/api/boards`                   | every board: id, title, description, frame count, open comments                                                                                                                            |
| `GET /_/api/boards/<board>`           | the board's `board.json`, with its id and open comments for the board and per frame                                                                                                        |
| `PATCH /_/api/boards/<board>`         | one edit: `{ "edit": { kind, id, title?, description?, notes? } }`, `kind` being `board`, `section` or `frame`, and `notes` for a frame only. An empty `description` or `notes` removes it |
| `DELETE /_/api/boards/<board>`        | the board, or with `?kind=&id=` one section or frame                                                                                                                                       |
| `GET /_/api/comments?address=`        | one address's comments                                                                                                                                                                     |
| `POST /_/api/comments`                | adds a comment                                                                                                                                                                             |
| `PATCH /_/api/comments`               | changes a comment                                                                                                                                                                          |
| `DELETE /_/api/comments?address=&id=` | deletes a comment                                                                                                                                                                          |
| `GET`, `PATCH /_/api/options`         | every saved choice                                                                                                                                                                         |

The session addresses are in [future.md](future.md). A frame's comment address
is `/<board>/<frame>`, and a board note's is `/<board>`. The server decodes an
address before matching it.

Comment request bodies:

- `POST`: `{ "address", "selector", "text", "note" }`, or for a board note
  `{ "address", "at", "note" }`. When the body has no `file`, the server adds
  the one the address names. Returns the new comment.
- `PATCH`: `{ "address", "id", "note"?, "status"? }`. Setting `status` to `open`
  reopens a comment and clears `resolved` and `resolution`. Returns the comment.

### Serving a frame

1. The first line of the frame file is `<!-- shell: <name> -->`. With no such
   line, the shell is `none`.
2. A shell is a complete HTML document with `<!-- content -->` where the frame
   goes. Shells hold only page chrome, never framework tags.
3. The server puts the frame's HTML in place of `<!-- content -->`, then adds
   the stylesheets (the styles package, `/_/components.css`, the overlay's CSS
   and the board's `board.css` if it has one) and the overlay script, just
   before `</head>`.
4. The overlay reads the frame's address from the path it was served at.

### The canvas and the overlay

The canvas page shows frames in iframes of `/_/boards/<board>/<frame>`, and
talks to each frame's overlay with `postMessage`, on the same origin.

The canvas sends:

- `{ type: "comment-mode", on }` to turn comment mode on or off
- `{ type: "theme", theme }` with `light` or `dark`
- `{ type: "server-event", name, data }` for each `reload`, `comments`,
  `options`, `session` and `open` event, from the page's one event stream, so a
  board of many frames holds one connection open
- `{ type: "on-canvas" }` to a canvas frame, as against a full screen one
- `{ type: "wheel-mode", mode }` with `mouse` or `trackpad`, to a canvas frame
- `{ type: "scroll-by", dx, dy, orPan, x, y }` to a frame not entered, for a
  plain wheel over it, with the point inside the frame. The overlay scrolls the
  nearest scroller under that point that can move, or else the page. With
  `orPan`, in Trackpad mode, a gesture that starts where nothing can scroll goes
  back up as a `wheel` and pans the canvas

The overlay sends:

- `{ type: "hello" }` once it starts. The canvas answers with the theme, comment
  mode and, to a canvas frame, `on-canvas`.
- `{ type: "size", width, height }` from a `fit` frame, with its content's size
  at start and when it changes
- `{ type: "comments", open }` with the frame's open-comment count
- `{ type: "key", key, code, shiftKey }` for the canvas's keys pressed inside
  the frame, Enter only when nothing in the page has focus, and the arrow keys
  only from full screen, leaving them to a canvas frame's page
- `{ type: "space", held }` from a canvas frame when space goes down or up
  outside the page's text fields
- `{ type: "comment-mode", on }` when comment mode ends inside the frame
- `{ type: "wheel", deltaX, deltaY, deltaMode, ctrlKey, metaKey, shiftKey, spaceHeld, x, y }`
  from a canvas frame for a ⌘ or ctrl wheel, a pinch, or a wheel with space
  held, with its point inside the frame. The canvas zooms about that point. In
  Trackpad mode it also carries a plain wheel whose gesture started where the
  page can't scroll, and the canvas pans.

The canvas counts a frame ready once its iframe's `load` fires and, for a `fit`
frame, its size has come in. The board is marked `data-ready` when every frame
is.

### comments-store.mjs

The mockups server, the `comments` command, Storybook and the web app all use
this module from `@euanmsm/comments`, and nothing else touches comments files.
It reads, adds, changes, deletes and resolves one address's comments, and lists
every open comment by address. Each source has its own folder,
`.comments/<source>/`. In `.comments/mockups/`, a boards folder,
`/<board>/<frame>` is stored in `<board>/<frame>.comments.json` and `/<board>`
in `<board>/board.comments.json`. In a plain folder, as `.comments/storybook/`
and `.comments/app/` are, an address's segments are the file's path.

### component-css.mjs

`buildComponentsCss(componentsDir, stylesDir)` returns one CSS string built from
every `*.module.css` under `componentsDir`, with Lightning CSS:

- Every class `.x` in `name.module.css` becomes `.name__x`, and every
  `@keyframes x` becomes `name__x`.
- `composes: <global> from global` adds the composing class to a copy of the
  global class's rules from `<stylesDir>`, so `.button__primary` gets the
  `pressable` styles.

### Live reload

`/_/events` sends `reload` with `/<board>/<frame>` when a frame's HTML changes,
with `/<board>` when a board's CSS or images change, and with no data when a
shell or any components CSS file changes. It sends `board` with the board id
when its `board.json` changes, `comments` with the address when a comments file
under `.comments/mockups/` changes, `options` when the saved options change, and
`session` when the Claude sessions change. An overlay reloads on a `reload` that
covers its frame, unless a note is being typed, in which case it reloads once
the note is saved or closed. On `comments` for its own address, it fetches the
comments again and redraws the pins.

### Code rules

- No blank lines inside function bodies, and no `//` comments inside them
- `node --test packages/mockups/test/*.test.mjs` and Prettier pass
