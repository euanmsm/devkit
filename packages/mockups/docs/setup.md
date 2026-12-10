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
(the bar and pins you comment with in the browser) and the channel server that
sends comments to Claude. You don't need to install it yourself unless you want
comments on Storybook or your app without mockups.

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

It never overwrites a file that already exists. It prints what it wrote and what
it skipped:

- `.mockups/config.json`: the settings, covered in the next step.
- `.mockups/.gitignore`: ignores `.mockups/.local/`, where each person's own
  choices (light or dark theme, where the toolbar sits, whether resolved
  comments show) are kept.
- `.mockups/shells/none.html`: the empty shell. A shell is the page around a
  frame, such as your app's header and sidebar, with `<!-- content -->` where
  the frame's HTML goes. A frame that names no shell gets this one.
- `.mockups/boards/example/`: a small example board to look at, copy, then
  delete.
- `.mcp.json`: adds an MCP server called `mockups`, which step 8 explains. Any
  servers already in the file are kept, and so is a `mockups` server you already
  have.
- Three `package.json` scripts, each only when you don't already have one by
  that name: `mockups` starts the server (`mockups dev`), `boards` makes and
  changes boards (`mockups boards`), and `comments:mockups` lists and resolves
  comments (`mockups comments`).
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

The channel server in step 8 reads the same `.env`, so set the port there rather
than only in your shell.

## 5. Start the server

```sh
npm run mockups
```

Open the address it prints. The index shows every board as a card. Open the
example board to see its canvas, then press C and click something in a frame to
leave a comment. Comments are saved as `*.comments.json` files beside the frame.

## 6. Commit `.mockups/`, `.mcp.json` and the skill

Commit the whole `.mockups/` folder: the config, the shells, the boards, and the
comments beside them. Its own `.gitignore` keeps out the per-person settings in
`.local/`. Commit `.mcp.json`, `.claude/skills/mockups/` and the new
`package.json` scripts too, so everyone who clones the repository gets the same
setup.

Never edit a `board.json` or `*.comments.json` file by hand. `npm run boards`
and `npm run comments:mockups` check each change and write the files safely.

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

### The MCP server

`init` already added this to `.mcp.json`:

```json
{
  "mcpServers": {
    "mockups": {
      "command": "npx",
      "args": ["--no-install", "mockups", "channel", "mockups=MOCKUPS_PORT"]
    }
  }
}
```

`mockups channel` runs the channel server from `@euanmsm/comments`. Each
argument names a place comments come from and the environment variable holding
its port. It reads the repository's `.env` itself, without overriding variables
already set. In a normal session it does nothing. It only listens for comments
when the session was started with the shell function below.

### The shell function

A session only receives channel messages when Claude Code starts with the
channels flag. Add this to your `~/.zshrc`, so `claude` adds the flag in any
repository whose `.mcp.json` lists the `mockups` server, and behaves normally
everywhere else:

```zsh
claude() {
  local root=$(git rev-parse --show-toplevel 2>/dev/null)
  if [[ -n $root ]] && grep -q '"mockups"' "$root/.mcp.json" 2>/dev/null; then
    MOCKUPS_CHANNEL=1 MCP_PROTOCOL_NEGOTIATION=legacy \
      command claude --dangerously-load-development-channels server:mockups "$@"
  else
    command claude "$@"
  fi
}
```

Open a new terminal, or run `source ~/.zshrc`, then start `claude` in the
repository.

### Connect the session

With `npm run mockups` running, click "Connect session" beside the canvas's
controls and pick the session. Sessions are named by folder, git branch and
start time, such as `acme · feat/onboarding · 14:02`. Every comment saved after
that goes to it, until you disconnect, the session ends or the mockups server
stops. Comments saved while nothing is connected wait for "pick up the mockup
comments" as usual.

### Gotchas

- Claude Code shows a warning screen at every start with the channels flag. It
  can't be turned off.
- The desktop app, the IDE extension and `claude -p` don't use the shell
  function, so their sessions never appear in the list.
