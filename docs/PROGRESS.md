# Progress: Siege of Harrowmere

> Read this first. Updated at the end of every build step. Spec: `docs/SPEC.md`.

## Current state
The modular Vite/Three.js port, plus Step 3 placement (tower slots, spear post, assault target) and Step 4 economy (hire up to 3 crews, five +50% site upgrades, market exchange; the AI hires and upgrades).
The battle fixture is now `test/fixtures/sim-results.json` (current rules, regenerated in Step 4 with `npm run fixture`; Q2 answered). AI-vs-AI: attacker wins 30/60 seeds (was 42/60).
Step 5: the campaign is saved to `localStorage` at the start of each planning day; the start screen offers Continue; broken saves are discarded with a notice.
Step 6: `npm run balance` reports AI-vs-AI win rates; tuned to 50.0% attacker wins at Normal over 200 seeds (target 45–55%); no plan matchup at 0% or 100%.
Step 7: a "How to play" panel (`<dialog>`) opens from the start (How to play), planning and siege (Help) screens, at the section for that screen; it opens by itself on the first visit only (`harrowmere.helpSeen`); in a siege it pauses the battle.
Step 8: synthesised Web Audio sound for battle events (stone impacts, rams, breaches, towers falling, the gate, oil) and victory/defeat, panned to where they happen; no audio before the first gesture; Mute button and M key, remembered (`harrowmere.muted`).
`npm test` passes 95/95: 3 battle regression, 27 campaign, 18 layout, 17 economy, 27 save, 3 sound. `npm run build` succeeds.
Not built yet: map-based planning (spec steps 9–13, added 2026-12-12), then release build and deploy (now step 14).
The spec's build order is a draft that the owner has not yet confirmed (Q1).

**Last updated:** 2026-12-12 by Claude (Opus 5.5) · commit `5b7ee68` (the spec change is committed on top)

## Next step
Step 9: Map planning screen (no rule changes). Done when: `npm test` passes with the fixture unchanged; in the browser, with mouse and with touch, every work in today's list can be built and undone from the map, and a campaign saved before this step continues.
Blocked by: the owner reviewing the new steps 9–13 in `docs/SPEC.md`. Q8 (which field works) must be answered before step 11; Q4 (host) before step 14.

