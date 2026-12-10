# @euanmsm/mockups

Designs drawn before they're built, as plain HTML files that use your repo's
real styles, laid out on boards you pan and zoom like a Figma file. Comments
left in the browser are saved in your repo's `.comments/` folder, and Claude
Code picks them up when asked, or the moment you save them.

## Installing

```sh
npm i -D @euanmsm/mockups
npx --no-install mockups init
```

It needs Node 22.11 or later. It installs `@euanmsm/comments`, which draws the
comment bar, lists and resolves comments, and sends them to Claude, along with
it.

`init` sets up the folder it runs in, never overwriting a file that exists, and
prints what it wrote and what it kept. It runs `comments init` there first,
which makes:

- `.comments/config.json` and `.comments/.gitignore`, which keeps each person's
  own choices in `.comments/.local/` out of git
- the `comments` server in `.mcp.json`, merged in beside any servers you have
- the `comments` script in `package.json`

Then it makes:

- `.mockups/config.json`, the settings, with no stylesheets yet
- `.mockups/shells/none.html`, the empty shell
- `.mockups/boards/example/`, a small board to look at, copy, then delete
- the `mockups` and `boards` scripts in `package.json`, each only when you don't
  have one by that name
- the Claude Code skill in `.claude/skills/mockups/SKILL.md`

The [setup guide](docs/setup.md) takes you through every step after that,
including pointing the config at your styles, turning on the skill, sending
comments straight to a Claude session, and putting the same comment bar on
Storybook and your app.

Run `npm run mockups` and open the address it prints. The index shows every
board as a card with a live, scaled-down view of it. Open one to get its canvas.

## Config

Everything is found from the nearest `.mockups/config.json` at or above the
folder you run in. The comments go in the `.comments/` that `comments` finds
from the folder holding `.mockups/`: the nearest with a `.comments/config.json`,
else the repo's root, so `npm run comments` run there lists them.

```json
{
  "name": "acme",
  "stylesheets": [
    "packages/styles/src/fonts.css",
    "packages/styles/src/tokens.css",
    "packages/styles/src/base.css"
  ],
  "cssModules": {
    "dir": "packages/components/src/components",
    "globals": "packages/styles/src"
  }
}
```

- `name` goes in the address the server prints,
  `http://mockups.<name>.localhost:<port>`. It defaults to the repo folder's
  name.
- `stylesheets` are your global stylesheets, as paths from the repo's root.
  Every frame links them in this order. An `@import` of an npm package inside
  one, such as `@import "@fontsource/roboto/400.css"`, is served from your
  `node_modules`.
- `cssModules` is optional. It joins every `*.module.css` under `dir` into one
  stylesheet, renaming each class `.x` in `button.module.css` to `button__x`.
  `globals` is the folder holding the global stylesheets those modules compose
  from. Without `cssModules`, frames use only your stylesheets and each board's
  own `board.css`.

The server listens on `MOCKUPS_PORT`, or 6008 when it is unset. It reads the
repo's `.env` itself, without overriding a variable that is already set.
`MOCKUPS_BOARDS_DIR` points the server and the scripts at another boards folder.

## Boards, sections and frames

- A **board** groups the designs for one piece of work, such as onboarding or
  billing. It has a title and a description.
- A **section** is a titled row on a board that groups frames, such as "Sign up"
  or "Drawer".
- A **frame** is one mockup: an HTML file wrapped in a shell (the app chrome
  around it). It has a title, an optional description, and the page route it
  shows up at in the app, such as `/projects/[projectId]`. A frame can be a
  whole page or one component.
- A page frame is a fixed window, 1440 × 900 unless it sets its own width and
  height, and its page scrolls inside it like a browser tab. A `fit` frame
  shrinks to its component's size.
- A frame's **notes** explain it in plain text: what it shows, when it appears,
  what happens next. They sit under the frame, always shown.

