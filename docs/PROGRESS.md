# Progress: Siege of Harrowmere

> Read this first. Updated at the end of every build step. Spec: `docs/SPEC.md`.

## Current state
The modular Vite/Three.js port is complete and plays exactly like `legacy/siege-3d.html`: `npm test` passes (3/3) and `npm run build` succeeds.
Not built yet: campaign unit tests, save/resume, balance tooling, in-game help, sound, deploy.
The spec's build order is a draft that the owner has not yet confirmed (Q1).

**Last updated:** 2026-12-10 by Claude (Opus 5.5) · commit `8f0bb0e` (code baseline; this log is committed on top)

## Next step
Step 2: Campaign logic tests. Done when: `npm test` passes, with `test/campaign.test.js` covering `costOf`, `canAfford`, `buyItem`, `undoItem`, `assignCrew`, `gather`, `endDay`.
Blocked by: none (Q1 may reorder steps).

## Steps
| # | Step | Status | Evidence / notes |
|---|---|---|---|
| 1 | Baseline: modular port | done | `npm test` → 3 pass, 0 fail (24.8 s); `npm run build` → built in 31.9 s. 2026-12-10 |
| 2 | Campaign logic tests | not started | |
| 3 | Save and resume | not started | |
| 4 | Balance pass | not started | Needs Q2, Q3. Baseline: attacker wins 42/60 seeds (fixture) |
| 5 | In-game help | not started | |
| 6 | Sound | not started | Needs Q5 |
| 7 | Release build and deploy | not started | Needs Q4 |

Status values: `not started` · `in progress` · `partial` · `done` · `blocked`

## Decisions
| Date | Decision | Why | Who |
|---|---|---|---|
| 2026-12-10 | Put the project under git, branch `main`, with a baseline commit of the existing code | The progress log records a commit at every step | Owner |
| 2026-12-10 | Spec drafted from the code, not from an interview | Owner chose "draft from the code" | Owner |
| 2026-12-10 | Remote `origin` = https://github.com/SamBadham1/siege-game.git, branch `main` | Owner chose GitHub over GitLab | Owner |

## Open questions
- [ ] Q1: Is the build order right? (owner: project owner)
- [ ] Q2: Must battles still match the legacy game exactly after balance changes? (owner: project owner)
- [ ] Q3: Balance target win rate, and does difficulty shift it? (owner: project owner)
- [ ] Q4: Deploy host? (owner: project owner)
- [ ] Q5: Synthesised or sampled sound? (owner: project owner)

## Session log (newest first; never edit old entries)

### 2026-12-10 · Claude (Opus 5.5) · Setup · done
- **Changed:** added remote `origin` (GitHub), pushed `main`; `docs/PROGRESS.md` decisions table.
- **Evidence:** `git push -u origin main` → `* [new branch] main -> main`, tracking `origin/main`.
- **Decisions:** GitHub remote (see table).
- **Next:** owner reviews the build order (Q1), then Step 2: write `test/campaign.test.js`.

### 2026-12-10 · Claude (Opus 5.5) · Step 1 · done (bootstrap)
- **Changed:** `git init` and baseline commit `8f0bb0e`; added `docs/SPEC.md`, `docs/PROGRESS.md`, `AGENTS.md`, `CLAUDE.md`.
- **Evidence:** `npm test` → `tests 3, pass 3, fail 0` (24.8 s); `npm run build` → `✓ built in 31.85s`, `dist/assets/index-*.js` 622.70 kB (164.13 kB gzip). Fixture seeds 1–60: att 42, def 18.
- **Decisions:** see table (git; spec drafted from code).
- **Next:** owner reviews the build order in `docs/SPEC.md` (Q1), then Step 2: write `test/campaign.test.js`.
