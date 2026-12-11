# Spec: Siege of Harrowmere

> What to build. Progress against this lives in `docs/PROGRESS.md`.
> Status: **draft**, proposed from the code on 2026-12-10 and not yet confirmed by the owner (see Q1).

## Goal

A medieval siege strategy game for the browser, on desktop and phone: six days of planning (gather resources, build works or engines, recruit), then a real-time 3D siege. Play as the defender or the attacker against an AI opponent, on three difficulty levels. Shipped as static files that can be hosted anywhere.

## Requirements

- **R1. Runs anywhere static.** `npm run build` makes a `dist/` that works from any folder (relative paths), with no server code.
- **R2. Desktop and touch.** Every action works with mouse and keyboard and with touch only (see README controls table).
- **R3. Deterministic simulation.** The battle runs at a fixed 30 steps a second, separate from rendering. The same seed and the same choices give the same result. `src/game/` has no DOM or Three.js imports, so it runs in Node.
- **R4. Playable performance.** The game keeps a playable frame rate on a mid-range phone by stepping quality down (pixel ratio, then shadows). It pauses when the tab is hidden and handles WebGL context loss.
- **R5. Balance changes are deliberate.** Any change to the rules or the AI is made on purpose, recorded as a decision, and paired with a regenerated test fixture.
- **R6. No tracking, no accounts.** The game stores nothing off the device.

## Build order

Each step has a check. A step is done only when its check has been run and passes.

1. **Baseline: modular port.** The Vite/Three.js modules play exactly like `legacy/siege-3d.html`.
   *Check:* `npm test` passes (69 seeded AI-vs-AI games match the results recorded from the legacy game; since Step 4 the fixture is `test/fixtures/sim-results.json` and holds current-rules results), and `npm run build` succeeds.

