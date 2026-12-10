---
'@euanmsm/mockups': major
---

Mockups now uses `@euanmsm/comments` 0.2.0's one `.comments/` folder. This is a
breaking change.

- **Comments move.** A frame's comments are saved in
  `.comments/mockups/<board>/<frame>.comments.json`, and a board's notes in
  `.comments/mockups/<board>/board.comments.json`, no longer beside the frames
  in `.mockups/boards/<board>/`. Each new comment records its file. The
  `.comments/` is the one `comments` finds from the folder holding `.mockups/`,
  so the two always agree.
- **Comments follow their frames.** Deleting a frame or a board, on the canvas
  or with `npm run boards`, deletes its comments in `.comments/mockups/` too.
- **Options move.** The canvas's saved choices are in
  `.comments/.local/options.json`, shared with the comment bar on Storybook and
  apps. `.mockups/.local/` and `.mockups/.gitignore` are no longer used.
- **The channel finds the server.** `mockups dev` lists itself in
  `.comments/.local/servers/` while it runs, so the `comments` channel needs no
  port variable. Board notes reach Claude with a reminder to change the board
  with `npm run boards`.
- **Commands.** `npm run comments` lists every open comment, and
  `npx comments resolve <id> "<what changed>"` resolves one. The
  `mockups comments` and `mockups channel` commands are gone, and `init` no
  longer adds the `comments:mockups` script or the `mockups` server in
  `.mcp.json`.
- **No purple.** The toolbar's Comment button is an icon button like the rest,
  lit blue while comment mode is on, with the open count as a small badge in
  full screen. Comment pins, outlines and badges use the comment bar's blue.
- **Init.** `mockups init` runs `comments init` first, which writes
  `.comments/`, the `comments` script and the `comments` server in `.mcp.json`.

To upgrade a repo:

1. Run `npx mockups init`, or `npx comments init`. Either keeps every file you
   have.
2. Move each board's comments files, `*.comments.json`, from
   `.mockups/boards/<board>/` to `.comments/mockups/<board>/`, keeping their
   names.
3. In `.mcp.json`, delete the old `mockups` server; `init` adds the `comments`
   one. In `package.json`, delete the `comments:mockups` script.
4. In `~/.zshrc`, replace the `claude()` function with the one in the
   `@euanmsm/comments` README, which looks for `"comments"` and sets
   `COMMENTS_CHANNEL=1`.
5. Delete `.mockups/.gitignore` and `.mockups/.local/`. Your saved theme and bar
   choices start fresh, or move `.mockups/.local/options.json` to
   `.comments/.local/options.json`.
