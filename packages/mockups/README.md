# @euanmsm/mockups

Pages designed before they're built, as plain HTML files that use the
repository's real styles. Each page shows every state it can reach. Comments
left in the browser are saved beside each state, tracked in git, and reach
Claude Code when asked — or straight away, through a Claude Code channel.

The same comment bar can sit on Storybook and on the running web app, saving
their comments into the same folder.

## Installing

```sh
npm i -D @euanmsm/mockups
npx --no-install mockups init
npx --no-install mockups serve
```

`init` writes these, keeping any file that already exists:

- `.mockups/config.json` — the settings, below
- `.mockups/.gitignore` — ignores `.local/`, where each person's overlay choices
  are saved
- `.mockups/shells/none.html` — the empty shell
- `.mockups/pages/example/` — one example page to copy and then delete
- the `mockups` server in `.mcp.json`, which Claude Code starts

Commit `.mockups/` and `.mcp.json`. Everything except `.mockups/.local/` is
meant to be tracked: the pages, the shells, and every comment, resolved or not.

To have Claude pick up comments the same way in every repository, turn on the
`mockups` skill from [`@euanmsm/skills`](../skills).

## What lives in `.mockups/`

```
.mockups/
  config.json                 settings
  shells/                     the frames that wrap a state, such as a signed-in layout
  pages/<app path>/           page.json, one HTML file per state, page.css, needs.md, images
    <state>.comments.json     the comments left on that state
  comments/<source>/          comments left in Storybook or the web app
  .local/                     not tracked: each person's overlay choices
```

## Settings

`.mockups/config.json`:

```json
{
  "name": "curricular",
  "portEnv": "MOCKUPS_PORT",
  "port": 4700,
  "stylesheets": [
    "packages/styles/src/fonts.css",
    "packages/styles/src/tokens.css",
    "packages/styles/src/base.css"
  ],
  "cssModules": {
    "dir": "packages/components/src/components",
    "globals": "packages/styles/src"
  },
  "sources": {
    "storybook": { "portEnv": "STORYBOOK_PORT", "noun": "story" },
    "app": { "portEnv": "WEB_PORT", "noun": "page" }
  }
}
```

| Setting       | What it does                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`        | Goes in the address the server prints, `http://mockups.<name>.localhost:<port>`. Defaults to the repository folder's name                                    |
| `portEnv`     | The environment variable holding the port. Defaults to `MOCKUPS_PORT`. The repository's `.env` is read first, without overriding variables that are set      |
| `port`        | The port to use when that variable is not set                                                                                                                |
| `stylesheets` | The global stylesheets every state links, in order, from the repository root. Their imports of npm packages, such as `@fontsource/roboto`, are served too    |
| `cssModules`  | Optional. The folder of component CSS modules, and the folder holding the global stylesheets they `composes … from global`. Leave it out without CSS modules |
| `sources`     | Optional. Other dev servers with the comment bar, each with its port and what the panel calls a state there                                                  |

## Pages and states

A page is an app path plus its states, and it lives at that path under
`.mockups/pages/`. The page `/classes/[classId]/recall` is the folder
`.mockups/pages/classes/[classId]/recall/`. Its `page.json` lists the states in
order, and each state is an HTML file named after it:

```json
{ "states": ["loaded", "empty", "failed"] }
```

A state's path is the page path plus its name, such as
`/classes/[classId]/recall/loaded`. That's also the address it opens at.

A page folder can also hold a `page.css` for styles only that page uses, which
every state of the page gets, and a `needs.md` for the API routes, components or
decisions the page is waiting on. SVG and PNG images in the folder are served
too, so a state can link to them by a relative path.

Run `npx mockups serve` and open the address it prints. The sidebar lists every
page with its states inside. On a state, the bar at the bottom switches mockup
and state and holds the comment button. Its buttons show their keyboard
shortcuts on hover. When the bar covers something, ⇅ or M moves it to the top.

## Writing a state

A state file holds only the page's content. Its first line names the shell that
wraps it, and a note on the second line says what the state shows:

