# @euanmsm/skills

## 0.12.0

### Minor Changes

- 81b4158: Add the `mockups` skill, which teaches an agent how mockups are laid
  out in `.mockups/` and how to pick up the comments left on them with
  `@euanmsm/mockups`.

## 0.11.0

### Minor Changes

- e4d4861: The review page now takes review comments. Click the `+` beside a
  line number to comment on that line, drag it or shift-click another line for a
  range, or use a file's **Comment** button for the whole file. Comments are
  kept in the browser per branch, beside the read marks, so rebuilding the page
  keeps them.

  A comments sheet (`c`) lists them in reading order and jumps to each one, and
  **Export JSON** saves them with GitHub's review comment fields (`path`,
  `line`, `side`, `start_line`, `start_side`, `subject_type`), ready to post to
  the PR.

  Large branches are also much faster to hover and type in: files far off screen
  are no longer drawn or hit-tested, and the page no longer asks the browser
  what is under the mouse on every move.

## 0.10.0

### Minor Changes

- 51e7891: Adds the `review-page` skill: one HTML page for reviewing a branch.
  It opens with what the branch does, then walks the changed files in reading
  order, each file's real diff beside notes on its context, what changed and
  what every hunk does. A file tree shows the changed files among their
  neighbours, and when the branch changes what users see, the page ends with
  walkthroughs for checking it by hand.

  The agent writes only the notes, as JSON. `skills review-page prepare` writes
  the brief it plans from, and `skills review-page build` checks the notes
  against the diff — every file placed once, one note per hunk, every cited line
  in the diff — and only writes the page when they pass. Set `outputDir` to
  change where pages are built and `editor` to pick VS Code or Cursor for file
  links.

## 0.9.0

### Minor Changes

- f49d6bf: Adds the `issues` skill: how Claude writes, links and plans issues on
  Linear, GitHub or both. It covers two-to-four-word titles, a leaf template for
  issues that become one PR and a parent template for groups of them, a plain
  writing style that names real code in backticks and shows shapes with short
  snippets, architecture documents on parent issues, and a status lifecycle
  where every issue Claude creates starts in Backlog and is never closed by it.

  The writing rules are shared. The mechanics are written per tracker: the
  Linear MCP's fields and documents, or `gh` and the GitHub API for sub-issues,
  blocked-by relations and project status. Set `trackers` to leave out the one a
  repository does not use, `layerOrder` to change how features split into
  leaves, and `testingRules` to point at the repository's testing conventions.

## 0.8.0

### Minor Changes

- ba4a615: `/pr` now posts a collapsed Manual QA checklist. With every toggle
  closed, the boxes fit one browser window, so ticking them no longer means
  scrolling past every step's instructions. The steps, their checks and what the
  gate enforces are unchanged; only the layout is new.

  Each section is now three parts:

  - a bold section line naming who runs it and roughly how long it takes, such
    as `**Backend** · agent · about 7 min`, in place of the `---` rule, the
    heading and the timing line;
  - one line per box, with `[blocking]` dropped and `· if-time` kept;
  - one "How to run" toggle, holding the section's setup, teardown and Covered
    by line, then each step's instructions in a toggle of its own.

  The boot block and triage line, the gaps and the Local CI notes are toggles
  too. Drafters and checkers now keep step titles to 70 characters, so a list
  line never wraps, and send back any step whose body holds a `<details>` or
  `<summary>` tag. The list is capped at 20 steps whatever the `budget` allows,
  cutting if-time steps first.

  `publish` splits a long checklist only between sections or step toggles, and
  every comment opens and closes each toggle it holds.

  The gate reads a step as its list line plus its toggle. On a push it also
  strips the ` · ❌ failed` that `manual-qa` appends to a failed step's line,
  keeps the latest note in each step's toggle and in the Local CI notes, and
  names a stale step by its list line. Its banner is now one visible line, with
  the counts and the stale steps in a toggle. A checklist from before this
  layout, still open on a PR, resets and counts as before, and `/pr` rewrites it
  in the new layout the next time it runs.

  To pick this up in a repository, update its `manual-qa` skill to tick on the
  list line, paste observations at the end of the step's toggle, append
  ` · ❌ failed` to a failed step's line, and never move a `<details>`,
  `<summary>` or `</details>` tag.