- The server only accepts connections from this computer, because a comment
  becomes an instruction to a session that can edit files.

## 9. Optional: comments on Storybook and your app

The same comment bar can sit on every story in Storybook's dev server and on
every page of your app's Vite dev server. Comments there are saved in a folder
you choose, listed and resolved with their own scripts, and sent to a connected
session like mockup comments. Each needs four small files: a Vite plugin that
saves the comments, an overlay entry that puts the bar on the page, a CLI
script, and a scripts entry in `package.json`.

The examples below use TypeScript run directly by Node 22's type stripping, as
in the repository this package came from. Plain `.mjs` works the same.

### Storybook

Give Storybook a fixed port in `.env`, such as `STORYBOOK_PORT=6006`, and start
it with `storybook dev -p "$STORYBOOK_PORT"`.

`.storybook/story-comments/plugin.ts` saves each story's comments as
`.storybook/comments/<story id>.comments.json`:

```ts
import { join } from 'node:path';
import { commentsPlugin } from '@euanmsm/comments/vite';
import type { Plugin } from 'vite';

/** The folder holding every story's comments file. */
export const COMMENTS_DIR = join(import.meta.dirname, '../comments');

/** A story's address, a slash and its id, such as `/components-button--primary`. */
const STORY_ADDRESS = /^\/[a-z0-9-]+$/;

export function storyComments(): Plugin {
  return commentsPlugin({
    name: 'story-comments',
    commentsDir: COMMENTS_DIR,
    optionsFile: join(import.meta.dirname, 'options.json'),
    addressPattern: STORY_ADDRESS,
    loopbackOnly: true,
  });
}
```

`optionsFile` holds your own overlay choices. Add it to `.gitignore`, and commit
the comments folder.

`.storybook/story-comments/overlay.ts` is a decorator that shows the comments of
the story on screen, and hides the bar on docs pages:

```ts
import '@euanmsm/comments/overlay/overlay.css';
import {
  hideOverlay,
  showAddress,
  startEmbeddedOverlay,
} from '@euanmsm/comments/overlay/embed.js';
import type { Decorator, StoryContext } from '@storybook/react-vite';
import { useEffect } from 'storybook/preview-api';

export const withComments: Decorator = (Story, context) => {
  useEffect(() => {
    void showCommentsFor(context);
  }, [context.id, context.viewMode]);
  return Story();
};

async function showCommentsFor(context: StoryContext) {
  if (context.viewMode !== 'story') {
    hideOverlay();
    return;
  }
  await startEmbeddedOverlay({
    noun: 'story',
    listCommand: 'npm run comments:storybook',
    appRoot: document.getElementById('storybook-root'),
  });
  const file = String(context.parameters['fileName'] ?? '');
  await showAddress(`/${context.id}`, { file: file.replace(/^\.\//, '') });
}
```

`.storybook/story-comments/cli.ts`:

```ts
import { runCommentsCli } from '@euanmsm/comments/cli';
import { COMMENTS_DIR } from './plugin.ts';

runCommentsCli({
  args: process.argv.slice(2),
  commentsDir: COMMENTS_DIR,
  command: 'npm run comments:storybook',
});
```

Then wire them in, only for the dev server, so builds and tests stay clean. In
`.storybook/main.ts`:

```ts
import { storyComments } from './story-comments/plugin.ts';

const commentsOn = (configType?: string) =>
  configType === 'DEVELOPMENT' && !process.env['VITEST'];

// inside the config:
viteFinal: (vite, { configType }) => ({
  ...vite,
  plugins: [...(vite.plugins ?? []), ...(commentsOn(configType) ? [storyComments()] : [])],
  define: {
    ...vite.define,
    'import.meta.env.STORY_COMMENTS': JSON.stringify(commentsOn(configType)),
  },
}),
```

And in `.storybook/preview.ts`, add the decorator:

```ts
import { withComments } from './story-comments/overlay.ts';

// inside the preview:
decorators: [...(import.meta.env.STORY_COMMENTS ? [withComments] : [])],
```

