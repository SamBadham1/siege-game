# Agent notes: Siege of Harrowmere

Browser siege strategy game: Three.js and Vite. See `README.md` for commands and the project layout.

- `npm test` runs the unit tests and the battle regression tests (about 25 s). `npm run build` makes the production build.
- `src/game/` must stay free of DOM and Three.js imports, so it runs in Node.
- Changing rules or AI changes the simulation results: regenerate `test/fixtures/sim-results.json` with `npm run fixture` only on purpose, and log the decision with the before and after win rates it prints.

## How we work: spec + progress log

- `docs/SPEC.md` says what to build. `docs/PROGRESS.md` says where we're up to. The chat is not the record.
- At the start of every session, read `docs/PROGRESS.md` in full, then only the spec sections the next step needs. Check that `git log` and the test results match what the log says.
- Work on one build-order step at a time. Plan before coding.
- A step is done only when its check from the spec has been run and passes. Put the command and its result in the log.
- At the end of every step, or when stopping partway, update `docs/PROGRESS.md`: step status, current state, next step, decisions, and a new session entry at the top. Commit it together with the code.
- Never edit old session entries; add a correction instead. Never put secrets or customer data in the log.
- Full procedure: the `progress-log` skill.