## Steps
| # | Step | Status | Evidence / notes |
|---|---|---|---|
| 1 | Baseline: modular port | done | `npm test` → 3 pass, 0 fail (24.8 s); `npm run build` → built in 31.9 s. 2026-12-10 |
| 2 | Campaign logic tests | done | `npm test` → 30 pass, 0 fail (24.8 s); 27 tests in `test/campaign.test.js`. 2026-12-12 |
| 3 | Placement and approach | done | `npm test` → 48 pass, 0 fail, fixture unchanged; browser (Edge, mouse + touch) tower stands in chosen slot in 3D. 2026-12-12 |
| 4 | Economy growth | done | `npm test` → 65 pass, 0 fail; fixture regenerated (att 42/60 → 30/60 seeds); browser (Edge, mouse + touch) hire on day 1 → 6 crews, +20 wood that night. 2026-12-12 |
| 5 | Save and resume | done | `npm test` → 92 pass, 0 fail (27 save tests); browser (Edge, mouse + touch) reload on day 3 → Continue → same day, stores, crews and forces. 2026-12-12 |
| 6 | Balance pass | done | `npm run balance` → attacker wins 100/200 = 50.0% (95% range 43–57%), `OK`, exit 0; matchups 24–85%; fixture regenerated; `npm test` → 92 pass. 2026-12-12 |
| 7 | In-game help | done | Browser (Edge, mouse 1366×900 + touch 390×844): opens by itself on first visit, not after reload; opens from start, planning and siege screens; siege pauses while open; no console errors. `npm test` → 92 pass. 2026-12-12 |
| 8 | Sound | done | Browser (Edge with the real autoplay rule, mouse 1366×900 + touch 844×390): no AudioContext before the first gesture, then `running`; all 9 sounds render non-silent offline; a 3× siege played impact, bigImpact, ram, oil, collapse, gate and victory; mute → 0 sounds, survives reload, unmute → sounds again; no autoplay warnings. `npm test` → 95 pass, fixture unchanged. 2026-12-12 |
| 9 | Map planning screen | not started | |
| 10 | Wall sections, moat sides and oil placement | not started | |
| 11 | Field works and garrison posts | not started | Needs Q8 |
| 12 | Attacker map planning | not started | Needs Q8 |
| 13 | AI placement and rebalance | not started | |
| 14 | Release build and deploy | not started | Needs Q4 (was step 9) |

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
| 2026-12-12 | Q2: battles no longer need to match the legacy game; the fixture holds current-rules results, renamed `original-results.json` → `sim-results.json`, regenerated with `npm run fixture` | Owner: "yes, regenerate the fixture" | Owner |
| 2026-12-12 | Economy starting values: hire `{gold:25,men:2}`/`{40,3}`/`{60,4}`; upgrades sawmill `{stone:15,iron:10}`, deep quarry `{wood:25,iron:10}`, mine shaft `{wood:30,stone:15}`, trading post `{wood:20,stone:20}`, muster hall `{wood:20,gold:20}` | Spec gave hire costs only; upgrade costs chosen at roughly 2–4 crew-days; tuned in Step 6 | Claude |
| 2026-12-12 | Hiring and upgrades are refused on the siege day; the market stays open | No gathering is left after day 6, so they would be wasted | Claude |
| 2026-12-12 | Undoing a hired crew that is at work takes a crew off the busiest site | Keeps crews at work within the cap without asking | Claude |
| 2026-12-12 | Scouts, rumours and the "Yours" line ignore Economy items | They report soldiers and works; a rumour of "great timbers" for a sawmill would mislead | Claude |
| 2026-12-12 | AI plans: first military wish, then `crew` + the plan's upgrade, second `crew` three wishes later; the AI does not trade | Spec step 4; keeps the AI from falling behind a player who invests | Claude |
| 2026-12-12 | Save only at the start of each planning day (day 1 and after End day); a reload loses that day's later changes | The spec's rule; also means reloading cannot undo a bad day's purchases mid-day | Claude |
| 2026-12-12 | Finishing a siege clears the save, but only if it belongs to the campaign just fought (`G.id`); demo sieges never touch it | Continue should not replay a finished game, and another tab's newer campaign must survive | Claude |
| 2026-12-12 | Saves are checked field by field and copied; any bad field discards the whole save; unknown fields are dropped; a missing `trades` or `layout` gets an empty one | A partial or tampered save must never crash the game or load odd state | Claude |
| 2026-12-12 | Messages outside the siege go to a new page-level `#notice`; the siege keeps `#toast` | `#toast` sits inside the siege screen, so the broken-save notice was invisible on the start screen | Claude |
| 2026-12-12 | Q3: balance target is 45–55% attacker wins, AI vs AI at Normal; the difficulty spread is a separate open question (Q7) | Owner: "45–55% at Normal" | Owner |
| 2026-12-12 | Balance aims also at no hopeless plan matchup (roughly 20–80% attacker wins per cell), not only the overall rate | At the start the overall 52.5% came from two broken extremes averaging out (assault 0%, walls losing 100% to bombard and swarm) | Claude |
| 2026-12-12 | Tune the AI's build orders first, player-facing numbers last | Plans only change how the AI plays; costs and stats change the game for the player too | Claude |
| 2026-12-12 | `AI_PLANS.def.walls`: second tower earlier and the second wall tier later; `AI_PLANS.att.assault`: ram, crew, muster hall, then infantry, mantlets and archers, with the siege tower and catapult last | Walls lost 100% to bombard and swarm (too few towers); assault lost 100% (engines first, too few troops, storm started early) | Claude |
| 2026-12-12 | Defender starting iron 25 → 28 | Plan fixes left the attacker at 59.0%. +1 starting archer gave 42.5% and +5 attacker gold gave 79.5% (both rejected); defender iron 26–30 all gave 47.5–50%, so the middle of that plateau was chosen | Claude |
| 2026-12-12 | `simulate` takes `opts.diff = {ai, level}` to play one side as a player game's AI opponent (gathering multiplier, Hard head start via new `aiHeadStart`) | Lets the balance report show difficulty; no option = unchanged results | Claude |
| 2026-12-12 | Browser checks use `playwright-core` with the installed Edge, run from outside the repo; no browser tests are added to the project | Keeps project dependencies unchanged; Chrome DevTools connector was unavailable | Claude |
| 2026-12-12 | Help is one native `<dialog>` with three sections (goal, the six days, the siege and controls), opened at the section for the current screen | One text to keep up to date; `<dialog>` gives focus handling, Escape and an inert page for free | Claude |
| 2026-12-12 | "Seen" is remembered (`harrowmere.helpSeen` in localStorage) when the panel is closed, by any means, not when it opens | A reload before reading it shows it again; if the browser blocks storage, it opens on every visit rather than never | Claude |
| 2026-12-12 | Opening help in a siege pauses the battle and closing it resumes, unless the player had already paused; siege keyboard shortcuts are ignored while it is open | Reading the controls should not cost the battle | Claude |
| 2026-12-12 | The localStorage fallback moved from `save-ui.js` to a shared `src/ui/storage.js` (`storage`, `getPref`, `setPref`) | Help uses it now and the mute setting (Step 8) will too | Claude |
| 2026-12-12 | Q5: sound is synthesised in Web Audio; no audio files | Owner: "synthesised sound" | Owner |
| 2026-12-12 | The simulation reports sounds through `hooks.sound(name, x, y)` like `toast` and `finish`: never when headless and without drawing random numbers | Keeps `src/game/` free of the browser and battle results unchanged (fixture test passes untouched) | Claude |
| 2026-12-12 | Sounds: stone impact (catapult and trebuchet), ram blow, wall breach, tower collapse, gate breaking, boiling oil, victory and defeat horn calls. No sounds for arrows or melee | The spec's events plus the other big moments; arrows and melee would be constant noise | Claude |
| 2026-12-12 | The AudioContext is created at the first `pointerup` or `keydown` (capture phase), never at load; later gestures resume it if the browser suspended it | Browsers' autoplay rule; `pointerup` counts as a gesture for touch, `pointerdown` does not | Claude |
| 2026-12-12 | At most 14 sounds at once, and a minimum gap between repeats of one sound (impact 0.07 s, trebuchet 0.12 s, ram 0.09 s, oil 0.5 s); master volume 0.55 through a compressor | Keeps 3× speed from turning into noise or clipping | Claude |
| 2026-12-12 | Stereo pan follows the event's position on screen (up to 60% to one side); events off screen or behind the camera play at 45% volume | Cheap sense of place without 3D audio | Claude |
| 2026-12-12 | Redesign planning so works are built at places on the map: keep today's castle outline (no free-form walls), on the 2D map made bigger (not the 3D field), for both sides, before deploying. New spec steps 9–13; deploy becomes step 14 | Owner's four choices. Free-form walls would mean rewriting most of the simulation, both renderers and the AI (the fixed outline is referenced about 200 times) | Owner |
| 2026-12-12 | Q6: walls are strengthened per section (12 sections plus the gate), in step 10 | Part of the owner's choice "build on today's castle", which included tapping single wall sections | Owner |
| 2026-12-12 | Step 9 moves the current rules onto the map UI with no rule changes; rule changes follow one area per step (10 defender walls, 11 field works, 12 attacker), and AI placement and balance come last (13) | Keeps each step checkable on its own; a UI step with the fixture unchanged first means later failures point at rules, not the screen | Claude, pending owner review |
| 2026-12-12 | Mute is a **Mute** button in the siege top bar (pressed = muted) and the M key; stored as `harrowmere.muted` = `"1"`/`"0"`; no sound control outside the siege | Sound only plays in the siege; the button fits the phone top bar in both orientations | Claude |

