# TODO

## Done

- [x] **A dead-code package** — [`@euanmsm/dead-code`](packages/dead-code) wraps
      knip: a whole-repo check, a check of named paths, and `dead-code branch`,
      which reports only what a branch newly left dead. The standing false
      positives live in `dead-code.config.json`, each with its reason

## Next

- [ ] **Adopt `@euanmsm/dead-code` in Curricular and Sales harness**
  - Install it and write each repo's `dead-code.config.json` with
    `npx --no-install dead-code init`
  - Curricular: move the false-positive list its `dead-code` skill keeps by hand
    (the vendored primitives, the deprecated tree, the deliberate keepers) into
    `dead-code.config.json` `known`, each with its reason
