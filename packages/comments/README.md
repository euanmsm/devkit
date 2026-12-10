# @euanmsm/comments

A comment bar for the pages you build. Press C, click an element in a Storybook
story or a page of your app's dev server, and type a note. The note is saved in
your repo beside a record of what it was pinned to, and Claude Code picks it up:
either when you ask it to, or straight away, when a session is connected.

It is the comment overlay `@euanmsm/mockups` uses, usable on its own. A repo
with only Storybook, or only an app, can use it without mockups.

What it gives you:

- **The overlay**: the browser code that draws the bar, the pins and the
  comments panel on top of a page.
- **A Storybook addon**: one line in `.storybook/main`.
- **A Vite plugin and an app client**: two snippets for an app's dev server.
- **The `comments` command**: lists the open comments, resolves them, sets a
  repo up, and runs the channel that pushes each new comment into a connected
  Claude Code session.

Every comment, from every host, lives in one folder at the repo's root,
`.comments/`, or in a sub-folder's own, such as one app's in a monorepo (see
[Which `.comments/`](#which-comments)).

The overlay brings its own look: its own copies of the design tokens it needs,
prefixed `--mk-`, and its own Roboto font. It never reads or changes your page's
variables, and it looks the same on any host.

## Installing

```sh
npm i -D @euanmsm/comments
npx comments init
```

It needs Node 22.11 or later. Vite is an optional peer: the plugin uses nothing
from it at run time.

`comments init` sets the repo up, and is safe to run again: it never overwrites
a file, script or server that exists, and it says what it wrote and what it
kept. It sets up the nearest folder at or above where you run it that already
has a `.comments/config.json`, else the nearest with a `package.json`, whose
scripts it adds to, else the repo's root. So run in a sub-folder with a
`package.json` of its own, it gives that folder its own `.comments/`. Give
`--root <dir>` to name the folder. It makes:

- `.comments/config.json`, with the defaults spelled out (see
  [The config](#the-config)), and `.comments/.gitignore`, which ignores
  `.comments/.local/`.
- The `"comments": "comments"` script in `package.json`.
- The `comments` server in `.mcp.json`, which runs
  `npx --no-install comments channel`.

Then it prints the next steps: the line for Storybook, the calls for an app, and
the `.zshrc` snippet for channels. Commit `.comments/`, `.mcp.json` and
`package.json`.

## Putting the comment bar on Storybook

Add the addon to `.storybook/main`:

```ts
const config: StorybookConfig = {
  // ...
  addons: ['@euanmsm/comments/storybook'],
};
```

That is all. The addon targets Storybook 11 with `@storybook/react-vite` and
Vite 8. In `storybook dev` only, never in `storybook build` or a Vitest run, it:

- adds the comments Vite plugin with `source: 'storybook'`, answering this
  computer only;
- adds a decorator that shows the comments of the story being viewed, keyed by
  its id, such as `/components-button--variants`, and saves the story's file,
  `parameters.fileName`, with each new comment, as a path from the repo's root
  even when Storybook runs in a sub-folder. On docs pages the bar hides.

Each story's comments are saved as
`.comments/storybook/<story id>.comments.json`.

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
class, if you need it directly. In an app, set the same `css.modules` option in
its Vite config.

## Putting the comment bar on an app

Two snippets: the plugin in the app's Vite config, and one call in its client
code.

```ts
// vite.config.ts
import { commentsPlugin } from '@euanmsm/comments/vite';

export default defineConfig({
  plugins: [react(), commentsPlugin()],
});
```

```ts
// src/main.tsx
if (import.meta.env.DEV) {
  void import('@euanmsm/comments/app').then(({ startPageComments }) =>
    startPageComments({
      resolvePage: (pathname) => findPage(pathname),
    }),
  );
}
```

The dynamic import behind `import.meta.env.DEV` keeps the overlay out of
production builds. `findPage` stands for however your router finds a path's
page. It returns `{ address, file }`, or `null` where the bar should hide:

- `address` keys the page's comments. Use the route pattern, so `/classes/1` and
  `/classes/2` share `/classes/[classId]`. An address needs at least one
  segment, so name the root page, such as `/home`.
- `file` is the page's source file from the repo root, saved with each new
  comment and sent to Claude.

Each page's comments are saved at the path its address names, such as
`.comments/app/classes/[classId].comments.json`.

### The plugin's options

`commentsPlugin({ source, loopbackOnly, addressPattern, repoDir, httpServer, filesFrom })`,
each optional:

- `source`: the folder under `.comments/` the comments go in, and the name the
  channel gives them. Defaults to `app`. The channel finds one running server
  per source, so give each app in a repo its own, such as `web` and `admin`:
  lower-case letters, digits and dashes, starting with a letter.
- `loopbackOnly`: when true, only this computer may call the routes. Use it
  whenever the dev server listens on your network, because a comment becomes an
  instruction to a session that can edit files. Defaults to false.
- `addressPattern`: a regular expression every address must match. Others are
  refused with a 404. Without it, the plugin takes any slash-led path with no
  empty, `.` or `..` segments.
- `repoDir`: the repo's root, which holds `.comments/` and which file paths sent
  to Claude are relative to. Defaults to the root found from the working
  directory.
- `httpServer`: the Node HTTP server to list in the registry. Vite's own is
  found by itself, and so is the one Storybook passes. Pass yours when the app
  runs Vite in middleware mode inside its own server, such as Express, or the
  channel won't find it.
- `filesFrom`: the folder the `file` paths `resolvePage` gives are relative to,
  when not the repo's root. The plugin saves them from the root.

The plugin works out its comments folder, the options file and the registry from
`.comments/` by itself. It answers `/_/api/comments`, `/_/api/options`,
`/_/events`, `/_/api/sessions`, `/_/api/sessions/connected` and
`/_/sessions/listen` in the dev server only, and passes everything else on.

### The client's options

`startPageComments({ resolvePage, appRoot, navigationEvents })`:

- `resolvePage(pathname)`: gives the page's `{ address, file }`, or `null`.
- `appRoot`: the element your app renders into, so pins follow it as it changes.
  Defaults to `#root`.
- `navigationEvents`: the names of any events your router fires on `window` when
  the page moves. The client already follows `popstate`, `history.pushState` and
  `history.replaceState`, which most routers use.

It returns a function that stops following page moves.

## Listing and resolving

```sh
npm run comments                                          # every open comment
npm run comments -- list storybook                        # one source's
npm run comments -- resolve c_1a2b3c "Made it wider"      # resolve one
npm run comments -- resolve c_1a2b3c "Done" --source app  # when two sources share the id
npm run comments -- --help
npm run comments -- list --root apps/web                  # another folder's .comments/
```

`npx comments` runs the same command. The list groups the comments by source,
then by address, or for mockups by board then frame. Each shows its id, where it
was pinned, its note and its file, and the list ends with a count.

`resolve` finds the id anywhere under `.comments/`. Resolved comments stay in
their file, marked resolved with what changed.

Comments are only ever changed this way or in the browser, never by editing a
comments file by hand.

## Sending comments straight to a Claude session

A Claude Code session can receive each new comment as you save it, and act on it
straight away. This uses Claude Code channels, which are a research preview: the
`comments` MCP server, `comments channel`, pushes comments into the session.

`comments init` lists it in `.mcp.json`:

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

A session only receives comments when started with the channels flag. Add this
to your `~/.zshrc` so `claude` adds the flag in any repo whose `.mcp.json` lists
the server, and behaves normally everywhere else:

```zsh
claude() {
  local root=$(git rev-parse --show-toplevel 2>/dev/null)
  if [[ -n $root ]] && grep -q '"comments"' "$root/.mcp.json" 2>/dev/null; then
    COMMENTS_CHANNEL=1 MCP_PROTOCOL_NEGOTIATION=legacy \
      command claude --dangerously-load-development-channels server:comments "$@"
  else
    command claude "$@"
  fi
}
```

The server only listens for comments when `COMMENTS_CHANNEL=1` is set. Without
it, it answers as a plain MCP server with nothing to do.

In a monorepo whose app has its own `.comments/`, give the channel
`--root <dir>`, the folder holding it, from the folder Claude runs in
(`CLAUDE_PROJECT_DIR`, else the working directory):

```json
{
  "mcpServers": {
    "comments": {
      "command": "npx",
      "args": ["--no-install", "comments", "channel", "--root", "apps/web"]
    }
  }
}
```

With `--root`, each comment's `file` reaches Claude as a path from Claude's
folder, such as `apps/web/src/pages/home.tsx`, and Claude is told to resolve
with `npx comments resolve <id> "<what changed>" --root apps/web`. Without it,
the channel follows the `.comments/` found from Claude's folder, as below.

Then click "Connect session" on the comment bar and pick the session. Its name
is the repo's folder, the git branch and the time it started, such as
`my-app · feat/recall · 14:02`. Every comment saved after that goes to it, until
you disconnect, the session ends or the dev server stops. Comments saved while
nothing is connected wait until you ask Claude to pick them up.

Each message is the note, then where it was pinned, then the source's hint when
it has one. Its `source`, `address`, `file` and `comment_id` come with it.
Claude makes the change, then runs `npx comments resolve`.

Gotchas:

- Claude Code shows a warning screen at every start with the flag. It can't be
  turned off.
- The desktop app, the IDE extension and `claude -p` don't use the shell
  function, so their sessions never appear in the list.
- Only connections from this computer should reach the server, because a comment
  becomes an instruction to a session that can edit files. Storybook's addon
  sets `loopbackOnly`; set it on an app's plugin too, unless the dev server is
  only published on loopback.

### How the channel finds the dev servers

Every server that answers the overlay, Storybook, an app's dev server or the
mockups server, writes its own file in `.comments/.local/servers/` once it
listens, named after its source, with the port it actually got. This is
`.comments/.local/servers/storybook.json`:

```json
{ "port": 6006, "pid": 1234, "started": "2026-12-10T09:00:00Z" }
```

It deletes the file when it stops, if the file still names its process. No
server touches another's file, so servers starting or stopping together, as
Ctrl-C stops them, never lose or leave behind an entry.

The channel lists the folder, holds one connection open to each server whose
process still runs, and follows the folder as servers start and stop. It skips
files it can't read and servers whose process has gone, such as one that was
killed outright. There are no port variables to set.

## The `.comments/` folder

```
.comments/
  config.json             optional settings; tracked
  .gitignore              ignores .local/
  .local/
    options.json          the bar's saved choices, shared by every host
    servers/<source>.json the running dev servers, one file each
  storybook/<story id>.comments.json
  app/<route segments>.comments.json
  mockups/<board>/<frame>.comments.json
  mockups/<board>/board.comments.json
```

There is one file per address, under its source's folder. A source is a short
name, such as `storybook`, `app` or `mockups`. The comments are meant to be
committed. `options.json` holds the bar's saved choices, such as which edge it
sits on, whether it is minimised to a dot and in which corner, and whether
resolved comments show, and is the same for every host.

### The config

`.comments/config.json` is optional. When it is missing every default applies,
and these are the defaults `comments init` writes:

```json
{
  "sources": {
    "storybook": {
      "hint": "The file is the story; the change usually belongs in the component or page it shows."
    },
    "app": {
      "hint": "The file is the page file, and the address is its route pattern."
    }
  }
}
```

`sources.<name>.hint` is a line the channel adds to every comment from that
source, to tell Claude how to act on it. A server can send its own hint with a
comment, which wins: mockups does for board notes. Set a hint to `""` to drop
it. Unknown keys are ignored.

## For servers of their own

`@euanmsm/comments/server` exports the Node pieces behind the plugin, for a
server that is not Vite, such as the mockups server:

- **The folder**: `commentsRoot`, `commentsFolder(source)`, `listSources`,
  `localDir`, `optionsFileOf`, `registryDirOf`, `serverFileOf(source)`,
  `isSourceName`, `configFileOf`, `readConfig`, `sourceHint`, `DEFAULT_CONFIG`
  and `COMMENTS_DIR_NAME`. Each takes the repo's root last, defaulting to the
  one found from the working directory.
- **The store**: `readComments`, `addComment`, `updateComment`, `deleteComment`,
  `resolveComment`, `listOpenComments` and `addressOfCommentsFile`, each taking
  a folder from `commentsFolder`, `plainFolder(dir)` or `boardsFolder(dir)`.
- **The comments API**: `answerComments`, for any folder, and
  `answerCommentsApi`, the mockups version.
- **The registry**: `registerWhenListening(httpServer, source)`, which does
  everything a server needs, and `registerServer`, `unregisterServer`,
  `readRegistry`, `liveServers` and `isRunning`.
- **The sessions**: `listenForComments`, `answerSessionsApi` and
  `sendToConnectedSession`, whose last argument is an optional hint.
- **The event stream**: `openEventStream`, `sendEvent` and `writeToClients`.
- **The options**: `answerOptionsApi`, `readOptions`, `pinSavedTheme`,
  `DEFAULT_OPTIONS` and `OPTION_CHOICES`.
- **The repo**: `findRepoDir`, which finds the folder holding `.comments/`,
  `findInitDir`, the folder `comments init` sets up, and `loadRepoEnv`.
- **The browser files**: `overlayDir`, served at `/_/overlay/`, and `uiDir`,
  served at `/_/ui/`. `resolveUiImport` finds a package the UI stylesheets
  import by its bare name, such as `@fontsource/roboto/400.css`.

`@euanmsm/comments/init` exports `initComments({ repoDir })`, which another
package's init can call first, as mockups does. It returns each path and whether
it was `wrote`, `updated`, `kept` or `skipped`.

The overlay's own calls are in `@euanmsm/comments/overlay/embed.js`:
`startEmbeddedOverlay({ noun, listCommand, appRoot })` draws the bar once,
`showAddress(address, { file })` shows one address's comments, and
`hideOverlay()` hides the bar. The addon and the app client use them.

## Which `.comments/`

Every part finds the same folder the same way, from where it runs: the plugin
and the Storybook addon from the dev server's folder, mockups from the folder
holding `.mockups/`, and the CLI and the channel from the working directory, or
for the channel `CLAUDE_PROJECT_DIR`. The folder holding `.comments/` is the
nearest at or above that start with a `.comments/config.json`, else the nearest
with a `.git`, else the nearest with a `package.json`, else the start itself.
`config.json` marks the folder, so keep it, even empty.

So in a monorepo, `.comments/` sits at the root unless an app has a
`.comments/config.json` of its own, which `comments init` run in the app's
folder writes. Then the app's dev server, its Storybook and its mockups all use
the app's, and the CLI and channel use it when run from inside the app, or with
`--root <dir>` from anywhere. File paths saved with comments are taken from the
folder holding `.comments/`.

## Styles

`@euanmsm/comments/ui.css` is the package's shared UI stylesheet: its fonts, its
`--mk-` tokens and its `mk-button__*` and `mk-kbd__*` classes. The overlay's CSS
imports what it needs by itself. A whole page drawn by a package, such as the
mockups canvas, links `ui.css` and then `ui/page.css`, which sets the page's
base and scroll bars.
