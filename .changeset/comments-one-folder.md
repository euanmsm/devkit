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
- **The channel finds servers by itself.** Each dev server registers in
  `.comments/.local/servers.json`, so no port variables are needed. The MCP
  server is now named `comments`, its gate is `COMMENTS_CHANNEL=1`, and its
  instructions are generic, with per-source hints from the config.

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
