---
name: mockups
description:
  'MANDATORY: Invoke this skill BEFORE making or changing a mockup board,
  section or frame in .mockups/, and whenever the user says to pick up the
  mockup comments, or the comments on Storybook or the web app. Also invoke for
  any `mockups` channel message. Covers how boards are laid out, writing and
  rendering frames, and how comments are listed and resolved. Never edit a
  board.json or *.comments.json file by hand.'
user-invocable: true
---

<!-- Managed by @euanmsm/mockups {{version}}. Don't edit: mockups dev rewrites it. -->

# Mockups

Mockups are designs drawn before they are built, as plain HTML files that use
the repository's real styles. They sit on boards, which the mockups server
(`npm run mockups`) shows as canvases you pan and zoom. Comments left on them in
the browser are saved beside each frame.

## Where things are

- `.mockups/config.json`: the settings, including the stylesheets every frame
  links and, in `cssModules`, where the component CSS comes from
- `.mockups/boards/<board>/`: one board, which groups the designs for one piece
  of work
- `.mockups/boards/<board>/board.json`: the board's title, sections and frames.
  Only `npm run boards` changes it
- `.mockups/boards/<board>/<frame>.html`: one frame, which is one mockup
- `.mockups/boards/<board>/<frame>.comments.json`: that frame's comments. Only
  `npm run comments:mockups` changes it
- `.mockups/boards/<board>/board.css`: styles only this board uses, with its
  icons and images beside it
- `.mockups/shells/<name>.html`: the chrome that wraps a frame, with
  `<!-- content -->` where the frame goes

A board's sections are titled rows that group its frames. The board lays itself
out: sections stack top to bottom in order, and each section's frames sit in a
row.

## Making and changing boards

1. Manage boards only with `npm run boards -- <command>`. Run
   `npm run boards -- --help` for every command. **Never edit `board.json` by
   hand**: the script checks each change and writes the file safely.
2. Start with `npm run boards -- show <board>` to see what is there, or
   `npm run boards -- list` for every board.
3. Add a frame with `add-frame`, giving it a `--title`, a `--section`, the page
   `--route` it shows and a `--shell`. It makes `<frame>.html` with the shell
   line. Write the mockup into that file with Edit and Write. A page frame is a
   fixed 1440 × 900 window by default, its page scrolling inside it. Give
   `--width` and `--height` for another window, such as a phone, or
   `--width fit` for a component that takes its content's size.
4. Explain the flow on the board, not only in the HTML: group frames into
   sections, and give a frame `--notes` for what it shows and when, which sit
   under it on the canvas. Order frames and sections with `move-frame` and
   `move-section`.
5. Check your work with `npm run boards -- render <board>`, or
   `render <board> <frame>` for one frame's whole page. It prints the PNG's
   path. **Open the PNG and look at it before saying the mockup is done.**

## Writing a frame

A frame file holds only the page's content. Its first line names the shell that
wraps it, and a note on the second line says what the frame shows:

```html
<!-- shell: teacher -->
<!-- note: Helen opened the class from the sidebar. -->
<h1 class="page-header__title">Year 11 Biology</h1>
```

- A frame with no shell line gets the empty shell, `none`.
- Use the real component classes. When `config.json` sets `cssModules`, a class
  `.x` in a component's `name.module.css` is written `name__x`. Read the
  component's source to copy its elements and classes.
- Put anything the component library lacks in the board's `board.css`. When two
  boards need the same piece, it belongs in the component library.
- Icons and images sit in the board's folder. `board.css` and the frames reach
  them by file name, such as `url(icon-eye.svg)`.
- Type the data straight into the HTML. Use realistic people and content from
  the repository's seed data when it has some.
- No JavaScript. Each frame is a still picture of the page.

## Picking up comments

When the user says to pick up the mockup comments:

1. Run `npm run comments:mockups` to list every open comment, grouped by board
   then frame. Each frame shows the HTML file to edit.
2. For a frame comment, edit that frame's HTML file. The address
   `/explain-it/step-card` is the file
   `.mockups/boards/explain-it/step-card.html`. A board note, listed as "board
   note at x, y" with the address `/explain-it`, is about the board itself:
   change it with `npm run boards`, never by editing `board.json`.
3. Resolve it with a one-line note of what changed:
   `npm run comments:mockups -- resolve <id> "<what changed>"`
4. If a comment is unclear, ask about it in chat and leave it open instead of
   guessing.

A repository can also put the comment bar on Storybook and on its web app's dev
server. When `package.json` has the scripts, the user saying to pick up the
Storybook or app comments works the same way:

- `npm run comments:storybook` lists Storybook comments by story. The comment's
  file is the story file, and the change usually belongs in the component or
  page it shows. Resolve with
  `npm run comments:storybook -- resolve <id> "<what changed>"`.
- `npm run comments:app` lists web app comments by page, keyed by route pattern.
  The comment's file is the page file. Resolve with
  `npm run comments:app -- resolve <id> "<what changed>"`.

## Channel messages

A `mockups` channel message is one comment, sent to this session the moment it
was saved. Its `source` attribute says where it was left, `address` where on it,
`file` which file to change and `comment_id` which comment it is. Follow steps 2
to 4 above for that source:

- `source="mockups"`: the address `/<board>/<frame>` is a frame, and `file` is
  the HTML file to edit. The address `/<board>` is a board note, and `file` is
  the board's `board.json`: change the board with `npm run boards`, never by
  hand. Resolve with `npm run comments:mockups -- resolve`.
- `source="storybook"`: `file` is the story file. Resolve with
  `npm run comments:storybook -- resolve`.
- `source="app"`: `file` is the page file, and `address` its route pattern.
  Resolve with `npm run comments:app -- resolve`.

**Never edit a `*.comments.json` file by hand.** Only the comments scripts
change them.
