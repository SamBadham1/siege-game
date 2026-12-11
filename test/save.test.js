// Unit tests for Step 5: saving and loading the campaign (src/game/save.js).
// A Map-backed fake stands in for localStorage.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, setRng } from '../src/core/util.js';
import { G, setG } from '../src/core/state.js';
import { startCampaign, endDay, buyItem, assignCrew, trade, moveTower, setTarget } from '../src/game/campaign.js';
import { SAVE_KEY, serialize, deserialize, writeSave, readSave, clearSave } from '../src/game/save.js';

function fakeStorage(){
  const m = new Map();
  return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}
const broken = { getItem(){ throw new Error('blocked'); }, setItem(){ throw new Error('full'); }, removeItem(){ throw new Error('blocked'); } };

/** A defender campaign on the morning of day 3, with something in every part of the state. */
function dayThreeDefender(){
  startCampaign('def', 'hard');
  G.id = 'test-campaign';
  G.P.res = { wood: 300, stone: 300, iron: 300, gold: 300, men: 30 };
  buyItem('tower'); buyItem('tower'); moveTower(1, 4);
  buyItem('crew'); assignCrew('quarry', 1); buyItem('dquarry');
  endDay();
  trade('wood', 'iron'); buyItem('archer');
  endDay();
  return structuredClone(G);
}

beforeEach(() => setRng(mulberry32(1)));
afterEach(() => { setG(null); setRng(Math.random); });

// ---- round trips ----
test('round trip: a campaign saved and loaded is the same state', () => {
  const before = dayThreeDefender();
  assert.equal(before.day, 3);
  const st = fakeStorage();
  assert.equal(writeSave(st, G), true);
  const r = readSave(st);
  assert.ok(r && r.g, 'it loads');
  assert.deepEqual(r.g, before);
});

test('round trip: an attacker on the siege day, with a chosen target', () => {
  startCampaign('att', 'easy');
  setTarget('w3');
  for (let d = 1; d <= 6; d++) endDay();
  assert.equal(G.final, true);
  assert.deepEqual(deserialize(serialize(G)), structuredClone(G));
});

test('round trip: a loaded campaign plays on like the original', () => {
  const st = fakeStorage();
  dayThreeDefender(); writeSave(st, G);
  setRng(mulberry32(9)); endDay(); const played = structuredClone(G);
  setG(readSave(st).g);
  setRng(mulberry32(9)); endDay();
  assert.deepEqual(G, played);
});

test('round trip: the loaded campaign is a copy, not the same objects', () => {
  dayThreeDefender();
  const g = deserialize(serialize(G));
  g.P.res.wood = -1;
  assert.notEqual(G.P.res.wood, -1);
});

test('older saves without trades or a layout get empty ones', () => {
  dayThreeDefender();
  const data = JSON.parse(serialize(G));
  delete data.g.P.trades; delete data.g.P.layout;
  const g = deserialize(JSON.stringify(data));
  assert.deepEqual(g.P.trades, {});
  assert.deepEqual(g.P.layout, { towers: [], spears: null, target: null });
});

// ---- storage behaviour ----
test('readSave: no save gives null', () => {
  assert.equal(readSave(fakeStorage()), null);
});

test('clearSave removes the save', () => {
  const st = fakeStorage();
  dayThreeDefender(); writeSave(st, G);
  clearSave(st);
  assert.equal(readSave(st), null);
});

test('storage that refuses (blocked or full) never throws', () => {
  dayThreeDefender();
  assert.equal(writeSave(broken, G), false);
  assert.equal(readSave(broken), null);
  assert.doesNotThrow(() => clearSave(broken));
});

// ---- broken saves are discarded ----
function corrupt(edit){
  const st = fakeStorage();
  dayThreeDefender(); writeSave(st, G);
  const data = JSON.parse(st.m.get(SAVE_KEY));
  edit(data);
  st.m.set(SAVE_KEY, JSON.stringify(data));
  return st;
}
const BAD = {
  'wrong version': d => { d.v = 99; },
  'unknown side': d => { d.g.side = 'pirates'; },
  'enemy on the same side': d => { d.g.enemy = 'def'; },
  'unknown difficulty': d => { d.g.diff = 'brutal'; },
  'day past the siege': d => { d.g.day = 9; },
  'final flag that disagrees with the day': d => { d.g.final = true; },
  'negative stores': d => { d.g.P.res.wood = -5; },
  'fractional stores': d => { d.g.P.res.iron = 2.5; },
  'a missing resource': d => { delete d.g.A.res.gold; },
  'an item from the other side': d => { d.g.P.owned.ram = 1; },
  'more than an item\'s max': d => { d.g.P.owned.moat = 2; },
  'more crews at work than the cap': d => { d.g.P.workers.forest = 9; },
  'an AI plan that does not exist': d => { d.g.A.plan = 'teleport'; },
  'a player with an AI plan': d => { d.g.P.plan = 'walls'; },
  'a bad assault target': d => { d.g.P.layout.target = 'w2'; },
  'a bad trade key': d => { d.g.P.trades = { 'men>gold': 1 }; },
  'a log that is not text': d => { d.g.log = [1, 2]; },
};
for (const [what, edit] of Object.entries(BAD)) {
  test(`readSave: a save with ${what} is discarded with a reason`, () => {
    const st = corrupt(edit);
    const r = readSave(st);
    assert.ok(r && typeof r.error === 'string' && r.error.startsWith('bad save'), JSON.stringify(r));
    assert.equal(st.m.has(SAVE_KEY), false, 'the broken save is deleted');
  });
}

test('readSave: text that is not JSON is discarded', () => {
  const st = fakeStorage();
  st.setItem(SAVE_KEY, '{"v":1,"g":');
  assert.equal(readSave(st).error, 'bad save: not JSON');
  assert.equal(st.m.has(SAVE_KEY), false);
});

test('readSave: fields the game does not know are dropped, not loaded', () => {
  const st = corrupt(d => { d.g.cheat = true; d.g.P.secret = 1; });
  const { g } = readSave(st);
  assert.equal('cheat' in g, false);
  assert.equal('secret' in g.P, false);
});
