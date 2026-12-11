# Progress: Siege of Harrowmere

> Read this first. Updated at the end of every build step. Spec: `docs/SPEC.md`.

## Current state
The modular Vite/Three.js port plays like `legacy/siege-3d.html`, plus Step 3: on the planning map defenders move towers between slots and post spearmen; attackers choose the assault segment. With no choice made, battles are unchanged (fixture still matches).
`npm test` passes 48/48: 3 battle regression, 27 campaign, 18 layout tests. `npm run build` succeeds.
Not built yet: economy growth, save/resume, balance tooling, in-game help, sound, deploy.
The spec's build order is a draft that the owner has not yet confirmed (Q1).

**Last updated:** 2026-12-12 by Claude (Opus 5.5) · commit `0478e46` (Step 3 is committed on top)

## Next step
Step 4: Economy growth (hire crews, site upgrades, market exchange; AI hires and upgrades). Done when: `npm test` passes with new campaign tests; fixture regenerated on purpose with AI-vs-AI win rates before and after logged; in the browser a crew hired on day 1 shows 6 crews and works that night.
Blocked by: Q2 (step 4 changes AI-vs-AI results, so the fixture stops matching the legacy game).

## Steps
| # | Step | Status | Evidence / notes |
|---|---|---|---|
| 1 | Baseline: modular port | done | `npm test` → 3 pass, 0 fail (24.8 s); `npm run build` → built in 31.9 s. 2026-12-10 |
| 2 | Campaign logic tests | done | `npm test` → 30 pass, 0 fail (24.8 s); 27 tests in `test/campaign.test.js`. 2026-12-12 |
| 3 | Placement and approach | done | `npm test` → 48 pass, 0 fail, fixture unchanged; browser (Edge, mouse + touch) tower stands in chosen slot in 3D. 2026-12-12 |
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
| 2026-12-12 | Layout is stored as `S.layout = {towers, spears, target}`; `null` means the old default (gate post, random target shown as "Captains' choice") | Keeps worlds and random draws identical when nothing is chosen, so the fixture still matches | Claude |
| 2026-12-12 | Undoing a tower removes the last one built, wherever it was moved; a new tower takes the lowest free slot | Matches the existing "undo today's last build" rule; simplest to explain | Claude |
| 2026-12-12 | Browser checks use `playwright-core` with the installed Edge, run from outside the repo; no browser tests are added to the project | Keeps project dependencies unchanged; Chrome DevTools connector was unavailable | Claude |

## Open questions
- [ ] Q1: Is the build order right? (owner: project owner)
- [ ] Q2: Must battles still match the legacy game exactly after the economy (step 4) and balance (step 6) changes? (owner: project owner)
- [ ] Q3: Balance target win rate, and does difficulty shift it? (owner: project owner)
- [ ] Q4: Deploy host? (owner: project owner)
- [ ] Q5: Synthesised or sampled sound? (owner: project owner)
- [ ] Q6: Upgrade walls per side (west, north, south) instead of all at once? (owner: project owner)

## Session log (newest first; never edit old entries)

### 2026-12-12 · Claude (Opus 5.5) · Step 3 · done
- **Changed:** `src/game/world.js` (`WALL_CHOICES`, `emptyLayout`, `towerSlots`; `buildWorld` reads layout, always makes the target roll; towers carry `slot`); `src/game/campaign.js` (`newSide` layout; `buyItem`/`undoItem` keep tower slots; new `moveTower`, `setSpearPost`, `setTarget`); `src/ui/plan.js` (tap tower then empty slot on the field map; spear post / assault buttons under the map); `src/render2d/map2d.js` (optional overlay: slot rings, selected tower, target marker); `index.html`, `src/styles.css`, `README.md` (How to play); new `test/layout.test.js` (18 tests).
- **Evidence:** `npm test` → `tests 48, pass 48, fail 0` (25.4 s), `simulated sieges match the original game exactly` passes, fixture untouched. `npm run build` → `✓ built in 4.35s`. Browser: Vite dev server + `playwright-core` 1.66 driving Edge headless. Mouse (1366×900): built a tower, clicked slot 0 then slot 5, set spears to `w0`; after 6 days the 3D siege has one tower, `slot 5` at field (975,630), 3D group at (375, 230). Touch (390×844, hasTouch): same with slot 0 → 4, tower at (975,170), 3D (375,−230); spear button `w4` pressed. Attacker on touch: "Captains' choice" pressed at start, tapping "South end" set `w4` and drew the target marker. No console or page errors.
- **Decisions:** see table (layout shape and defaults; tower undo order; browser check method).
- **Next:** Step 4 needs Q2 answered first (it regenerates the fixture).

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
