// Unit tests for Step 3: placing towers, posting spearmen and choosing the
// assault segment. Covers towerSlots/buildWorld in src/game/world.js and the
// layout actions in src/game/campaign.js.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { TOWER_SLOTS, GATE_C } from '../src/core/config.js';
import { mulberry32, setRng, withSeed } from '../src/core/util.js';
import { G, setG } from '../src/core/state.js';
import { buildWorld, towerSlots, emptyLayout, segMid } from '../src/game/world.js';
import { startCampaign, buyItem, undoItem, moveTower, setSpearPost, setTarget } from '../src/game/campaign.js';

const EMPTY = { wood: 0, stone: 0, iron: 0, gold: 0, men: 0 };
const DEF = { wall: 1, tower: 3, gate: 1, oil: 1, archer: 10, spear: 8, maa: 3 };
const ATT = { inf: 20, archer: 8, sapper: 3, ram: 1, stower: 1, catapult: 2, treb: 1, mantlet: 1 };
const side = (owned, layout) => (layout ? { owned: { ...owned }, layout: { ...emptyLayout(), ...layout } } : { owned: { ...owned } });
const world = (D, A, seed = 5) => withSeed(seed, () => buildWorld(D, A));
const at = s => ({ x: s.x, y: s.y });
// The 8 spearmen in DEF form files of six, centred on their post's y: offsets in field units.
const SPEAR_ROWS = [-35, -21, -7, 7, 21, 35, -35, -21];

beforeEach(() => setRng(mulberry32(1)));
afterEach(() => { setG(null); setRng(Math.random); });

// ---- towerSlots ----
test('towerSlots: with no choices, towers take the slots in the original order', () => {
  assert.deepEqual(towerSlots(side({ tower: 3 })), [0, 1, 2]);
  assert.deepEqual(towerSlots(side({ tower: 3 }, {})), [0, 1, 2]);
  assert.deepEqual(towerSlots(side({})), []);
});

test('towerSlots: chosen slots are used in build order', () => {
  assert.deepEqual(towerSlots(side({ tower: 2 }, { towers: [5, 2] })), [5, 2]);
});

test('towerSlots: bad or repeated choices are ignored and the gaps take the lowest free slots', () => {
  assert.deepEqual(towerSlots(side({ tower: 4 }, { towers: [5, 5, 9, -1, 'x', 1.5] })), [5, 0, 1, 2]);
});

test('towerSlots: never more slots than towers owned, or than slots exist', () => {
  assert.deepEqual(towerSlots(side({ tower: 1 }, { towers: [4, 3] })), [4]);
  assert.deepEqual(towerSlots(side({ tower: 9 })), [0, 1, 2, 3, 4, 5]);
});

// ---- buildWorld ----
test('buildWorld: with no choices, the world is the same as before layouts existed', () => {
  const before = world(side(DEF), side(ATT));
  const after = world(side(DEF, {}), side(ATT, {}));
  assert.deepEqual(after, before);
  assert.deepEqual(before.towers.map(at), TOWER_SLOTS.slice(0, 3));
  assert.ok(['w1', 'w3'].includes(before.focus.id));
  assert.deepEqual(before.units.filter(u => u.type === 'spear').map(u => u.y - GATE_C), SPEAR_ROWS);
});

test('buildWorld: towers stand in the chosen slots', () => {
  const w = world(side(DEF, { towers: [5, 2, 3] }), side(ATT));
  assert.deepEqual(w.towers.map(at), [TOWER_SLOTS[5], TOWER_SLOTS[2], TOWER_SLOTS[3]]);
  assert.deepEqual(w.towers.map(t => t.slot), [5, 2, 3]);
});

test('buildWorld: the chosen assault segment becomes the attack focus', () => {
  for (const id of ['w0', 'w1', 'w3', 'w4']) {
    assert.equal(world(side(DEF), side(ATT, { target: id })).focus.id, id);
  }
});

test('buildWorld: choosing a target leaves every later random draw unchanged', () => {
  const base = world(side(DEF), side(ATT));
  const chosen = world(side(DEF), side(ATT, { target: 'w4' }));
  assert.deepEqual(chosen.units, base.units);
  assert.deepEqual(chosen.towers, base.towers);
  assert.deepEqual(chosen.oil, base.oil);
});

