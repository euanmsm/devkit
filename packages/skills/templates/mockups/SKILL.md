---
name: mockups
description:
  'MANDATORY: Invoke this skill BEFORE writing or changing a mockup in
  .mockups/, and whenever the user says to pick up the mockup comments, or the
  comments on Storybook or the web app. Also invoke for any `mockups` channel
  message. Covers how pages, states and shells are laid out, and how comments
  are listed and resolved through the mockups CLI. Never edit a
  *.comments.json file by hand.'
user-invocable: true
---

{{marker}}

# Mockups

**This skill needs `@euanmsm/mockups`.** Check it is installed before anything
else:

```bash
npx --no-install mockups --help
```

If that fails, **stop** and tell the user to install it:

```bash
npm i -D @euanmsm/mockups
npx --no-install mockups init
```

Mockups are pages designed before they are built, as plain HTML files that use
the repository's real styles. They live in `.mockups/`, and every comment left
on them is saved there too.

## Where things are

- `.mockups/config.json` — the settings, including the stylesheets every state
  links and any `sources`, which are other dev servers with the comment bar
- `.mockups/shells/<name>.html` — the frames that wrap a state, with
  `<!-- content -->` where the state goes
- `.mockups/pages/<app path>/page.json` — the page's states, in order
- `.mockups/pages/<app path>/<state>.html` — one state
- `.mockups/pages/<app path>/page.css` — styles only that page uses
- `.mockups/pages/<app path>/needs.md` — what the page is waiting on
- `.mockups/comments/<source>/` — comments left on Storybook or the web app

A state's path is its page path plus its name. The state
`/classes/[classId]/recall/loaded` is the file
`.mockups/pages/classes/[classId]/recall/loaded.html`.

## Writing a state

A state file holds only the page's content. Its first line names its shell, and
the second says what the state shows:

```html
<!-- shell: teacher -->
<!-- note: Helen opened the class from the sidebar. -->
<h1 class="page-header__title">Year 11 Biology</h1>
```

- Add every new state to its page's `page.json`, or it is not served.
- Use the real component classes. A class `.x` in a component's
  `name.module.css` is written `name__x`. Read the component's source to copy
  its elements and classes.
- Put anything the component library lacks in the page's `page.css`.
- Type the data straight into the HTML. Use realistic people and content from
  the repository's seed data when it has some.
- No JavaScript. Each state is a still picture of the page.

## Picking up comments

When the user says to pick up the mockup comments:

1. Run `npx --no-install mockups comments` to list every open comment, grouped
   by state path.
2. For each comment, edit that state's HTML file to do what the note asks.
3. Resolve it with a one-line note of what changed:
   `npx --no-install mockups comments resolve <id> "<what changed>"`
4. If a comment is unclear, ask about it in chat and leave it open instead of
   guessing.

Comments on a source work the same way with its name after `comments`, such as
`npx --no-install mockups comments storybook`. There the comment's `file` is
the story or page source file, and the change usually belongs in the component
or page it shows.

## Channel messages

A `mockups` channel message is one comment, sent the moment it was saved. Its
`source` attribute is `mockups` or a source's name, `file` names the file, and
`comment_id` the comment. Follow steps 2 to 4 above, resolving with the command
for that source.

**Never edit a `*.comments.json` file by hand.** Only the CLI changes them.