## Open questions
- [ ] Q8: Are the field works right: stakes, ditch and palisade for the defender; engine spots and mantlets for the attacker? (owner: project owner; needed before step 11)
- [ ] Q7: How far should Easy and Hard move the odds? Now (`npm run balance`, 100 seeds): AI attacking wins 35% Easy / 53% Normal / 99% Hard; AI defending holds 9% / 47% / 68%. (owner: project owner)
- [ ] Q1: Is the build order right? (owner: project owner)
- [ ] Q4: Deploy host? (owner: project owner)

## Session log (newest first; never edit old entries)

### 2026-12-12 · Claude (Opus 5.5) · Spec change · done
- **Changed:** `docs/SPEC.md` (new section "Map-based planning" with steps 9–13; deploy renumbered 9 → 14; Q6 answered; Q8 added); `docs/PROGRESS.md`. No code changed.
- **Evidence:** docs only; repo clean and pushed at `5b7ee68` before the change. Owner's answers: scope "Build on today's castle", view "2D map, made bigger", "Both sides", order "Redesign first".
- **Decisions:** see table (map-based planning; Q6; step split).
- **Next:** the owner reviews steps 9–13 in `docs/SPEC.md`; then Step 9: map planning screen.

### 2026-12-12 · Claude (Opus 5.5) · Step 8 · done
- **Changed:** new `src/audio/sfx.js` (9 synthesised sounds, unlock on first gesture, voice cap and repeat gaps, mute, `measure` for offline checks); `src/game/sim.js` (`hooks.sound` and 5 call sites: impact, ram, breach/gate, tower collapse, oil); `src/ui/siege.js` (pan and volume from the screen position, victory/defeat call, Mute button and M key, remembered); `src/main.js` (`initAudio`, `__siege.sound` debug hook); `index.html` (`#b-mute`, Sound row in the help table, legend); new `test/sound.test.js` (3 tests); `README.md`; `docs/SPEC.md` (Q5 answered).
- **Evidence:** start of session: repo clean at `15f3241`, pushed. `node --test test/sound.test.js` → 3 pass. `npm test` → `tests 95, pass 95, fail 0` (32.9 s); the fixture test passes unchanged, so sound does not alter battles. `npm run build` → `✓ built`. Browser (Vite + `playwright-core` driving Edge headless with `--autoplay-policy=user-gesture-required`, scratchpad script `check-step8.mjs`, `AudioContext` wrapped to log `navigator.userActivation.hasBeenActive` at creation), the same for mouse (1366×900) and touch (844×390): before any gesture state `none`, 0 contexts; offline render of every sound non-silent (peak 0.27–1.2, rms 0.019–0.11); after clicking/tapping Begin: one context, created after the gesture, state `running`; `__siege.demo('att')` at 3× to the end (Victory): mouse played impact 23, bigImpact 8, ram 9, oil 3, collapse 3, gate 1, victory 1 (8 dropped by the limits); touch similar. Mute (M key on desktop, button on touch) → `aria-pressed="true"`, pref `"1"`, 0 sounds in 8 s at 3×; reload → still muted, 0 sounds in 8 s; unmute → pref `"0"`, 22 (mouse) / 19 (touch) sounds in 8 s. No autoplay warnings, no console errors. Phone screenshots (390×844 and 844×390): the Mute button fits the top bar.
- **Not seen live:** the `breach` and `defeat` sounds did not come up in the browser runs (the demo attackers broke the gate, not a wall, and won). Both render non-silent offline; `breach` is also reported in the Node test's siege; `defeat` is the other branch of the same one-line choice as `victory`.
- **Decisions:** see table (Q5; hook; which sounds; unlock; limits; pan; mute).
- **Notes:** the Step 7 dev server's node process outlived its stopped task and still held port 5199; it served the current files for this check and was stopped afterwards (`Stop-Process`). Peak levels above 1.0 are from the offline render without the live compressor and master volume.
- **Next:** Step 9: release build and deploy, which needs Q4 (host) answered first.

