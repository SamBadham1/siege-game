# Siege of Harrowmere

A medieval siege strategy game. You get six days to gather timber, stone and iron and to fortify the castle (or build siege engines), then the siege is fought in real time on a 3D battlefield built with [Three.js](https://threejs.org).

## Run it

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
npm install      # once
npm run dev      # start the dev server, then open the URL it prints
```

`npm run dev` also prints a **Network** address (for example `http://192.168.1.20:5173`). Open that on a phone on the same Wi-Fi to test touch controls on a real device.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` (static files, host anywhere) |
| `npm run preview` | Serve the `dist/` build locally |
| `npm test` | Unit tests for the campaign, placement, economy, saving and sound events, plus battle regression tests (about 30 seconds) |
| `npm run fixture` | Re-record the battle results after a deliberate rules or AI change (see Tests) |
| `npm run balance` | Balance report: AI-vs-AI win rates at Normal (target 45–55% attacker wins), by plan matchup and by difficulty. About 2 minutes; `-- --seeds 400` for more |

The build uses relative paths, so `dist/` works from any folder: GitHub Pages, itch.io, Netlify, or a plain web server.

## How to play

1. **Gather.** Send work crews to the forest, quarry, mine, market and villages each day. Hire up to three more crews, upgrade a site for +50% yield, and trade surplus at the market (two days' work of one resource for one day's work of another).
2. **Build.** Defenders raise walls, towers, a moat and boiling oil, and recruit a garrison. Attackers build rams, siege towers, catapults and trebuchets, and raise an army.
3. **Place.** On the planning map, defenders tap a tower and then an empty slot to move it, and choose where the spearmen stand. Attackers choose which stretch of the west wall the assault falls on. These choices are free and can change until the siege starts.
4. **Siege.** Defenders hold the keep for four minutes. Attackers take the keep and hold it for ten seconds.

The siege has sound: stones landing, rams, walls and towers coming down, the gate breaking, boiling oil, and a horn call at the end. Every sound is synthesised in the browser (no audio files), and nothing plays until you first click, tap or press a key. **Mute** in the siege's top bar, or M, turns it off, and the game remembers.

**How to play** on the start screen, and **Help** on the planning and siege screens, open a short guide to all of this. It opens by itself on your first visit only. Opening it during a siege pauses the battle.

The campaign is saved in the browser at the start of each planning day. **Continue** on the start screen picks up from that morning; anything done later that day is not saved. Finishing a siege ends the campaign and clears the save.

### Controls

| | Mouse and keyboard | Touch |
| --- | --- | --- |
| Select | Click a unit, drag a box, double-click for all of a type | Tap a unit, drag a box, double-tap for all of a type |
| Order | Click the ground, an enemy, or a wall | Tap the ground, an enemy, or a wall |
| Turn view | Right-drag, or Q / E | Two-finger drag, or set **Drag: turn** |
| Pan view | Shift + right-drag, middle-drag, or arrow keys | Set **Drag: pan** |
| Zoom | Scroll wheel, or + / − | Pinch |
| Camera presets | V | **View** |
| Attack-move, hold, auto | A, S, D | Buttons in the bottom bar |
| Pause, speed | Space, 1 / 2 / 3 | Buttons in the top bar |
| Sound on or off | M, or **Mute** | **Mute** |

The **Drag** button cycles what a one-finger drag does: select troops, turn the view, or pan it. Taps always select and give orders.

## Project layout

```
index.html            Page markup (all screens)
src/
  main.js             Entry point: fonts, styles, UI wiring, debug hook
  styles.css          All styles
  core/
    config.js         Game rules and balance numbers
    state.js          Shared state: campaign (G), siege world (WD), order marks
    util.js           Seeded random numbers and small helpers
  game/               Game logic. No DOM or Three.js, so it runs in Node too.
    campaign.js       Six-day campaign, player actions, the AI opponent's build plans
    world.js          Field geometry and building the siege world
    sim.js            Battle simulation: unit AI, movement, combat, win conditions
    headless.js       Run a whole AI-vs-AI game without rendering
    save.js           Save format: write, read and check a saved campaign
  render2d/map2d.js   Top-down map for the start and planning screens
  render3d/           The 3D battlefield
    index.js          Renderer setup, render step, adaptive quality, context loss
    context.js        Shared materials, geometries and mesh-merging helpers
    scene.js          Castle, terrain, trees, camp
    units3d.js        Soldier and siege-engine models, animation, health bars
    sync.js           Copies simulation state into the scene each frame
    camera.js         Orbit camera and preset views
    picking.js        Screen-to-world picking
  audio/sfx.js        Synthesised sound effects (Web Audio), started at the first gesture
  ui/
    dom.js            Screen switching and toasts
    help.js           The "How to play" panel; opens by itself on the first visit only
    plan.js           Start screen and planning screen
    save-ui.js        When to save, the Continue notice
    storage.js        localStorage, with a fallback when the browser blocks it
    siege.js          Siege loop, HUD, commands and input
scripts/regen-fixture.js  Re-records the battle results (`npm run fixture`)
scripts/balance.js    Balance report in parallel worker threads (`npm run balance`)
test/
  campaign.test.js    Planning rules: costs, building, undo, crews, gathering, days
  layout.test.js      Tower slots, spear post and assault target
  economy.test.js     Hiring crews, site upgrades, market exchange, AI use of them
  save.test.js        Saving and loading; broken saves are discarded
  sound.test.js       Battle sound events: names, positions, none when headless
  sim.test.js         Battles still give the recorded results
  fixture-runs.js     The 69 seeded games behind fixtures/sim-results.json
legacy/siege-3d.html  The original single-file version, kept for reference
```

The simulation runs at a fixed 30 steps a second and is separate from rendering. The 3D view only reads the simulation state, so the same battle plays out the same way whatever the frame rate.

## Tests

`npm test` plays 69 AI-vs-AI campaigns and sieges from fixed seeds and compares every result (winner, how they won, time, losses, breaches) against `test/fixtures/sim-results.json`. Up to Step 3 those were the original single-file game's results; since Step 4 (economy) they are the current rules' results. If you change the rules or the AI on purpose, run `npm run fixture` and log the decision with the before and after win rates it prints; if you didn't mean to change them, a failing test tells you something moved. The unit tests run in a few seconds on their own: `node --test test/campaign.test.js test/layout.test.js test/economy.test.js test/save.test.js test/sound.test.js`.

## Debugging

In the browser console:

- `__siege.demo('att')` or `__siege.demo('def')` jumps straight into a siege with sample armies.
- `__siege.stats()` shows draw calls, triangles, GPU memory and the current quality tier.
- `__siege.simulate(42)` plays a whole AI-vs-AI game with seed 42 and returns the result.
- `__siege.sound.state()` is the audio state (`none` until the first gesture, then `running`); `__siege.sound.stats` counts the sounds played and dropped; `await __siege.sound.measure('gate')` renders one sound offline and reports its length and level.

## Performance notes

- Static scenery (walls, towers, keep, camp) is merged per material, and every soldier and engine shares one vertex-coloured model per type and side. A large battle draws about a third as many meshes as the single-file version.
- Trees, arrows and catapult stones are instanced; particles are one point cloud.
- Pixel ratio is capped (1.5 on phones, 2 on desktop). If the frame rate stays below about 34 fps, the game drops to pixel ratio 1, and then turns off shadows. It never steps back up during a battle, to avoid flicker.
- The game pauses when the tab or app is hidden, and pauses with a message if the browser drops the WebGL context.