## 0.7.0

### Minor Changes

- 37ed4bb: Every branch skill now compares a branch with its parent, not with
  `baseBranch`. That covers `code-review`, `pr`, `dead-code`, `reading-order`,
  `clean-comments` and `clean-commit-history`. A new `skills base` command finds
  the parent from:

  - the branch's open PR;
  - a `gh stack`;
  - the parent git recorded when the branch was created;
  - the branch reflog.

  It falls back to `baseBranch` only when none of those answers. A stacked
  branch's review, PR checklist, dead-code check, reading order, comment cleanup
  and history rewrite no longer include its parents' changes. Each skill says
  which base it chose and why before it starts. A parent that has merged gives
  way to `baseBranch`, from the parent's last commit after a squash merge. A
  parent that is gone without a merged PR stops the skill instead of silently
  using `baseBranch`. The PR config's `base` key is no longer used.

  The code review labels every finding with its scope:

  - the branch caused it;
  - it was carried over from code the branch rewrote or moved;
  - it is outside the branch.

  Verifiers relabel a wrong scope instead of refuting an old problem. The report
  gives each scope its own section and writes low-severity findings as a table.
  Only the branch's and carried-over findings go on the PR. "Not this branch"
  ends with a suggested Linear issue for each medium or higher finding, and the
  skill offers to create them. Findings now merge by location by default, so
  several lenses flagging one line give one finding. Two findings from the same
  reviewer are never merged, in either mode.

  `wt -b <branch>` records the branch it forked from as the parent, where the
  branch skills look for it.

## 0.6.0

### Minor Changes

- a1f5f06: Make `/pr` checklists short enough to finish in under 30 minutes. A
  triage step sizes each diff first: a pure move gets one smoke check, and the
  boot block only starts what the diff needs. A new prune phase merges and drops
  inventory entries, and checkers delete steps that would pass on main or repeat
  a test. Each section shares one setup, and every checklist has a step and
  minutes budget. Behaviour a test proves is cited on a Covered by line, and a
  new Deploy and Config Checks section covers what the diff needs outside the
  repo; post-deploy checks have no box, so they never hold up the merge.
  Pipeline notes move to the author's report.

  New PR config keys: `layers[].touches`, conditional `boot.start`, `boot.stop`
  and `boot.variables` entries (`{ run | from, when }`), `outsideRepo` and
  `budget`.

  The QA gate's reset now keeps only the latest Observed note per step, and
  names steps that cite a file the push changed.

## 0.5.0

### Minor Changes

- 618c2b6: pr: draft steps right the first time, and verify them faster.
  Drafters now get the verified boot block and read the traps file, so a step no
  longer guesses at variables the boot block never defines. The boot block is
  verified before drafting starts. Human sections are drafted in groups of up to
  8 entries, like the backend. "Covered by test" claims are checked by the same
  checker as their group's steps instead of one agent each. Re-checks after the
  first round always run on Sonnet, and the `narrowRounds` experiment is gone; a
  config that still sets it now fails sync. A run where 3 or more steps failed
  returns `trapCandidates`, the repeated mistakes worth adding to the traps
  file, and the skill offers to add them.

  The published checklist no longer ends with a "Not covered by these checks"
  list; it holds only steps. Gaps stay in the workflow result, and the skill
  still names each unresolved unit when it reports.

## 0.4.0

### Minor Changes

- c5b3586: `pr`: a human section can now be split in two with its new `agent`
  option. The checklist then puts every step Claude in Chrome can run under the
  agent half's heading, and keeps only the steps that need a person's judgement
  — how it looks, how a flow feels, a real screen reader — under the section's
  own title. Numbering runs on across both headings. Sections without `agent`
  are unchanged.
- 67de8e6: New `reading-order` skill. `/reading-order` reads the branch's diff
  over the base and writes `tmp/<branch>/reading-order.tmp.md`: the changed
  files as an ordered list of links for a reviewer, with brief notes where they
  help. Its one option, `outputDir`, moves the file out of `tmp`.

## 0.3.0

### Minor Changes

