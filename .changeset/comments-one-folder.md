---
'@euanmsm/comments': minor
---

Every comment now lives in one `.comments/` folder at the repo's root, and each
host is wired in without glue files. This is a breaking change.

- **One folder.** Comments are saved under `.comments/<source>/`, such as
  `.comments/storybook/` and `.comments/app/`, with one shared options file in
  `.comments/.local/options.json` and an optional `.comments/config.json`.
- **Storybook in one line.** `addons: ['@euanmsm/comments/storybook']` adds the
  plugin and the overlay in `storybook dev` only.
- **An app in two snippets.** `commentsPlugin()` from `@euanmsm/comments/vite`,
  and `startPageComments({ resolvePage })` from `@euanmsm/comments/app`.
- **One command.** The `comments` bin lists (`npm run comments`), resolves
  (`comments resolve <id> "<what changed>"`), sets a repo up (`comments init`)
  and runs the channel (`comments channel`).
- **The channel finds servers by itself.** Each dev server registers in its own
  file, `.comments/.local/servers/<source>.json`, so no port variables are
  needed, and servers starting or stopping together never clobber each other.
  The MCP server is now named `comments`, its gate is `COMMENTS_CHANNEL=1`, and
  its instructions are generic, with per-source hints from the config.
- **A sub-folder can have its own.** Every part uses the nearest folder with a
  `.comments/config.json`, else the repo's root, so mockups and `comments` agree
  on the folder. `comments init` sets up the nearest folder with a
  `package.json`, so a monorepo's app gets its own `.comments/`.
- **The bar moves, shrinks and turns blue.** The overlay's accent is the design
  system's sky blue, darkened so white text on it reads, in place of purple. The
  bar sits on any edge: pick Top, Right, Bottom or Left from its move button,
  press M to go round them, or drag it by its grip or any part of it and let go
  to snap to the nearest edge. On the left or right it stands upright, its
  buttons shown as icons. Its minimise button shrinks it to a dot with the open
  count in a corner, which can be dragged to any corner and clicked to bring the
  bar back; while minimised, C still comments and M moves the dot to the next
  corner. Menus, the panel and popovers open clear of the bar on every side, and
  the side, minimised state and corner are saved in `options.json` as
  `overlayBarSide`, `overlayBarMinimised` and `overlayDotCorner`, shared by
  every host.
- **`--root <dir>`.** `comments channel --root apps/web`, and `list` and
  `resolve`, use another folder's `.comments/`, for an app in a monorepo.

What breaks:

- `commentsPlugin` no longer takes `name`, `commentsDir` or `optionsFile`;
  `addressPattern` is optional.
- The `comments-channel` bin and the `@euanmsm/comments/cli` export are gone.
- `boardsFolder()` needs a folder; it no longer reads `MOCKUPS_BOARDS_DIR`.
- `answerCommentsApi` takes `{ boardsDir, findAddress, repoDir, hintFor }` and
  saves under `.comments/mockups/`.

To upgrade a repo:

1. Run `npx comments init`.
2. Move its comment files into `.comments/<source>/`, keeping their paths, such
   as `.storybook/comments/*.comments.json` into `.comments/storybook/`.
3. Replace the hand-written Storybook and app glue files and the `comments:*`
   scripts with the addon, the plugin and `startPageComments`.
4. In `.mcp.json`, replace the old `mockups` channel entry with the `comments`
   one `init` adds, and update the `claude()` function in `~/.zshrc` to the one
   in the README, which looks for `"comments"` and sets `COMMENTS_CHANNEL=1`.
