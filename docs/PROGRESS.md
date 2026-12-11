# Progress: Siege of Harrowmere

> Read this first. Updated at the end of every build step. Spec: `docs/SPEC.md`.

## Current state
The modular Vite/Three.js port is complete and plays exactly like `legacy/siege-3d.html`. `npm test` passes 30/30: 3 battle regression tests plus 27 campaign unit tests (`test/campaign.test.js`). `npm run build` succeeds.
Not built yet: placement, economy growth, save/resume, balance tooling, in-game help, sound, deploy.
The spec's build order is a draft that the owner has not yet confirmed (Q1).

**Last updated:** 2026-12-12 by Claude (Opus 5.5) · commit `8db3550` (Step 2 is committed on top)

## Next step
Step 3: Placement and approach. Done when: `npm test` passes with the fixture unchanged; unit tests show `buildWorld` uses the chosen tower slots and assault segment and builds today's world when nothing is chosen; in the browser a placed tower stands in its slot in the 3D siege (mouse and touch).
Blocked by: none (Q1 may reorder steps; Q6 is out of scope for this step).

## Steps
| # | Step | Status | Evidence / notes |
|---|---|---|---|
| 1 | Baseline: modular port | done | `npm test` → 3 pass, 0 fail (24.8 s); `npm run build` → built in 31.9 s. 2026-12-10 |
| 2 | Campaign logic tests | done | `npm test` → 30 pass, 0 fail (24.8 s); 27 tests in `test/campaign.test.js`. 2026-12-12 |
| 3 | Placement and approach | not started | Fixture must stay unchanged |
| 4 | Economy growth | not started | Needs Q2 (regenerates the fixture) |
| 5 | Save and resume | not started | |
| 6 | Balance pass | not started | Needs Q2, Q3. Baseline: attacker wins 42/60 seeds (fixture) |
| 7 | In-game help | not started | |
| 8 | Sound | not started | Needs Q5 |
| 9 | Release build and deploy | not started | Needs Q4 |

Status values: `not started` · `in progress` · `partial` · `done` · `blocked`

## Decisions
| Date | Decision | Why | Who |
|---|---|---|---|
| 2026-12-10 | Put the project under git, branch `main`, with a baseline commit of the existing code | The progress log records a commit at every step | Owner |
| 2026-12-10 | Spec drafted from the code, not from an interview | Owner chose "draft from the code" | Owner |
| 2026-12-10 | Remote `origin` = https://github.com/SamBadham1/siege-game.git, branch `main` | Owner chose GitHub over GitLab | Owner |
| 2026-12-12 | Add spec steps 3 (placement and approach) and 4 (economy growth) after the campaign tests; old steps 3–7 become 5–9 | Planning is a shopping list with no spatial or investment choices. Campaign tests come first to protect `campaign.js`; balance comes after, since step 4 changes balance | Owner |
| 2026-12-12 | Per-side wall upgrades left out of step 3 (Q6) | Changes wall costs and balance, unlike the rest of step 3 | Claude, pending owner |

## Open questions
- [ ] Q1: Is the build order right? (owner: project owner)
- [ ] Q2: Must battles still match the legacy game exactly after the economy (step 4) and balance (step 6) changes? (owner: project owner)
- [ ] Q3: Balance target win rate, and does difficulty shift it? (owner: project owner)
- [ ] Q4: Deploy host? (owner: project owner)
- [ ] Q5: Synthesised or sampled sound? (owner: project owner)
- [ ] Q6: Upgrade walls per side (west, north, south) instead of all at once? (owner: project owner)

## Session log (newest first; never edit old entries)

### 2026-12-12 · Claude (Opus 5.5) · Step 2 · done
- **Changed:** `test/campaign.test.js` (new, 27 tests: `costOf`, `canAfford`, `buyItem`, `undoItem`, `assignCrew`, `gather`, `endDay`, `startCampaign`); `docs/PROGRESS.md`. No game code changed.
- **Evidence:** start of session `npm test` → 3 pass (24.2 s), matching the log. After: `npm test` → `tests 30, pass 30, fail 0` (24.8 s); `node --test test/campaign.test.js` alone runs in about 0.2 s.
- **Decisions:** none. Tests seed the RNG with `mulberry32(1)` so the AI opponent's plan is fixed. On the siege day a scout rumour can be logged after the "Dawn." line, so the test looks at the two newest log entries.
- **Next:** Step 3: placement and approach.

### 2026-12-12 · Claude (Opus 5.5) · Spec change · done
- **Changed:** `docs/SPEC.md` (new steps 3 and 4, later steps renumbered 5–9, Q2 wording, new Q6); `docs/PROGRESS.md`.
- **Evidence:** docs only, no code changed; repo clean at `5819281` before the change.
- **Decisions:** see table (new steps 3–4; per-side walls deferred to Q6).
- **Next:** Step 2: write `test/campaign.test.js`.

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