- 5912f8b: Fixes and options so a repository can adopt every skill without a
  fork.

  - `clean-comments`: each `comments-specialist` now loads its own skills with
    the `Skill` tool, so a preflight gate that checks each agent no longer
    blocks its edits. New `typecheckPaths` option.
  - `code-review`: new `dedupe` (`by: 'lens' | 'location'`, `lines`) and
    `verdicts` (`'all-refute' | 'any-refutes'`) config keys, and four more
    coverage prompt slots. The generated workflow passes `@euanmsm/terse`.
  - `pr`: new `name` option. Stories are found by import as well as by name
    (`storyMatch`). The QA gate trusts a checklist whose author can push,
    instead of reading `author_association`, which hid private organisation
    members. A failed `gh stack` lookup now stops the prepass instead of falling
    back to the base branch, and publish no longer changes an open PR's base
    unless given `--set-base`. `qaGate` takes
    `{ nodeVersion | nodeVersionFile, install: 'npx' | 'lockfile' }`. A stale
    checklist with no boxes now fails the gate rather than passing; re-run the
    skill on such PRs.
  - `dead-code`: new `typecheck` option.
  - New shared `format: 'prettier'` setting, which formats generated files with
    the repository's Prettier so `check` stays stable.
  - `code-review`: the skill's default `name` is now `review`, so it runs as
    `/review` and is written to `<skillsDir>/review/`. Set
    `"name": "code-review"` to keep the old command. The `skills.json` key stays
    `code-review`.

### Patch Changes

- 5aba561: The /pr workflow now gives a failing checklist step two verification
  rounds instead of four, so it finishes sooner.

## 0.2.1

### Patch Changes

- b89d81c: Patch the low-severity findings from the deep review.

  - core: `loadConfig` reads a file saved with a byte order mark, and a lone
    string pattern counts as one pattern.
  - vouch: a malformed allowlist names the config instead of crashing.
  - preflight: a skill loaded with a slash command counts as loaded, and path
    rules match on Windows.
  - shellgate: blocks `>&` redirects, BSD `sed -I`, `ruby -i` and more `perl -i`
    and `gawk` forms, and stops blocking read-only `git apply` flags, quoted
    `tee`, `\EOF` heredocs and `>` inside `(( ))`.
  - secure: config files in gitignored folders are skipped, `.gitignore` lines
    with CRLF or trailing spaces match, and the launcher reports errors in one
    line.
  - terse: TypeScript overloads share their JSDoc, one-line bodies are held to
    tag coverage, a logic comment at the end of a file is checked, git colour
    settings no longer hide changes, and `terse-watch` stays quiet on a bad
    config.
  - dead-code: branch mode no longer crashes when a workspace was a plain folder
    at the fork point, and only a real generated-file marker hides findings.
  - wt: refuses a locked worktree or an out-of-range port up front, validates
    `supabase.link` entries, and reads env files as dotenv does.
  - skills: `skills help` exits 0, a config module with no default export is an
    error, sync handles `agentsDir` and `rulesDir` naming one folder, reused
    finding ids no longer overwrite each other's verdicts, the import graph
    survives unreadable files and `$` in names, and the PR gate catches a
    missing continuation comment and a reset racing a re-publish.