2. **Campaign logic tests.** Fast unit tests for `src/game/campaign.js`: `costOf` tiers, `canAfford`, `buyItem` (max, cost, stores), `undoItem` (full refund, only today's builds), `assignCrew` (5-crew cap, floor at 0), `gather` with side bonuses, `endDay` reaching the final day.
   *Check:* `npm test` passes, with the new `test/campaign.test.js` covering each function above.

3. **Placement and approach.** On the planning map, players choose where their works go instead of the game choosing a fixed order. Choices are free and can change until the siege starts; only building costs resources.
   - Defender: put each tower in any free slot of `TOWER_SLOTS`, and post the spearmen at the gate (as now) or behind one chosen west-wall segment.
   - Attacker: choose the wall segment to assault (`w0`, `w1`, `w3` or `w4`). This replaces the random pick of `w.focus` in `buildWorld`.
   - Choices live in each side's campaign state (for example `S.layout`); `buildWorld` reads them. With no choice made, the world is built exactly as today and makes the same random draws, so AI-vs-AI results do not change. The AI opponent keeps the default layout in this step.
   - Works with mouse and with touch (R2); the logic stays in `src/game/` (R3).
   *Check:* `npm test` passes with the fixture unchanged; new unit tests show `buildWorld` puts towers in the chosen slots, sets the chosen assault segment, and builds the same world as today when nothing is chosen; in the browser, a tower placed in a chosen slot stands there in the 3D siege, tested with mouse and with touch.

4. **Economy growth.** The six days get an investment curve. Starting values below are tuned later in the balance pass.
   - **Hire crews:** a new Economy catalog item raises the crew cap from 5, up to 8, at a rising cost (start: `{gold:25,men:2}`, `{gold:40,men:3}`, `{gold:60,men:4}`). A crew hired today works tonight.
   - **Site upgrades:** one upgrade per site (sawmill, deep quarry, mine shaft, trading post, muster hall) gives +50% yield on that site, on top of side bonuses.
   - **Market exchange:** trade in lots of two crew-days of one resource for one crew-day of another, using base yields (for example 20 wood for 5 iron, or 10 iron for 16 stone). Men cannot be traded. Open every day, including the siege day; today's trades can be undone.
   - **AI:** both AI plans hire crews and build upgrades in `AI_PLANS`, and `aiAssign` uses the side's crew count instead of `CREWS`. The AI does not use the exchange in this step.
   *Check:* `npm test` passes, with campaign tests for hiring (cap, rising cost, undo), upgraded yields and exchange rates; the fixture is regenerated on purpose and the decision logged (Q2), with AI-vs-AI win rates before and after in the log; in the browser, hiring a crew on day 1 shows 6 crews and that night's yield includes it.

5. **Save and resume.** The campaign is saved to `localStorage` at the start of each planning day, and the start screen offers **Continue**. A save that doesn't load is discarded with a toast and never stops the game starting.
   *Check:* a unit test round-trips a campaign through save and load and gets the same state; in the browser, reloading on day 3 and pressing Continue resumes day 3 with the same stores.

6. **Balance pass.** In AI-vs-AI play the attacker currently wins 42 of 60 seeds (70%). Add `npm run balance` (headless, many seeds, win rate by side, difficulty and plan), then tune `src/core/config.js` towards the target (Q3).
   *Check:* `npm run balance` over 200 seeds gives a win rate inside the target; fixture regenerated, decision logged (Q2).

7. **In-game help.** A short "how to play" panel reachable from the start, planning and siege screens. It opens on its own the first time only, and that choice is remembered.
   *Check:* the panel opens from all three screens with mouse and with touch; after the first visit it no longer opens on its own.

8. **Sound.** Effects for battle events (impacts, wall breaches, the gate falling, victory or defeat) plus a mute toggle that is remembered. No audio plays before the first user gesture.
   *Check:* the sounds play in the browser; mute survives a reload; there are no autoplay warnings in the console.

### Map-based planning (steps 9–13)

The six planning days move onto the field map: instead of buying works from a list, players build them at places on the map. The castle keeps its fixed outline (the west wall with the gate, north and south walls, the sea cliff), so the simulation keeps its wall model. Decided by the owner on 2026-12-12: build on today's castle, on the 2D map made bigger, for both sides, before deploying. Rules for every step below:
- Works with mouse and with touch (R2); on a phone every map target can be hit with a finger (at least 40 px, by zooming the map or by larger hit areas).
- Game logic stays in `src/game/` (R3), with unit tests for each new rule.
- A save from before a change still loads (converted, or discarded with the notice if it cannot be).
- A step that changes the rules regenerates the fixture on purpose and logs the AI-vs-AI win rates before and after (R5). Balance may drift between steps 10 and 12; step 13 brings it back.
- The help panel and README are updated with each step.

9. **Map planning screen.** The field map becomes the main part of the planning screen, with gathering, the market and recruiting in side panels (or drawers on a phone). Tapping a place on the map shows what can be built or set there, with its cost, and builds it; the existing choices (tower slots, spear post, assault target) move into this. Rules do not change in this step.
   *Check:* `npm test` passes with the fixture unchanged; in the browser, with mouse and with touch, every work in today's list can be built and undone from the map, and a campaign saved before this step continues.

10. **Wall sections, moat sides and oil placement (defender).** "Upgrade walls" (all walls at once) becomes per section: each of the 12 wall sections can be raised to tier 1 and tier 2 on its own, and the gate is reinforced on the gate section (Q6). The moat is dug per side (west, north, south). Each oil cauldron is placed over the gate or a west-wall section and pours there. Starting costs are set so that doing every section costs about what the old whole-wall upgrade did; they are tuned in step 13.
   *Check:* `npm test` passes, with tests for per-section hit points, per-side moat slowing, oil pouring at its section, and loading an older save; fixture regenerated and logged; in the browser, a section strengthened on the map is stronger in the siege (its health bar), with mouse and with touch.

11. **Field works and garrison posts (defender).** New works built outside the walls, in a zone between the moat and the attackers' camp: **stakes** (engines cannot pass; troops cross slowly and are hurt), **ditch** (slows everyone like the moat; engines cannot cross), and **palisade** (a short timber wall that blocks the way until it is broken). Attackers steer around works or break through them, and never stay stuck. Each garrison group (archers, spearmen, men-at-arms) can be given a post on the map, extending the spear post from step 3.
   *Check:* `npm test` passes, with tests for each work's effect and for steering around it; in AI-vs-AI runs with works placed, no unit stays stuck for more than 10 seconds; fixture regenerated and logged; in the browser, works placed on the map stand in the 3D siege and attackers go around or through them, with mouse and with touch.

12. **Attacker map planning.** The besieger places their works in their own zone west of the field: where each siege engine sets up, mantlets placed as cover (troops behind a mantlet take less arrow damage, replacing today's army-wide 10% per mantlet), and the assault target (from step 3). Engines start from their chosen spots.
   *Check:* `npm test` passes, with tests for engine start positions and for mantlet cover by area; fixture regenerated and logged; in the browser, engines start where they were placed and mantlets stand where they were put, with mouse and with touch.

13. **AI placement and rebalance.** Both AI plans choose placements: sections to strengthen, moat sides, oil, field works and posts for the defender; engine spots and mantlets for the attacker. Then rebalance to the Q3 target.
   *Check:* `npm run balance` over 200 seeds gives 45–55% attacker wins at Normal with no plan matchup at 0% or 100%; fixture regenerated and logged; `npm test` passes.

14. **Release build and deploy.** Split three.js into its own chunk (today one 623 kB JS file, 164 kB gzipped), then publish `dist/` to the chosen host (Q4).
   *Check:* `npm run build` output shows a separate three.js vendor chunk; the public URL loads and a full game plays on desktop and on a phone.

## Open questions

- [ ] Q1: Is this build order right? Add, drop or reorder steps. (owner: project owner)
- [x] Q2: Must battles still match the legacy game exactly? **Answered 2026-12-12 by the owner: no.** The fixture records the current rules' results and is regenerated on purpose with `npm run fixture` (Steps 4 and 6).
- [x] Q3: What is the balance target? **Answered 2026-12-12 by the owner: 45–55% attacker wins in AI-vs-AI at Normal.** Whether difficulty should shift it is split out as Q7.
- [ ] Q7: How far should Easy and Hard move the odds? `npm run balance` currently shows a Hard AI attacker winning 99% and an Easy AI defender holding 9%. (owner: project owner)
- [ ] Q4: Which host: GitHub Pages, itch.io, Netlify, other? (owner: project owner)
- [x] Q5: Sound source: synthesised in Web Audio (no asset files) or recorded samples (need licences)? **Answered 2026-12-12 by the owner: synthesised.** Built in Step 8 (`src/audio/sfx.js`).
- [x] Q6: Should walls be upgraded per side (west, north, south) instead of all at once? **Answered 2026-12-12 by the owner: per section, as part of map-based planning** (step 10).
- [ ] Q8: Are the field works right: stakes, ditch and palisade for the defender; engine spots and mantlets for the attacker? Add or drop any before steps 11–12. (owner: project owner)