If your components use CSS modules, Storybook names their classes with random
hashes by default, so a comment's element would read differently from the same
element in a mockup. `@euanmsm/comments/class-names` exports a helper for Vite's
`css.modules.generateScopedName` that names them `name__class`, as the mockups
do. `readableClassNames({ componentsDir, repoDir })` returns the function Vite
wants: `componentsDir` is your component library's folder from the repository's
root, and `repoDir` defaults to the root found from the working directory. See
[that package's README](../../comments/README.md#matching-class-names) for the
details.

### Your app's Vite dev server

Give the dev server a fixed port in `.env`, such as `WEB_PORT=5173`, and pass it
to Vite as `server.port`.

`comments/plugin.ts` saves each page's comments under `comments/pages/`, keyed
by route pattern:

```ts
import { join } from 'node:path';
import { commentsPlugin } from '@euanmsm/comments/vite';
import type { Plugin } from 'vite';

export const COMMENTS_DIR = join(import.meta.dirname, 'pages');

/** Slash-led segments, each a plain name or a `[param]`, such as `/classes/[classId]`. */
const ROUTE_PATTERN = /^(\/([a-z0-9-]+|\[[A-Za-z]+\]))+$/;

export function pageComments(): Plugin {
  return commentsPlugin({
    name: 'page-comments',
    commentsDir: COMMENTS_DIR,
    optionsFile: join(import.meta.dirname, 'options.json'),
    addressPattern: ROUTE_PATTERN,
    loopbackOnly: true,
  });
}
```

Add it to `plugins` in `vite.config.ts`. It runs only in the dev server. Drop
`loopbackOnly` only when the dev server runs inside a container whose port is
published on this computer's loopback alone, since the plugin would otherwise
refuse the container's forwarded requests.

`comments/overlay.ts` shows the current page's comments and follows each move.
It needs a function of your own, here `findPage`, that turns the current path
into the page's route pattern and its source file, using your router's route
table:

```ts
import '@euanmsm/comments/overlay/overlay.css';
import {
  hideOverlay,
  showAddress,
  startEmbeddedOverlay,
} from '@euanmsm/comments/overlay/embed.js';
import { findPage } from '../src/router/find-page.ts';

export function startPageComments() {
  const follow = () => void showCommentsFor();
  window.addEventListener('popstate', follow);
  // Also call follow after your router's own navigations.
  follow();
}

async function showCommentsFor() {
  const page = findPage(window.location.pathname); // { pattern, file } or undefined
  if (!page) {
    hideOverlay();
    return;
  }
  await startEmbeddedOverlay({
    noun: 'page',
    listCommand: 'npm run comments:app',
    appRoot: document.getElementById('root'),
  });
  await showAddress(page.pattern, { file: page.file });
}
```

Start it from your app's entry, only in development, so production builds drop
it:

```ts
if (import.meta.env.DEV) {
  void import('../comments/overlay.ts').then((c) => c.startPageComments());
}
```

`comments/cli.ts` is the Storybook one with `npm run comments:app` as its
`command`.

### Scripts and the channel

Add the two CLIs to `package.json`:

```json
{
  "scripts": {
    "comments:storybook": "node .storybook/story-comments/cli.ts",
    "comments:app": "node comments/cli.ts"
  }
}
```

Then tell the channel server about the two new places, with the variable holding
each one's port, in `.mcp.json`:

```json
{
  "mcpServers": {
    "mockups": {
      "command": "npx",
      "args": [
        "--no-install",
        "mockups",
        "channel",
        "mockups=MOCKUPS_PORT",
        "storybook=STORYBOOK_PORT",
        "app=WEB_PORT"
      ]
    }
  }
}
```

Restart Claude Code to reload it. A source whose port variable is unset is
skipped. "Connect session" then appears in Storybook's and the app's comment bar
too, and the `mockups` skill already knows how to pick up `comments:storybook`
and `comments:app` comments.
