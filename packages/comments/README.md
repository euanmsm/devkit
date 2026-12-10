# @euanmsm/comments

A comment bar for the pages you build. Press C, click an element in a Storybook
story or a page of your app's dev server, and type a note. The note is saved in
your repo beside a record of what it was pinned to, and Claude Code picks it up:
either when you ask it to, or straight away, when a session is connected.

It is the comment overlay from `@euanmsm/mockups`, usable on its own. A repo
with only Storybook can use it without mockups.

What it gives you:

- **The overlay**: the browser code that draws the bar, the pins and the
  comments panel on top of a page.
- **A Vite plugin**: the routes the overlay calls inside a Vite dev server, such
  as Storybook's or your app's. It saves each comment as JSON under a folder you
  choose.
- **A CLI helper**: `runCommentsCli`, for a small script that lists the open
  comments and resolves them.
- **`comments-channel`**: an MCP server that pushes each new comment into a
  connected Claude Code session.

The overlay brings its own look: its own copies of the design tokens it needs,
prefixed `--mk-`, and its own Roboto font. It never reads or changes your page's
variables, and it looks the same on any host.

## Installing

```sh
npm i -D @euanmsm/comments
```

It needs Node 22.11 or later. Vite is an optional peer: the plugin uses nothing
from it at run time.

## Putting the comment bar on Storybook

Three small files, kept together in `.storybook/story-comments/`.

The plugin answers the overlay inside Storybook's dev server. It saves each
story's comments as `.storybook/comments/<story id>.comments.json`:

```ts
// .storybook/story-comments/plugin.ts
import { join } from 'node:path';
import { commentsPlugin } from '@euanmsm/comments/vite';
import type { Plugin } from 'vite';

/** The folder holding every story's comments file. */
export const COMMENTS_DIR = join(import.meta.dirname, '../comments');

/** A story's address, a slash and its id, such as `/components-button--variants`. */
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

The decorator starts the overlay on each story, and hides it on docs pages:

```ts
// .storybook/story-comments/overlay.ts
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