### 2026-12-12 · Claude (Opus 5.5) · Step 7 · done
- **Changed:** new `src/ui/help.js` (open at a section, backdrop/Escape/Close to close, first-visit auto-open, seen flag on close); new `src/ui/storage.js` (localStorage fallback moved from `save-ui.js`, plus `getPref`/`setPref`); `src/ui/save-ui.js` (uses it, same behaviour); `src/ui/siege.js` (Help pauses and resumes; shortcuts ignored while open); `src/main.js` (`initHelp`); `index.html` (`#help` dialog, buttons `#b-help-start`, `#b-help-plan`, `#b-help-siege`); `src/styles.css`; `README.md`.
- **Evidence:** start of session `npm test` → 92 pass, 0 fail, matching the log; repo clean at `05a7870`. Browser (Vite on :5199 + `playwright-core` driving Edge headless, fresh profile per run, scratchpad script `check-step7.mjs`), identical results for mouse (1366×900) and touch (390×844, hasTouch): first load → panel open at the top, flag unset; Close → closed, `harrowmere.helpSeen` = `"1"`; two reloads → stays shut; How to play → opens, backdrop click/tap closes; planning Help → opens at "The six days" (Escape closes on desktop), still Day 1 of 6; siege Help → opens at "The siege", Pause button reads Resume, clock frozen for 2.5 s, key `3` ignored (speed stays 1×); Close → Pause, clock runs; already paused + Help + Close → still paused; no console errors or warnings. Screenshots of the siege HUD, planning footer and start screen on phone portrait (390×844) and landscape (844×390) show the Help buttons fit. `npm run build` → `✓ built`. `npm test` → 92 pass, 0 fail.
- **Decisions:** see table (one dialog; seen on close; pause while open; shared storage module).
- **Notes:** no unit tests were added: the logic is DOM-only and the spec's check is in the browser. The first browser run's readings straight after closing were early (the dialog's `close` event fires after the click returns); the script now waits 300 ms.
- **Next:** Step 8: sound, which needs Q5 answered first.

### 2026-12-12 · Claude (Opus 5.5) · Step 6 · done
- **Changed:** new `scripts/balance.js` (`npm run balance`: worker threads; Normal rate vs target with 95% range, exit 1 if outside; by plan; 3×3 matchup grid; difficulty table); `src/game/headless.js` (`opts.diff`); `src/game/campaign.js` (`aiHeadStart`, used by `startCampaign`, same behaviour); `src/core/config.js` (`AI_PLANS.def.walls`, `AI_PLANS.att.assault`, defender starting iron 28); `test/fixtures/sim-results.json` regenerated; `package.json`; `README.md`; `docs/SPEC.md` (Q3 answered, Q7 added).
- **Evidence:** baseline `npm run balance` (Step 4 values) → attacker 105/200 = 52.5% `OK`, but matchups 0% (assault vs every defence) and 100% (walls vs bombard and swarm). After plan changes → 118/200 = 59.0% `OUTSIDE TARGET`, matchups 52–85%. Rejected tries: defender +1 archer → 42.5%; then attacker gold 35 → 79.5%. A scratchpad sweep over the 200-seed measure (in-memory edits, worker threads) found defender iron 26/27/28/29/30 → 49.5/49.5/50.0/47.5/48.0%. Final `npm run balance` → `attacker wins 100/200 = 50.0% (95% range 43–57%) target 45–55% OK`, exit 0, 1203 games in 129 s; by attacker plan bombard 60.6 / assault 44.8 / swarm 43.7%; matchups 23.9–85.1%. `npm run fixture` → before 30/60 seeds, 5/9 grid; after 35/60, 4/9; 50 of 69 changed. `npm test` → `tests 92, pass 92, fail 0` (24.2 s); `npm run build` → `✓ built`.
- **Decisions:** see table (Q3; no hopeless matchups; plans before numbers; the plan and iron changes; `opts.diff`).
- **Notes:** AI-vs-AI results move in jumps (whether a build is affordable on a given day), so one resource can swing the rate by 15–35 points; rerun `npm run balance` after any cost or start change. Walls vs assault (85%) is still above the informal 20–80% aim.
- **Next:** Step 7: in-game help. Q7 (difficulty spread) is open for the owner.

### 2026-12-12 · Claude (Opus 5.5) · Step 5 · done
- **Changed:** new `src/game/save.js` (`serialize`, `deserialize` with checks, `writeSave`, `readSave`, `clearSave`; storage passed in); new `src/ui/save-ui.js` (localStorage, campaign id, notices); `src/ui/plan.js` (save on new campaign and End day; Continue button); `src/ui/siege.js` (clear save at siege end); `src/ui/dom.js`, `index.html`, `src/styles.css` (page-level `#notice`, Continue button, start-screen crew text updated for Step 4); `README.md`; new `test/save.test.js` (27 tests).
- **Evidence:** `npm test` → `tests 92, pass 92, fail 0` (23.1 s); `npm run build` → `✓ built`. Browser (Vite + `playwright-core` driving Edge; mouse 1366×900 and touch 390×844): no save → Continue hidden; defender hires a crew (day 1), recruits an archer (day 2); morning of day 3 stores wood 74, stone 64, iron 35, gold 22, men 11, "0 of 6 crews idle", 9 archers; recruit another archer (wood 68, gold 18, men 10); reload → "Continue day 3 of 6, defending (Normal)" → resumed state identical to the morning of day 3; End day → "Day 4 of 6". Broken save text → notice "Your saved campaign could not be loaded, so it was discarded.", save deleted, Continue hidden, Begin starts day 1. Attacker plays to the siege (save present), siege at 3× ends (Defeat) → save cleared, Continue hidden. No console or page errors. First browser run found the notice invisible (inside the hidden siege screen); fixed with `#notice` and rerun.
- **Correction:** the Step 4 update left "economy growth" in Current state's "Not built yet" list; fixed in Current state now.
- **Decisions:** see table (save timing; clear at siege end; strict checks; page-level notice).
- **Next:** Step 6 needs Q3 answered first (target win rate).

### 2026-12-12 · Claude (Opus 5.5) · Step 4 · done
- **Changed:** `src/core/config.js` (`ECONOMY` items in both catalogs, `MAX_CREWS`, `UPGRADE_MULT`, `SITE_UPGRADE`, `TRADE_RES`; `AI_PLANS` hire and upgrade); `src/game/campaign.js` (`crewCap`, upgrade-aware `siteYield`, `tradeLot`/`trade`/`undoTrade`, crew trim on undo, no economy on siege day, AI uses crew cap, rumours skip economy); `src/ui/plan.js`, `index.html`, `src/styles.css` (crew count follows hires, "upgraded" tag, Hire button, market exchange in the Gather panel; scout and "Yours" skip economy); fixture renamed to `test/fixtures/sim-results.json` and regenerated; new `test/fixture-runs.js`, `scripts/regen-fixture.js`, `npm run fixture`; `test/sim.test.js` uses the shared runs; new `test/economy.test.js` (17 tests); `README.md`, `AGENTS.md`, `docs/SPEC.md` (Q2 answered).
- **Evidence:** after the rules change and before regenerating, `npm test` → 47 pass, 1 fail (`simulated sieges match the recorded results exactly`), as expected. `npm run fixture` → `before: attacker wins 42/60 seeds, 5/9 plan grid` / `after: attacker wins 30/60 seeds, 5/9 plan grid` / `69 of 69 results changed`. Then `npm test` → `tests 65, pass 65, fail 0` (22.8 s); `npm run build` → `✓ built`. Browser (Vite + `playwright-core` driving Edge, mouse 1366×900 and touch 390×844): day 1 "0 of 5 crews idle" → Hire (25 gold, 2 men) → "1 of 6 crews idle", 6 crew dots; forest + → 2 crews, "+20 tonight"; End day → wood 40 → 60, "Day 2 of 6". Market stone → iron: "16 stone for 5 iron", Trade → stone 52 → 36, iron 30 → 35, "· 1 today"; Undo → 52 / 30. No console or page errors.
- **Decisions:** see table (Q2; economy values; siege-day rule; crew undo; scouts; AI plans).
- **Follow-ups for Step 6:** attacker plan `assault` lost all 17 seeded games; the attacker starts with 10 stone, so a sawmill (15 stone) is not affordable on day 1.
- **Next:** Step 5: save and resume.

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
