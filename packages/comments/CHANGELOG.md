# @euanmsm/comments

## 0.1.0

### Minor Changes

- e718c5e: Add `@euanmsm/comments`, the comment bar moved out of Curricular's
  mockups. It puts a comment overlay on Storybook stories and Vite dev server
  pages, saves each comment beside the thing it is on, lists and resolves them
  from a script built on `runCommentsCli`, and sends new comments straight to a
  connected Claude Code session through the `comments-channel` MCP server. Its
  look comes from its own `--mk-` tokens and fonts, so it needs nothing from the
  host's styles.
