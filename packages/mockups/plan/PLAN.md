# Mockups — design

> Written while this package lived in Curricular as `packages/mockups`. Paths
> such as `packages/mockups/pages/` are now `.mockups/pages/`, and
> `npm run comments:mockups` is now `npx mockups comments`. The decisions still
> hold.

Mockups are plain HTML files that use the app's real styles. Comments typed in
the browser are saved as JSON files. When you ask, Claude reads the open
comments, makes the changes, and marks each one resolved. This doc records the
decisions behind the package and the contract between its parts. The
[README](README.md) covers using it, and [future.md](future.md) covers sending
comments straight into a running Claude session.

## What it looks like day to day

1. Run `npm run mockups`. It prints a local address.
2. The index page has a file tree on the left, with each page as a folder
   holding its states, and a card with a live thumbnail for every page in the
   middle. Click a state or a card to open it.
3. A bar on every state switches mockup and state. Click the comment button,
   click any element, and type a note. The note is saved to that state's
   comments file straight away, and a pin marks the element.
4. Tell Claude to pick up the mockup comments. Claude runs
   `npm run comments:mockups` to list every open comment, edits the HTML for
   each one, then marks it resolved with a one-line note on what changed.
5. The page reloads when the HTML changes. Resolved pins turn grey and show
   Claude's note.

Without a connected session, comments wait on disk until you ask.

## The data model

- A **page** is the app path being mocked up, such as
  `/classes/[classId]/recall`, plus its list of states. Its folder under
  `pages/` is its path, and its `page.json` lists the states in order.
- A **state** has a name and a path. Its path is the page's path plus its name,
  such as `/classes/[classId]/recall/loaded`. That's also the address it opens
  at, and its HTML file is `<name>.html` in the page's folder.
- A **comment** belongs to exactly one state, in `<name>.comments.json` beside
  the state's HTML. It never shows on another state, even when that state has
  the same element.

## Pages

### A state file

A state file holds only that state's content. Its first line names the shell.
The server wraps the content in that shell when it serves the page:

```html
<!-- shell: teacher -->
<h1 class="page-header__title">Year 9 Biology</h1>
<button class="button__button button__primary button__md">Set recall</button>
```

Each state is a complete page of its own. That makes it simple for an agent to
write and for a person to open. The cost is some repetition between states of
one page. The shells take care of the biggest repeat, which is the app chrome.

### page.json

```json
{ "states": ["loaded", "empty", "loading"] }
```

The page's path comes from its folder, so `page.json` only gives the order of
the states. The server ignores a listed state with no file and prints a warning
when it starts.

### Data is typed into the HTML

There's no fake API and no seed data at runtime. Names and numbers are written
into the page. To keep pages consistent with each other, they use the people and
schools from the seed world (Northfield, Helen and so on).

## Styles

### Our stylesheets, as they are

`@curricular/styles` is already plain CSS, so every state links its stylesheets
directly. `fonts.css` imports Roboto by package name, which a browser can't
load, so the server rewrites those imports to real URLs as it serves the file.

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

Pieces that don't exist in the component library yet go in the page's
`page.css`, which every state of that page links. Once two pages need the same
piece, that's a sign it belongs in the components package.

## The server

A small Node server with no build step. It uses Lightning CSS to build the
component stylesheet, and the MCP SDK only in the channel server. It:

- Serves each state wrapped in its shell, and the index page at `/`
- Serves `@curricular/styles`, the Roboto files from `node_modules`, and the
  component stylesheet
- Reloads the open page when a state, a page's CSS or `page.json`, a shell, or
  the components' CSS changes. It does this with server-sent events (one
  long-lived request the server writes to). A change to a comments file only
  redraws the pins, so the page doesn't reload.
- Answers the comments API, which the overlay uses to add, change and delete
  comments
- Keeps the overlay's saved choices, such as whether to show resolved comments,
  in the gitignored `options.json`
- Listens only on `127.0.0.1`, because a comment can become an instruction to a
  Claude session

The server reads comments files fresh on every request and keeps nothing in
memory. Both the server and the comments script write a file the same way: write
a temporary file, then rename it over the old one. A half-written file can never
be read, and a comment typed while Claude is resolving another one can't be
lost.

## Comments

### The file

Each state's comments file is a list:

```json
[
  {
    "id": "c_8f2k",
    "selector": "main > section:nth-of-type(2) > button",
    "text": "Set recall",
    "note": "This should be secondary, not primary",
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
- `text` is a snippet of the element's text. When Claude edits a page, the
  selector often stops matching. The overlay then looks for the snippet instead.
  If that fails too, the comment shows in a "Can't find these elements" list on
  the page, rather than disappearing.

### The overlay

Plain browser scripts that every state loads. They:

- Draw a bar with a mockup picker and a state picker. ← and → step states, ↑ and
  ↓ step mockups, and M moves the bar between the bottom and top of the window.
- Hold a comment button with a count of this state's open comments. C starts a
  comment.
- Highlight the element under the mouse while you choose, then open a small box
  for the note
- Show a numbered pin on each commented element. Clicking a pin shows the note
  and, once resolved, Claude's resolution.
- Have a toggle to show resolved comments
- Switch light and dark with T
- Hold off a live reload while a note is being typed, so a reload can't throw
  the note away

### How Claude handles them

`scripts/comments.mjs`, run as `npm run comments:mockups`:

- With no arguments, it prints every open comment grouped by state path. Each
  one shows the comment ID, the selector, the element's text and the note. The
  state path tells Claude which file to edit.
- `npm run comments:mockups -- resolve c_8f2k "Changed to secondary."` marks
  that comment resolved and saves the note.

Claude never edits a comments file by hand. It only goes through this script,
which keeps the file valid and avoids clashing with the server. The script works
whether or not the server is running.

`.claude/rules/mockup-comments.md` tells Claude the loop: list the comments,
make each change, resolve each one with a one-line note, and ask in chat about
any comment that's unclear, leaving it open.

## Decisions

1. **Port and command.** It runs on `MOCKUPS_PORT` as `npm run mockups`.
2. **Comments are committed.** The `*.comments.json` files go into git. The
   overlay's saved options don't.
3. **Needs.** A page can have a `needs.md` beside its `page.json`, for what the
   page is waiting on. Nothing in the UI shows it.
4. **Light and dark.** T switches theme on every state, and the choice carries
   to other states.
5. **Agentation.** Stays, for comments on the real running app.

## Contract between the parts

### Files

| Part              | Where                                                                    |
| ----------------- | ------------------------------------------------------------------------ |
| Server            | `server/`, `package.json`, root scripts                                  |
| Comments          | `server/comments-store.mjs`, `scripts/comments.mjs`, the rule file       |
| Index and overlay | `client/`, `overlay/`                                                    |
| Shells            | `shells/`, one complete HTML document per kind of signed-in chrome       |
| Channel           | `mcp/channel.mjs`, `server/sessions.mjs`, as [future.md](future.md) says |

All code is plain JavaScript (`.mjs` on the server, `.js` in the browser), with
no build step.

### Addresses

Page paths never start with `/_`, so everything the framework serves lives under
`/_/`.

| Address                             | What it serves                                              |
| ----------------------------------- | ----------------------------------------------------------- |
| `/`                                 | `client/index.html`                                         |
| `/<page path>/<state>`              | the state, wrapped in its shell                             |
| `/<page path>/page.css`             | the page's own styles                                       |
| `/_/client/*`                       | files in `client/`                                          |
| `/_/overlay/*`                      | files in `overlay/`                                         |
| `/_/styles/*`                       | `packages/styles/src/*`, with `fonts.css` imports rewritten |
| `/_/fontsource/*`                   | `node_modules/@fontsource/*`                                |
| `/_/components.css`                 | the output of `buildComponentsCss()`                        |
| `/_/events`                         | server-sent events                                          |
| `GET /_/api/mockups`                | the list of pages and states                                |
| `GET /_/api/comments?state=<path>`  | one state's comments                                        |
| `POST /_/api/comments`              | adds a comment                                              |
| `PATCH /_/api/comments`             | changes a comment                                           |
| `DELETE /_/api/comments?state=&id=` | deletes a comment                                           |
| `GET`, `PATCH /_/api/options`       | the overlay's saved options                                 |

The session addresses are in [future.md](future.md). A state path such as
`/classes/[classId]/recall/loaded` is also its address. The server decodes the
address before matching it.

### Serving a state

1. The first line of the state file is `<!-- shell: <name> -->`. With no such
   line, the shell is `none`.
2. A shell is a complete HTML document with `<!-- content -->` where the state
   goes. Shells hold only page chrome, never framework tags.
3. The server puts the state's HTML in place of `<!-- content -->`, then adds a
   `mockup-state` meta tag with the state path, the stylesheets (the styles
   package, `/_/components.css`, the overlay's CSS and the page's `page.css` if
   it has one) and the overlay script, just before `</head>`.

### Data shapes

`GET /_/api/mockups` returns pages sorted by path, each state with its count of
open comments:

```json
[
  {
    "path": "/classes/[classId]/recall",
    "states": [
      {
        "name": "loaded",
        "path": "/classes/[classId]/recall/loaded",
        "open": 2
      }
    ]
  }
]
```

A comment is stored and returned in the shape shown under [The file](#the-file).
Request bodies:

- `POST`: `{ "state", "selector", "text", "note" }`. Returns the new comment.
- `PATCH`: `{ "state", "id", "note"?, "status"? }`. Setting `status` to `open`
  reopens a comment and clears `resolved` and `resolution`. Returns the comment.

### comments-store.mjs

The server and the comments script both use this module, and nothing else
touches comments files. It reads, adds, changes, deletes and resolves one
state's comments, and lists every open comment by state.

Its pages folder defaults to `packages/mockups/pages/`. A state path's last
segment is the state name and the rest is the page path, so
`/classes/[classId]/recall/loaded` is stored in
`pages/classes/[classId]/recall/loaded.comments.json`.

### pages.mjs

`listMockups(pagesDir)` returns the `GET /_/api/mockups` shape. It finds every
`page.json` under `pages/`, takes the page path from the folder, and reads
open-comment counts through the comments store. `findState(pagesDir, address)`
returns `{ pagePath, stateName, htmlFile }`, or `null`.

### component-css.mjs

`buildComponentsCss(componentsDir, stylesDir)` returns one CSS string built from
every `*.module.css` under `componentsDir`, with Lightning CSS:

- Every class `.x` in `name.module.css` becomes `.name__x`, and every
  `@keyframes x` becomes `name__x`.
- `composes: <global> from global` adds the composing class to a copy of the
  global class's rules from `<stylesDir>`, so `.button__primary` gets the
  `pressable` styles.

### Live reload

`/_/events` sends `reload` when a state, a page's CSS or `page.json`, a shell or
any components CSS file changes. It sends `comments` with the state path as data
when a comments file changes, `options` when the saved options change, and
`session` when the Claude sessions change. The overlay reloads on `reload`,
unless a note is being typed, in which case it reloads once the note is saved or
closed. On `comments` for its own state, it fetches the comments again and
redraws the pins.

### Code rules

- The repo's `typescript` and `comments` skills apply to every `.mjs` and `.js`
  file
- No blank lines inside function bodies, and no `//` comments inside them
- `npx eslint packages/mockups` and `npm run check:comments` pass
