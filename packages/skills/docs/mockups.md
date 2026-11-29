# mockups

Teaches an agent how mockups are laid out in `.mockups/`, how to write a state,
and how to pick up the comments left on mockups, Storybook or the web app.

It needs [`@euanmsm/mockups`](../../mockups) installed in the repository, and
`npx --no-install mockups init` run once to create `.mockups/`.

## Installing

```sh
npm i -D @euanmsm/mockups
npx --no-install mockups init
```

Then enable the skill in `.devkit/skills.json` and run
`npx --no-install skills sync`:

```json
{ "skills": { "mockups": {} } }
```

`skills sync` warns when `@euanmsm/mockups` is not a dependency, and still
writes the skill. The skill's first step runs `npx --no-install mockups --help`
and stops, with the install command, when that fails.

## Running it

```
/mockups
```

It also loads on its own when an agent is about to write or change a mockup,
when the user says to pick up the mockup comments, and on any `mockups` channel
message.

## What it does

- **Writing states.** It says where pages, states, shells and page styles live,
  that a new state must be added to its page's `page.json`, and that states use
  the real component classes and no JavaScript.
- **Picking up comments.** It lists open comments with
  `npx --no-install mockups comments`, edits each state to do what the note
  asks, and resolves the comment with a one-line note of what changed. An
  unclear comment is asked about in chat and left open. Comments on a source,
  such as Storybook, use the source's name after `comments`.
- **Channel messages.** A comment sent straight to the session is handled the
  same way, using the message's `source`, `file` and `comment_id`.

It never edits a `*.comments.json` file by hand.