The CLI lists and resolves the comments (see
[Listing and resolving](#listing-and-resolving)):

```ts
// .storybook/story-comments/cli.ts
import { runCommentsCli } from '@euanmsm/comments/cli';
import { COMMENTS_DIR } from './plugin.ts';

runCommentsCli({
  args: process.argv.slice(2),
  commentsDir: COMMENTS_DIR,
  command: 'npm run comments:storybook',
});
```

Then wire them in. Add the plugin only to the dev server, never to builds or
test runs:

```ts
// .storybook/main.ts
import { storyComments } from './story-comments/plugin.ts';

const config: StorybookConfig = {
  // ...
  viteFinal: (vite, { configType }) => ({
    ...vite,
    plugins: [
      ...(vite.plugins ?? []),
      ...(configType === 'DEVELOPMENT' && !process.env['VITEST']
        ? [storyComments()]
        : []),
    ],
  }),
};
```

```ts
// .storybook/preview.ts
import { withComments } from './story-comments/overlay.ts';

const preview: Preview = { decorators: [withComments] };
```

Add the script to `package.json`, and keep the saved options out of git:

```json
{ "scripts": { "comments:storybook": "node .storybook/story-comments/cli.ts" } }
```

```gitignore
.storybook/story-comments/options.json
```

`options.json` holds the bar's saved choices: which edge it sits on and whether
resolved comments show. The comments themselves are meant to be committed.

### Matching class names

A comment records a CSS selector for the element it is pinned to. CSS modules
give classes unreadable names by default, so the selector means nothing to
Claude. `readableClassNames` names each class `<module>__<class>`, such as
`button__primary`, the same names the mockups use:

```ts
// .storybook/main.ts
import { readableClassNames } from '@euanmsm/comments/class-names';

viteFinal: (vite) => ({
  ...vite,
  css: {
    ...vite.css,
    modules: {
      ...vite.css?.modules,
      generateScopedName: readableClassNames({
        componentsDir: 'packages/components',
      }),
    },
  },
});
```

`readableClassNames({ componentsDir, repoDir })` returns the
`(local, filename) => string` function Vite wants. Modules under
`componentsDir`, your component library's folder from the repo root, get plain
`name__class` names. Modules anywhere else get a five-character hash of their
path on the end, `page__title__1a2b3`, because names like `page` repeat across
an app. `repoDir` is the repo's root, which that path is taken from; it defaults
to the root found from the working directory. Without `componentsDir`, every
class gets a hash.

`readableClassName(local, filename, { componentsDir, repoDir })` names one
class, if you need it directly.

## Putting the comment bar on a Vite dev server

The same pieces work in any Vite app. This example keys each page's comments by
its route pattern, such as `/classes/[classId]`, and saves them under
`comments/pages/`:

```ts
// comments/plugin.ts
import { join } from 'node:path';
import { commentsPlugin } from '@euanmsm/comments/vite';

export const COMMENTS_DIR = join(import.meta.dirname, 'pages');

/** One or more slash-led segments, each a plain name or a `[param]`. */
const ROUTE_PATTERN = /^(\/([a-z0-9-]+|\[[A-Za-z]+\]))+$/;

export function pageComments() {
  return commentsPlugin({
    name: 'page-comments',
    commentsDir: COMMENTS_DIR,
    optionsFile: join(import.meta.dirname, 'options.json'),
    addressPattern: ROUTE_PATTERN,
  });
}
```

```ts
// vite.config.ts
plugins: [react(), pageComments()],
```

In the app, start the overlay in development only, and show the current page's
address on every navigation. `findPage` stands for however your router finds the
route pattern and source file of a path:

```ts
// comments/overlay.ts
import '@euanmsm/comments/overlay/overlay.css';
import {
  hideOverlay,
  showAddress,
  startEmbeddedOverlay,
} from '@euanmsm/comments/overlay/embed.js';

export function startPageComments() {
  const follow = () => void showCommentsFor();
  window.addEventListener('popstate', follow);
  follow();
}

async function showCommentsFor() {
  const page = findPage(window.location.pathname);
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

### The plugin's options

`commentsPlugin({ name, commentsDir, optionsFile, addressPattern, loopbackOnly, repoDir })`:

- `name`: the Vite plugin's name.
- `commentsDir`: the folder comments are saved under. An address's segments are
  the file's path, so `/classes/[classId]` is saved as
  `classes/[classId].comments.json`.
- `optionsFile`: where the bar's saved choices go.
- `addressPattern`: a regular expression every address must match. Others are
  refused with a 404.
- `loopbackOnly`: when true, only this computer may call the routes. Use it
  whenever the dev server listens on your network, because a comment becomes an
  instruction to a session that can edit files. Defaults to false.
- `repoDir`: the repo's root, which file paths sent to Claude are relative to.
  Defaults to the root found from the working directory.

The plugin answers `/_/api/comments`, `/_/api/options`, `/_/events`,
`/_/api/sessions`, `/_/api/sessions/connected` and `/_/sessions/listen`, and
passes everything else on.

### The overlay's calls

`startEmbeddedOverlay({ noun, listCommand, appRoot })` draws the bar once,
however often it is called. `noun` is what the panel calls the thing commented
on, `listCommand` the command it tells you Claude runs, and `appRoot` the
element your app renders into, so pins follow it as it changes.
`showAddress(address, { file })` shows one address's comments, and saves `file`,
the source file from the repo root, with each new one. `hideOverlay()` hides the
bar.

## Listing and resolving

`runCommentsCli({ args, commentsDir, command, repoDir })` runs the comments CLI
against one folder. Make a one-line script for each folder, as above, and give
it an npm script. `command` is that npm script, shown in the help text.

```sh
npm run comments:storybook                                  # list every open comment
npm run comments:storybook -- resolve c_1a2b3c "Made it wider"  # resolve one
npm run comments:storybook -- --help
```

Comments are only ever changed this way or in the browser, never by editing a
comments file by hand.

## Sending comments straight to a Claude session

A Claude Code session can receive each new comment as you save it, and act on it
straight away. This uses Claude Code channels, which are a research preview: an
MCP server in this package, `comments-channel`, pushes comments into the
session.

List it in your repo's `.mcp.json`. Each argument is a source, a name and the
environment variable holding its dev server's port:

```json
{
  "mcpServers": {
    "mockups": {
      "command": "npx",
      "args": [
        "--no-install",
        "comments-channel",
        "storybook=STORYBOOK_PORT",
        "app=WEB_PORT"
      ]
    }
  }
}
```

With no arguments it listens to `mockups=MOCKUPS_PORT`,
`storybook=STORYBOOK_PORT` and `app=WEB_PORT`. It reads the variables from the
environment and from the repo's `.env`, which never overrides a variable already
set. A source whose variable is unset is skipped. Keep the entry's name
`mockups`: the shell function below looks for it.

A session only receives comments when started with the channels flag. Add this
to your `~/.zshrc` so `claude` adds the flag in any repo whose `.mcp.json` lists
the server, and behaves normally everywhere else:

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

Then click "Connect session" on the comment bar and pick the session. Its name
is the repo's folder, the git branch and the time it started, such as
`my-app · feat/recall · 14:02`. Every comment saved after that goes to it, until
you disconnect, the session ends or the dev server stops. Comments saved while
nothing is connected wait until you ask Claude to pick them up.

Gotchas:

- Claude Code shows a warning screen at every start with the flag. It can't be
  turned off.
- The desktop app, the IDE extension and `claude -p` don't use the shell
  function, so their sessions never appear in the list.
- Only connections from this computer should reach the server, because a comment
  becomes an instruction to a session that can edit files. Set
  `loopbackOnly: true` unless the dev server is only published on loopback.

## For servers of their own

`@euanmsm/comments/server` exports the Node pieces behind the plugin, for a
server that is not Vite, such as the mockups server: the comments store
(`readComments`, `addComment`, `updateComment`, `deleteComment`,
`resolveComment`, `listOpenComments`, `addressOfCommentsFile`, `plainFolder`,
`boardsFolder`), the comments API (`answerComments`, `answerCommentsApi`), the
sessions (`listenForComments`, `answerSessionsApi`, `sendToConnectedSession`),
the event stream (`openEventStream`, `sendEvent`, `writeToClients`), the options
(`answerOptionsApi`, `readOptions`, `pinSavedTheme`, `DEFAULT_OPTIONS`,
`OPTION_CHOICES`), the repo helpers (`findRepoDir`, `loadRepoEnv`), and the
browser files' folders: `overlayDir`, served at `/_/overlay/`, and `uiDir`,
served at `/_/ui/`. `resolveUiImport` finds a package the UI stylesheets import
by its bare name, such as `@fontsource/roboto/400.css`.

The repo's root is the nearest folder at or above the working directory with a
`.git`, or failing that with a `package.json`. Every function that needs it also
takes it as an argument.

## Styles

`@euanmsm/comments/ui.css` is the package's shared UI stylesheet: its fonts, its
`--mk-` tokens and its `mk-button__*` and `mk-kbd__*` classes. The overlay's CSS
imports what it needs by itself. A whole page drawn by a package, such as the
mockups canvas, links `ui.css` and then `ui/page.css`, which sets the page's
base and scroll bars.
