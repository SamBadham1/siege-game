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
   *Check:* `npm test` passes (69 seeded AI-vs-AI games match `test/fixtures/original-results.json`), and `npm run build` succeeds.

2. **Campaign logic tests.** Fast unit tests for `src/game/campaign.js`: `costOf` tiers, `canAfford`, `buyItem` (max, cost, stores), `undoItem` (full refund, only today's builds), `assignCrew` (5-crew cap, floor at 0), `gather` with side bonuses, `endDay` reaching the final day.
   *Check:* `npm test` passes, with the new `test/campaign.test.js` covering each function above.

3. **Save and resume.** The campaign is saved to `localStorage` at the start of each planning day, and the start screen offers **Continue**. A save that doesn't load is discarded with a toast and never stops the game starting.
   *Check:* a unit test round-trips a campaign through save and load and gets the same state; in the browser, reloading on day 3 and pressing Continue resumes day 3 with the same stores.

4. **Balance pass.** In AI-vs-AI play the attacker currently wins 42 of 60 seeds (70%). Add `npm run balance` (headless, many seeds, win rate by side, difficulty and plan), then tune `src/core/config.js` towards the target (Q3).
   *Check:* `npm run balance` over 200 seeds gives a win rate inside the target; fixture regenerated, decision logged (Q2).

5. **In-game help.** A short "how to play" panel reachable from the start, planning and siege screens. It opens on its own the first time only, and that choice is remembered.
   *Check:* the panel opens from all three screens with mouse and with touch; after the first visit it no longer opens on its own.

6. **Sound.** Effects for battle events (impacts, wall breaches, the gate falling, victory or defeat) plus a mute toggle that is remembered. No audio plays before the first user gesture.
   *Check:* the sounds play in the browser; mute survives a reload; there are no autoplay warnings in the console.

7. **Release build and deploy.** Split three.js into its own chunk (today one 623 kB JS file, 164 kB gzipped), then publish `dist/` to the chosen host (Q4).
   *Check:* `npm run build` output shows a separate three.js vendor chunk; the public URL loads and a full game plays on desktop and on a phone.

## Open questions

- [ ] Q1: Is this build order right? Add, drop or reorder steps. (owner: project owner)
- [ ] Q2: Must battles still match the legacy game exactly? Step 4 deliberately breaks `simulated sieges match the original game exactly`; once the balance changes, the fixture becomes "current balance" and not "original". (owner: project owner)
- [ ] Q3: What is the balance target: for example 45–55% attacker wins in AI-vs-AI at Normal? Should difficulty shift it for the player? (owner: project owner)
- [ ] Q4: Which host: GitHub Pages, itch.io, Netlify, other? (owner: project owner)
- [ ] Q5: Sound source: synthesised in Web Audio (no asset files) or recorded samples (need licences)? (owner: project owner)