The board lays itself out: sections stack top to bottom in their order, and each
section's frames line up in a row. Nothing is dragged into place.

Each board is a folder under `.mockups/boards/`. Its `board.json` holds
everything but the frames' HTML, and each frame is an HTML file named after its
id. The board's own styles, icons and images live in the same folder, so every
frame on the board shares them. The board's comments live apart, in
`.comments/mockups/<board>/`.

Boards, sections and frames are made and changed with
`npm run boards -- <command>`, never by editing `board.json` by hand. Run
`npm run boards -- --help` for every command. `render <board>` saves a PNG of
the whole board as it looks on the canvas, and `render <board> <frame>` one
frame's whole page at its width. Rendering needs Playwright, which isn't
installed with the package:

```sh
npm i -D playwright && npx playwright install chromium
```

## The canvas

- **Mouse or trackpad**: the toolbar's mouse and trackpad buttons pick how the
  wheel behaves. This browser remembers the choice, and Mouse is the default
- **Mouse mode**: the wheel scrolls the page of the frame under it. It never
  moves the canvas, and over empty canvas it does nothing
- **Trackpad mode**: a two-finger scroll pans the canvas, and Shift pans only
  sideways. Over a frame it scrolls the frame's page while the page can scroll,
  and pans the canvas when the scroll starts where the page can't move. A pinch
  zooms smoothly about the pointer
- **Pan** with space and drag, or a middle-button drag
- **Zoom** with space and the wheel, ⌘ or ctrl and scroll, a pinch, or + and −.
  Shift+1 fits the board, F (or Shift+2) the selected frame with its label and
  notes, and Shift+0 goes to 100%
- **Select** a frame or section by clicking it
- **Step between frames** with the arrow keys, in board order: → and ← go to the
  next and previous frame, ↓ to the first frame of the next section, and ↑ to
  the first frame of this section, then of the one before. Each step zooms to
  the frame as F does, and nothing selected starts at the first frame
- **Enter** a frame by clicking its page: it lights up with a wide ring and
  works like the real page, taking clicks, typing and the arrow keys. Zooming,
  space to pan and the canvas's other shortcuts still work inside it. Esc, or a
  click on empty canvas, leaves it
- **Move the toolbar** to the bottom, right, top or left edge from its move
  button, or press M to cycle through them
- **Labels**: each frame's title, open comments, route and description sit above
  it in large type, and its notes below, always shown. They zoom with the frame,
  and only section headings grow as you zoom out
- **Rename** a section or frame, or change its description or notes, by
  double-clicking the words. Shift+Enter starts a new line in notes
- **Delete** the selected item with Delete or Backspace
- **Full screen**: double-click a frame, or select it and press Enter, to open
  it as a real, working page below a header like the canvas header. Its section
  and frame menus jump to another section or frame, L opens the frame menu, ‹ ›
  or ← → step through the frames in board order, the frame's notes sit behind
  the info button, and Esc goes back to the canvas
- **T** switches light and dark

A thin header runs across the top of the board. It goes back to the boards,
opens the board menu from the board's title, where the board is renamed,
described or deleted, and opens the frames menu, which lists the frames by
section with their open comments. Press L to open the frames menu, the arrow
keys and Enter to pick a frame, and the canvas flies to it. The header's right
end names the selected frame or section, with Open and Delete, and shows the
hint while comment mode is on. Full screen swaps it for a header of its own.

The theme, the toolbar's side and whether resolved comments show are saved in
the gitignored `.comments/.local/options.json`, shared with the comment bar on
Storybook and your app, so every board, tab and reload keeps them. The address
keeps the board, the view and the selected or full-screen frame, so a link or a
reload opens the same view.

The canvas brings its own look, from `@euanmsm/comments`: its own fonts and
design tokens, so it looks the same in every repo. Only the frames use your
styles.

## Writing a frame

A frame file holds only the page's content. Its first line names the shell that
wraps it, and a note on the second line says what the frame shows:

