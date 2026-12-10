# Setting up mockups in a repository

This guide takes a repository with no mockups to one where you draw mockup
boards, leave comments on them in the browser, and have Claude Code pick those
comments up, either when asked or the moment you save them. Each step builds on
the one before, so work through them in order.

You need Node 22.11 or later and a `package.json` at the repository's root.

## 1. Install the package

```sh
npm i -D @euanmsm/mockups
```

This also installs `@euanmsm/comments`, the package behind the comment overlay
(the bar and pins you comment with in the browser), the `comments` command that
lists and resolves comments, and the channel server that sends them to Claude.
You don't need to install it yourself unless you want comments on Storybook or
your app without mockups.

`npm run boards -- render`, which saves a PNG of a board, needs Playwright. It
is left out of the install because not every repository renders. When you want
it:

```sh
npm i -D playwright && npx playwright install chromium
```

## 2. Run `init`

From the repository's root:

```sh
npx --no-install mockups init
```

It first runs `comments init`, from `@euanmsm/comments`, then sets mockups up,
both in the folder you run it in. It never overwrites a file that already
exists. It prints what it wrote and what it kept:

- `.comments/config.json` and `.comments/.gitignore`: the comments folder, where
  every comment is saved. Mockup comments go in `.comments/mockups/`. The
  `.gitignore` keeps out `.comments/.local/`, where each person's own choices
  (light or dark theme, where the toolbar sits, whether resolved comments show)
  and the list of running servers are kept.
- `.mockups/config.json`: the settings, covered in the next step.
- `.mockups/shells/none.html`: the empty shell. A shell is the page around a
  frame, such as your app's header and sidebar, with `<!-- content -->` where
  the frame's HTML goes. A frame that names no shell gets this one.
- `.mockups/boards/example/`: a small example board to look at, copy, then
  delete.
- `.mcp.json`: adds an MCP server called `comments`, which step 8 explains. Any
  servers already in the file are kept, and so is a `comments` server you
  already have.
- Three `package.json` scripts, each only when you don't already have one by
  that name: `comments` lists and resolves comments (`comments`), `mockups`
  starts the server (`mockups dev`), and `boards` makes and changes boards
  (`mockups boards`).
- `.claude/skills/mockups/SKILL.md`: the Claude Code skill, which step 7
  explains.

## 3. Point `config.json` at your styles

Mockups use your real styles, so a frame looks like the built page. Open
`.mockups/config.json`. `init` leaves `stylesheets` empty so it works in a
repository with no design system yet. Fill it in once you have one:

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
  `http://mockups.<name>.localhost:<port>`. It defaults to the repository's
  folder name.
- `stylesheets` are your global stylesheets, paths from the repository's root.
  Every frame links them in this order. An `@import` of an npm package inside
  one, such as `@import '@fontsource/roboto/400.css'`, is served from your
  `node_modules`.
- `cssModules` is optional. Set it when your components use CSS modules. `dir`
  is the folder holding the components' `*.module.css` files, and `globals` the
  folder those files import shared styles from. The server joins every module
  into one stylesheet, renaming each class `.x` in `button.module.css` to
  `button__x`, so a frame writes `class="button__x"`. Without `cssModules`,
  frames use only your global stylesheets and each board's own `board.css`.

## 4. Pick a port

The server listens on `MOCKUPS_PORT`, or 6008 when it is unset. To change it,
add it to the `.env` file at the repository's root, which the server reads
itself:

```sh
MOCKUPS_PORT=6008
```

The channel server in step 8 doesn't need the port: the running server lists
itself in `.comments/.local/servers.json`, and the channel finds it there.

## 5. Start the server

```sh
npm run mockups
```

Open the address it prints. The index shows every board as a card. Open the
example board to see its canvas, then press C and click something in a frame to
leave a comment. A frame's comments are saved as
`.comments/mockups/<board>/<frame>.comments.json`, and a board's own notes as
`.comments/mockups/<board>/board.comments.json`. Deleting a frame or a board, on
the canvas or with `npm run boards`, deletes its comments too.

