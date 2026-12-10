# Playground

A small React app, its Storybook and a mockups server, wired to this repo's own
`@euanmsm/comments` and `@euanmsm/mockups`, for trying them by hand. It is a
private workspace: never versioned or published, and outside `npm test`.

It has its own `.comments/`, which every part finds by its `config.json`, so
comments left here stay in `playground/.comments/`, never at the repo's root.

## Running it

From the repo's root:

```sh
npm install
npm run play
```

That starts all three, each line of output prefixed with its name. Ctrl-C stops
them all, and if one fails to start, such as on a busy port, the rest stop too.

| What      | Address                                  | Port variable    |
| --------- | ---------------------------------------- | ---------------- |
| App       | http://localhost:5180/home               | `APP_PORT`       |
| Storybook | http://localhost:6016                    | `STORYBOOK_PORT` |
| Mockups   | http://mockups.playground.localhost:6018 | `MOCKUPS_PORT`   |

Start one on its own with `npm run app`, `npm run storybook` or
`npm run mockups` inside `playground/`.

## What to try

Most pages, stories and frames below have seeded comments, open and resolved, so
pins show straight away. Press C to leave a new one.

- **The app**: `/home`, `/classes/9-maths` and `/settings`. Every class page
  shares the comments of `/classes/[classId]`, and "A missing page" hides the
  bar. Its class names read like `card__title` for components and
  `page__heading__47acf` for pages.
- **Storybook**: Components › Button › Primary, and Card › With Actions.
- **Mockups**: the Classes and Settings boards, which use the components' real
  classes and `src/styles/`. Change a board with `npm run boards -- --help`
  inside `playground/`.
- **The list**: `npm run play:comments` lists every open comment, and
  `npm run play:comments -- resolve <id> "<what changed>"` resolves one.

## Resetting

```sh
npm run play:reset
```

It restores the seeded comments and deletes any new comment files, touching
nothing outside `playground/.comments/`. It leaves `.comments/.local/`, the
bar's saved choices and the running servers' files, alone.

## Testing the channel

The repo's `.mcp.json` runs the `comments` channel with `--root playground`, so
a Claude session started at the repo's root follows `playground/.comments/`.
With the `claude()` function from the
[comments README](../packages/comments/README.md#sending-comments-straight-to-a-claude-session)
in `~/.zshrc`, start Claude at the repo's root:

```sh
claude
```

Without the function, start it as the function would:

```sh
COMMENTS_CHANNEL=1 MCP_PROTOCOL_NEGOTIATION=legacy \
  claude --dangerously-load-development-channels server:comments
```

Then, with `npm run play` running, click "Connect session" on any comment bar
and pick the session. New comments reach Claude with their files as paths from
the repo's root, such as `playground/src/pages/HomePage.jsx`, and Claude
resolves them with
`npx comments resolve <id> "<what changed>" --root playground`.
