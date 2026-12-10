# @euanmsm/mockups

## 1.0.0

### Major Changes

- 224217d: Replace the page-based mockups with Curricular's boards, moved out as
  a package any repo can use. Mockups are now frames laid out on boards in
  `.mockups/boards/`, shown on a canvas you pan and zoom, each frame wrapped in
  a shell from `.mockups/shells/` and linking the stylesheets
  `.mockups/config.json` lists, with component CSS modules built in when
  `cssModules` is set.

  The `mockups` command now has `dev` to run the server (on `MOCKUPS_PORT`, or
  6008), `boards` to make, change, print and render boards, `comments` to list
  and resolve comments, `init` to set a repo up, and `channel` to run the MCP
  channel server that sends comments to a Claude session. `mockups serve` and
  the `@euanmsm/mockups/vite` export are gone: the comment bar for Storybook and
  app pages is now `@euanmsm/comments`, which this package depends on.

  The package now installs and maintains its own Claude Code skill:
  `mockups init` writes it to `.claude/skills/mockups/SKILL.md`, `mockups dev`
  keeps it current at every start, and `mockups skill` refreshes it on demand.

### Patch Changes

- Updated dependencies [e718c5e]
  - @euanmsm/comments@0.1.0

## 0.1.0

### Minor Changes

- 4bfd482: Add the mockups package, moved out of Curricular: page mockups as
  plain HTML in a tracked `.mockups/` folder, served with the repository's real
  styles, with a comment bar whose comments reach Claude Code. `mockups init`
  sets a repository up, `mockups serve` runs the server, `mockups comments`
  lists and resolves comments, and `@euanmsm/mockups/vite` puts the same comment
  bar on Storybook or the web app.