`npm run comments` lists every open comment, and
`npx comments resolve <id> "<what changed>"` resolves one.

## 6. Commit `.comments/`, `.mockups/`, `.mcp.json` and the skill

Commit the whole `.mockups/` folder: the config, the shells and the boards.
Commit `.comments/` too, with the comments in it. Its own `.gitignore` keeps out
the per-person settings in `.local/`. Commit `.mcp.json`,
`.claude/skills/mockups/` and the new `package.json` scripts too, so everyone
who clones the repository gets the same setup.

Never edit a `board.json` or `*.comments.json` file by hand. `npm run boards`
and `npx comments` check each change and write the files safely.

## 7. The skill

The `mockups` skill teaches Claude how boards are laid out, how to make and
change them with `npm run boards`, how to check its work by rendering a frame,
and how to pick up comments. Without it, Claude doesn't know these rules.

`init` already wrote it to `.claude/skills/mockups/SKILL.md`, and you don't need
to do anything else. Saying "pick up the mockup comments" in Claude Code works
through every open comment, and Claude loads the skill on its own before it
changes a board, or when a comment arrives as a channel message. You can also
run it yourself with `/mockups`.

The skill belongs to the package, and its first line says which version wrote
it. Every time `npm run mockups` starts, it checks the file and rewrites it when
it is missing or doesn't match the installed package, so updating the package
updates the skill. It prints a line when it does. To refresh it without starting
the server:

```sh
npx --no-install mockups skill
```

Don't edit the file: your changes would be overwritten. To keep your own
version, delete the "Managed by @euanmsm/mockups" line at its top. From then on
the package leaves the file alone, and prints a warning at each start instead.

## 8. Send comments straight to a Claude session

So far, comments wait until you ask Claude to pick them up. A Claude Code
session can instead receive each comment the moment you save it, and act on it
straight away. This uses Claude Code channels, which are a research preview: an
MCP server pushes each comment into the session as a message.

The channel belongs to `@euanmsm/comments`. `init` already added its server,
`comments`, to `.mcp.json`:

```json
{
  "mcpServers": {
    "comments": {
      "command": "npx",
      "args": ["--no-install", "comments", "channel"]
    }
  }
}
```

A session only receives channel messages when Claude Code starts with the
channels flag. Add the `claude()` shell function from
[the comments package's README](../../comments/README.md#sending-comments-straight-to-a-claude-session)
to your `~/.zshrc`. It adds the flag in any repository whose `.mcp.json` lists
the `comments` server, and leaves `claude` alone everywhere else. Open a new
terminal, or run `source ~/.zshrc`, then start `claude` in the repository.

With `npm run mockups` running, click "Connect session" beside the canvas's
controls and pick the session. Sessions are named by folder, git branch and
start time, such as `acme · feat/onboarding · 14:02`. Every comment saved after
that goes to it, until you disconnect, the session ends or the mockups server
stops. Comments saved while nothing is connected wait for "pick up the mockup
comments" as usual.

The channel finds the mockups server on its own: the server lists itself in
`.comments/.local/servers.json` while it runs. A board note reaches Claude with
a reminder that its file is the board's `board.json`, which only
`npm run boards` changes. The comments README covers the gotchas.

## 9. Optional: comments on Storybook and your app

The same comment bar can sit on every story in Storybook's dev server and on
every page of your app's Vite dev server. Storybook takes one line in
`.storybook/main`, and an app takes a Vite plugin and one call in its client
code. Their comments are saved under `.comments/storybook/` and
`.comments/app/`, listed and resolved by the same `npm run comments`, and sent
to a connected session like mockup comments. The `mockups` skill already knows
how to pick them up.

[The comments package's README](../../comments/README.md) shows both setups.