test('buildWorld: a target that is not a west-wall choice (the gate, a north segment) is ignored', () => {
  const base = world(side(DEF), side(ATT));
  for (const bad of ['w2', 'n1', 'x']) assert.deepEqual(world(side(DEF), side(ATT, { target: bad })), base);
});

test('buildWorld: spearmen form up behind the chosen segment, and that is their post', () => {
  const w = world(side(DEF, { spears: 'w0' }), side(ATT));
  const spears = w.units.filter(u => u.type === 'spear');
  const cy = segMid(w.segs.find(s => s.id === 'w0')).y;
  assert.deepEqual(spears.map(u => u.y - cy), SPEAR_ROWS);
  for (const u of spears) assert.deepEqual(u.post, { x: u.x, y: u.y });
});

test('buildWorld: a spear post that is not a west-wall choice keeps them at the gate', () => {
  const base = world(side(DEF), side(ATT));
  assert.deepEqual(world(side(DEF, { spears: 'w2' }), side(ATT)), base);
});

// ---- campaign actions ----
function defenderWithTowers(n) {
  startCampaign('def', 'normal');
  G.P.res = { ...EMPTY, stone: 1000, wood: 1000 };
  for (let i = 0; i < n; i++) assert.equal(buyItem('tower'), true);
}

test('buyItem: each new tower takes the lowest free slot', () => {
  defenderWithTowers(3);
  assert.deepEqual(G.P.layout.towers, [0, 1, 2]);
});

test('moveTower: moves a tower to a free slot, and the siege uses it', () => {
  defenderWithTowers(3);
  assert.equal(moveTower(1, 5), true);
  assert.deepEqual(G.P.layout.towers, [0, 5, 2]);
  const w = world(G.P, side(ATT));
  assert.deepEqual(w.towers.map(t => t.slot), [0, 5, 2]);
});

test('moveTower: refuses an occupied, empty or out-of-range slot', () => {
  defenderWithTowers(2);
  assert.equal(moveTower(0, 1), false, 'onto another tower');
  assert.equal(moveTower(4, 5), false, 'from a slot with no tower');
  assert.equal(moveTower(0, 6), false, 'past the last slot');
  assert.equal(moveTower(0, -1), false, 'before the first slot');
  assert.deepEqual(G.P.layout.towers, [0, 1]);
});

test('undoItem: undoing a tower removes the last one built, wherever it was moved', () => {
  defenderWithTowers(3);
  moveTower(2, 4);
  assert.equal(undoItem('tower'), true);
  assert.deepEqual(G.P.layout.towers, [0, 1]);
  assert.equal(buyItem('tower'), true);
  assert.deepEqual(G.P.layout.towers, [0, 1, 2]);
});

test('setSpearPost: accepts the gate or a west-wall segment, only for the defender', () => {
  startCampaign('def', 'normal');
  assert.equal(setSpearPost('w3'), true);
  assert.equal(G.P.layout.spears, 'w3');
  assert.equal(setSpearPost('w2'), false);
  assert.equal(setSpearPost('n0'), false);
  assert.equal(G.P.layout.spears, 'w3');
  assert.equal(setSpearPost(null), true);
  assert.equal(G.P.layout.spears, null);
  assert.equal(setTarget('w1'), false, 'the defender has no assault to aim');
});

test('setTarget: accepts a west-wall segment or captains\' choice, only for the attacker', () => {
  startCampaign('att', 'normal');
  assert.equal(setTarget('w4'), true);
  assert.equal(G.P.layout.target, 'w4');
  assert.equal(setTarget('w2'), false);
  assert.equal(G.P.layout.target, 'w4');
  assert.equal(setTarget(null), true);
  assert.equal(G.P.layout.target, null);
  assert.equal(setSpearPost('w1'), false, 'the attacker has no spearmen to post');
  assert.equal(moveTower(0, 1), false, 'the attacker has no towers');
});

test('layout choices change nothing in the stores', () => {
  defenderWithTowers(2);
  const res = { ...G.P.res };
  moveTower(0, 3); setSpearPost('w1');
  assert.deepEqual(G.P.res, res);
});
