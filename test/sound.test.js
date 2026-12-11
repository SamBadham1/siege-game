// Sound events: the simulation reports them through hooks.sound, never when
// headless, and every name it reports has a synthesised sound in src/audio/sfx.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { W, H, STEP } from '../src/core/config.js';
import { mulberry32, setRng } from '../src/core/util.js';
import { setWD, WD } from '../src/core/state.js';
import { buildWorld } from '../src/game/world.js';
import { step, hooks } from '../src/game/sim.js';
import { simulate } from '../src/game/headless.js';
import { SOUNDS } from '../src/audio/sfx.js';

/** Names in sfx('name', …) and sfx(cond?'a':'b', …) calls in the simulation source. */
function simSoundNames(){
  const src = readFileSync(new URL('../src/game/sim.js', import.meta.url), 'utf8');
  const names = new Set();
  for(const m of src.matchAll(/\bsfx\(([^,]+),/g)) for(const q of m[1].matchAll(/'(\w+)'/g)) names.add(q[1]);
  return names;
}

/** Collect hooks.sound calls while `fn` runs. */
function listen(fn){
  const heard = [], before = hooks.sound;
  hooks.sound = (name, x, y) => heard.push({name, x, y});
  try { fn(); } finally { hooks.sound = before; }
  return heard;
}

test('every sound the simulation reports has a synthesised sound', () => {
  const names = simSoundNames();
  assert.deepEqual([...names].sort(), ['bigImpact', 'breach', 'collapse', 'gate', 'impact', 'oil', 'ram']);
  for(const n of names) assert.equal(typeof SOUNDS[n], 'function', `no sound for ${n}`);
  for(const n of ['victory', 'defeat']) assert.equal(typeof SOUNDS[n], 'function', `no sound for ${n}`);
});

test('headless games make no sounds', () => {
  const heard = listen(() => simulate(3));
  assert.equal(heard.length, 0);
});

test('a played siege reports impacts, ram blows and breaches at field positions', () => {
  setRng(mulberry32(5));
  try {
    const D = {owned:{wall:1, tower:4, gate:1, moat:1, oil:1, archer:14, spear:10, maa:4}};
    const A = {owned:{inf:30, archer:12, sapper:5, ram:2, stower:2, catapult:2, treb:1, mantlet:2}};
    const w = buildWorld(D, A); w.headless = false; setWD(w);
    const heard = listen(() => { for(let n=0; n<20000 && !WD.over; n++) step(STEP); });
    const kinds = new Set(heard.map(h => h.name));
    for(const k of ['impact', 'bigImpact', 'ram']) assert.ok(kinds.has(k), `no ${k} sound in ${[...kinds]}`);
    assert.ok(kinds.has('breach') || kinds.has('gate'), `no breach or gate sound in ${[...kinds]}`);
    for(const h of heard) assert.ok(h.x >= -50 && h.x <= W+50 && h.y >= -50 && h.y <= H+50, `${h.name} at ${h.x},${h.y}`);
  } finally { setWD(null); setRng(Math.random); }
});