```html
<!-- shell: app -->
<!-- note: Helen opened the project from the sidebar. -->
<header class="page-header__header">
  <h1 class="page-header__title">Website redesign</h1>
</header>
<button class="button__button button__primary button__md">Share</button>
```

- **Shells** are the chrome around a frame, such as your app's header and
  sidebar, and live in `.mockups/shells/`. Each is a whole HTML page with
  `<!-- content -->` where the frame goes. A frame with no shell line gets the
  empty one, `none`.
- **Components** use the real component CSS, when `config.json` sets
  `cssModules`. A class `.x` in a component's `name.module.css` is written as
  `name__x`. Read the component's source to copy its elements and classes.
- **Anything not in the component library** goes in the board's `board.css`.
  When two boards need the same piece, it belongs in the component library.
- **Icons and images** sit in the board's folder. `board.css` and the frames
  reach them by their file name, such as `url(icon-eye.svg)`.
- **Data** is typed into the HTML.
- **No JavaScript** in frames. Each frame is a still picture of the page.

A frame's iframe reloads whenever its HTML changes. Every frame on a board
reloads when `board.css` or an image changes, and every board when a shell or a
component stylesheet changes.

## Comments

Press C, or the Comment button, then click an element in a frame to pin a note
to it, or click empty canvas to leave a note on the board. Comments belong to
one frame and never show on another.

A frame's comments are saved as
`.comments/mockups/<board>/<frame>.comments.json`, and the board's own notes as
`.comments/mockups/<board>/board.comments.json`. Deleting a frame or a board, on
the canvas or with `npm run boards`, deletes its comments with it.

To act on them, say "pick up the mockup comments", and Claude follows the skill.
Comments are only ever changed in the browser or with the `comments` command
from `@euanmsm/comments`, never by editing a comments file by hand:

```sh
npm run comments                                   # list every open comment
npx comments resolve c_1a2b3c "Made it wider"      # resolve one
```

A Claude Code session can also receive each new comment as you save it, through
the `comments` MCP server `init` adds to `.mcp.json`. The running mockups server
lists itself in `.comments/.local/servers.json`, so the channel finds it without
a port. The
[setup guide](docs/setup.md#8-send-comments-straight-to-a-claude-session)
explains the shell function that turns it on, and connecting a session.

## The Claude Code skill

The `mockups` skill tells Claude where boards live, how to change them with
`npm run boards`, how to write a frame and check it by rendering, and how to
pick up comments, from mockups, Storybook or your app, and from channel
messages. It loads on its own when Claude is about to change a board, when you
say to pick up the comments, and on a channel message. You can also run it with
`/mockups`.

`init` writes it to `.claude/skills/mockups/SKILL.md`. Its first line names the
package version that wrote it, and each start of `npm run mockups` rewrites it
when it is missing or differs from the installed package's, printing a line when
it does. `npx --no-install mockups skill` does the same on demand. To keep your
own version, delete that first line: the package then leaves the file alone and
warns at each start.

## The `mockups` command

```
mockups dev                      start the server
mockups boards <command> …       make, change, print and render boards
mockups init                     set the repo up
mockups skill                    write or refresh the Claude Code skill
```

The npm scripts `init` adds are the usual way in: `npm run mockups`,
`npm run boards -- <command>` and `npm run comments`. Comments are listed and
resolved by the `comments` command, and the channel is `comments channel`; see
[the comments package's README](../comments/README.md).

## How it's built

A small Node server with no build step. It serves the canvas app, each frame
inside its shell with the overlay that draws comment pins, your stylesheets, the
renamed component CSS, the boards and comments APIs and live reload. It listens
only on `127.0.0.1`, because a comment becomes an instruction to a session that
can edit files. [`docs/PLAN.md`](docs/PLAN.md) records the decisions and the
contract between the parts, and [`docs/future.md`](docs/future.md) does the same
for sending comments to a Claude session.