```html
<!-- shell: teacher -->
<!-- note: Helen opened the class from the sidebar. -->
<header class="page-header__header">
  <h1 class="page-header__title">Year 11 Biology</h1>
</header>
<button class="button__button button__primary button__md">Set recall</button>
```

- **Shells** are the frames around a state, such as the signed-in layout, and
  live in `.mockups/shells/`. A shell is a whole HTML page with
  `<!-- content -->` where the state goes. A state with no shell line gets the
  empty shell, `none`.
- **Components** use the real component CSS when `cssModules` is set. A class
  `.x` in a component's `name.module.css` is written as `name__x`.
- **Anything not in the component library** goes in `page.css`.
- **No JavaScript** in states. Each state is a still picture of the page.

The open page reloads whenever a state, a shell, a page's CSS or state list, or
any configured stylesheet changes.

## Comments

Comments belong to one state and never show on another. Claude reads and
resolves them through the CLI, never by editing a comments file:

```sh
npx mockups comments                                   # open comments on the mockups
npx mockups comments resolve <id> "What changed"
npx mockups comments storybook                         # open comments on a source
npx mockups comments storybook resolve <id> "What changed"
```

## The comment bar on Storybook and the web app

Add the source under `sources` in the config, then add the Vite plugin to that
dev server. It saves comments under `.mockups/comments/<source>/`, and answers
only in the dev server, never in a build:

```ts
import { commentsPlugin } from '@euanmsm/mockups/vite';

commentsPlugin({
  source: 'storybook',
  statePattern: /^\/[a-z0-9-]+$/, // the state paths it accepts
  loopbackOnly: true, // refuse callers on other computers
});
```

Then start the overlay in the page, and tell it which state is showing:

```ts
import '@euanmsm/mockups/overlay/overlay.css';
import {
  hideOverlay,
  showState,
  startEmbeddedOverlay,
} from '@euanmsm/mockups/overlay/embed.js';

await startEmbeddedOverlay({
  noun: 'story',
  source: 'storybook',
  appRoot: document.getElementById('storybook-root'),
});
await showState(`/${storyId}`, { file: storyFile });
// hideOverlay() where there is nothing to comment on, such as a docs page
```

So that selectors in comments read the same as in the mockups, give the dev
server the same `name__class` CSS module names:

```ts
import { readableClassNames } from '@euanmsm/mockups/class-names';

export default {
  css: { modules: { generateScopedName: readableClassNames() } },
};
```

Classes outside `cssModules.dir` also get a short hash, since names like `page`
repeat across the app.

## Sending comments straight to a Claude session

A Claude Code session can receive each new comment as you save it, and act on it
straight away. This uses Claude Code channels, which are a research preview: the
`mockups` MCP server that `init` adds to `.mcp.json` pushes comments into the
session. It listens to the mockups server and every source in the config.

A session only receives them when started with the channels flag. Add this to
your `~/.zshrc` so `claude` adds the flag in any repository whose `.mcp.json`
lists the mockups server, and behaves normally everywhere else:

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

Then click "Connect session" in the comment bar and pick the session. Every
comment saved after that goes to it, until you disconnect, the session ends or
the server stops. Comments saved while nothing is connected wait for "pick up
the mockup comments" as usual.

Gotchas:

- Claude Code shows a warning screen at every start with the flag. It can't be
  turned off.
- The desktop app, the IDE extension and `claude -p` don't use the shell
  function, so their sessions never appear in the list.
- The mockups server only accepts connections from this computer, because a
  comment becomes an instruction to a session that can edit files. Set
  `loopbackOnly` on a source's plugin for the same protection there.

## How it's built

A small Node server with no build step. It serves each state inside its shell,
the configured stylesheets, the renamed component CSS, the comments API and live
reload, and loads the comment overlay into every state. The overlay and the
index page are plain browser JavaScript, served as they are.
[`plan/PLAN.md`](plan/PLAN.md) and [`plan/future.md`](plan/future.md) record the
decisions made while it was built inside Curricular.