- fe6c529: Fix the medium-severity findings from the deep review.

  - vouch: runs without a `.git` (Docker builds, tarballs), finds packages in
    `node_modules` from the cwd up to the git root, says when an allowlisted
    package is not installed, and can start npm on Windows.
  - preflight: a file in a nested checkout or worktree follows that checkout's
    own map, or the nearest enclosing one when it has none.
  - shellgate: blocks writes hidden behind a fake heredoc, a quoted path with a
    space, a `cd` inside a subshell, an interpreter behind `env` or a path, Bun
    and Deno write calls, and scripts that name an unrelated absolute path.
  - secure: pre-commit semgrep and lockfile-lint read the staged content,
    renamed and non-ASCII files included; the `.gitignore` check fails when a
    required pattern is negated; `Function(` and similar patterns no longer
    match identifiers that merely end in them.
  - terse: catches lines added inside an over-long comment block, checks
    one-line `/** */` comments, stops reading template literals as comments,
    accepts decorated and directive-led declarations, handles non-ASCII paths
    and CRLF edits, and `terse-watch` no longer drops a second identical
    violation.
  - dead-code: branch mode no longer reports old debt as new when the branch
    moves a project folder, or when `files` is left out of `include`.
  - wt: `wt supabase` rebuilds a missing worktree override instead of using the
    main stack, linked worktrees read the main checkout's `wt.local.json`,
    concurrent creates get distinct slots, `wt -d` removes a worktree whose
    folder is gone, editors and multiplexers are never killed, the Supabase
    guard reads ports and env files correctly, and an unreadable folder no
    longer aborts create.
  - skills: code-review, clean-comments and clean-commit-history use
    `origin/<base>` when it is ahead of the local base, the code-review skill
    passes absolute paths and works under zsh, duplicate bundle keys are
    refused, target paths are normalised, large file lists no longer hit E2BIG,
    the PR prepass lists moved files and reads non-ASCII paths, ignores the
    user's diff settings and survives unreadable paths, and CRLF checkouts count
    as in step.

- Updated dependencies [b89d81c]
  - @euanmsm/devkit-core@0.1.1

## 0.2.0

### Minor Changes

- 55ef1ab: Add a `dead-code` skill and run `@euanmsm/dead-code` in the code
  review's prepass.

  - The prepass has a new built-in `deadCode` check, used when
    `@euanmsm/dead-code` is installed, in place of raw knip. In diff mode it
    runs `dead-code branch --json <base>`, so reviewers see what the branch
    newly left dead in any file, with the known false positives set apart and
    explained. In target mode it runs `dead-code --json -- <files>`, so a file
    named like a command stays a path. `prepass.deadCode` switches it (`'auto'`,
    `true`, `false`), and `knip` stays the fallback. Installed means declared in
    the root `package.json` or a workspace from it or `pnpm-workspace.yaml`.
  - `skills prepass tools` takes `--base <commit>`, and the code-review skill
    passes the merge base in diff mode only; an empty `--base` counts as none. A
    tool's new `baseCommand` field runs in its place, with the base appended,
    and `errorExitCodes` marks the exit codes that mean the tool itself failed.
    Replacing a built-in's `command` without its `baseCommand` is a config
    error.
  - A JSON tool's report is now the JSON on its stdout alone, kept even when the
    tool failed, with its stderr in the sentinel entry. npx finding no package
    it may install, and a JSON tool exiting non-zero without JSON, count as
    `failed`.
  - The review's verifier keeps a finding in a file the diff did not touch when
    the dead-code branch report lists it, and the dead-code lens says that
    report counts uncommitted edits.
  - The new `dead-code` skill, written from `.devkit/skills.json`, finds,
    verifies and removes dead code through `npx --no-install dead-code`. It
    stops at a preflight when the package is missing, and `skills sync` warns
    about it. It resolves the branch base from `origin/<baseBranch>` or the
    local branch, and never deletes a file `skills sync` generated. When
    enabled, the code review's `dead-code` lens loads it by default.

## 0.1.0

### Minor Changes

- acb8c57: Add the `code-review` skill: a deep multi-agent review whose workflow
  script is generated from `.devkit/code-review.mjs`, with built-in lenses,
  bundles and prompt wording a repository overrides only where it differs. Adds
  `skills prepass`, which the skill runs for its background typecheck, lint and
  import graph, plus a terse comment check and a knip dead-code check over the
  files under review whenever the repository has those tools installed. Adds a
  shared `rulesDir` setting.
- 870c616: Add the `pr` skill: opens the pull request with a summary and a
  Manual QA checklist whose every step is verified against the code, configured
  per repository in `.devkit/pr.mjs`. Adds `skills pr prepass|publish`, and
  `skills qa-gate reset|status` with an optional GitHub workflow that un-ticks
  the checklist on every push.
- 0db9d9e: Add `@euanmsm/skills`, which writes shared Claude Code skills into a
  repository from `.devkit/skills.json`. Ships `clean-commit-history` and
  `clean-comments` (with its `comments-specialist` agent), plus `skills check`
  to fail CI when the generated files drift from the config.
