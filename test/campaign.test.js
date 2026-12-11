// Unit tests for the six-day campaign logic in src/game/campaign.js.
// Each test starts a fresh campaign from a fixed seed, so the AI opponent's
// plan and builds are the same every run.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { CREWS, DAYS, START } from '../src/core/config.js';
import { mulberry32, setRng } from '../src/core/util.js';
import { G, setG } from '../src/core/state.js';
import {
  newSide, itemOf, costOf, canAfford, gather, startCampaign, endDay,
  assignCrew, buyItem, undoItem, crewsUsed,
} from '../src/game/campaign.js';

const EMPTY = { wood: 0, stone: 0, iron: 0, gold: 0, men: 0 };
const fresh = (side = 'def', diff = 'normal') => startCampaign(side, diff);

beforeEach(() => setRng(mulberry32(1)));
afterEach(() => { setG(null); setRng(Math.random); });

// ---- costOf ----
test('costOf: a flat cost is the same however many are owned', () => {
  const tower = itemOf('def', 'tower');
  assert.deepEqual(costOf(tower, {}), { stone: 40, wood: 15 });
  assert.deepEqual(costOf(tower, { tower: 5 }), { stone: 40, wood: 15 });
});

test('costOf: a tiered cost follows how many are owned, and is empty past the last tier', () => {
  const wall = itemOf('def', 'wall');
  assert.deepEqual(costOf(wall, {}), { stone: 60, wood: 20 });
  assert.deepEqual(costOf(wall, { wall: 1 }), { stone: 90, iron: 25 });
  assert.equal(costOf(wall, { wall: 2 }), undefined);
});

// ---- canAfford ----
test('canAfford: true with exactly enough, false when any resource is short', () => {
  const c = { stone: 40, wood: 15 };
  assert.equal(canAfford({ ...EMPTY, stone: 40, wood: 15 }, c), true);
  assert.equal(canAfford({ ...EMPTY, stone: 39, wood: 99 }, c), false);
  assert.equal(canAfford({ ...EMPTY, stone: 99, wood: 14 }, c), false);
});

test('canAfford: a missing cost (fully built) is never affordable', () => {
  assert.equal(canAfford({ ...EMPTY, stone: 999 }, undefined), false);
  assert.equal(canAfford({ ...EMPTY, stone: 999 }, null), false);
});

test('canAfford: a resource missing from the stores counts as zero', () => {
  assert.equal(canAfford({}, { gold: 1 }), false);
  assert.equal(canAfford({}, {}), true);
});

// ---- buyItem ----
test('buyItem: pays the cost and records the build as owned and as today\'s', () => {
  fresh('def');
  G.P.res = { ...EMPTY, stone: 100, wood: 100 };
  assert.equal(buyItem('tower'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, stone: 60, wood: 85 });
  assert.equal(G.P.owned.tower, 1);
  assert.equal(G.P.today.tower, 1);
});

test('buyItem: adds to units already in service', () => {
  fresh('def');
  G.P.res = { ...EMPTY, men: 1, wood: 6, gold: 4 };
  assert.equal(buyItem('archer'), true);
  assert.equal(G.P.owned.archer, START.def.owned.archer + 1);
  assert.deepEqual(G.P.res, EMPTY);
});

test('buyItem: refuses when the stores are short, and changes nothing', () => {
  fresh('def');
  G.P.res = { ...EMPTY, stone: 39, wood: 100 };
  const before = structuredClone(G.P);
  assert.equal(buyItem('tower'), false);
  assert.deepEqual(G.P, before);
});

test('buyItem: wall upgrades charge each tier in turn and stop at the maximum', () => {
  fresh('def');
  G.P.res = { ...EMPTY, stone: 500, wood: 500, iron: 500 };
  assert.equal(buyItem('wall'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, stone: 440, wood: 480, iron: 500 });
  assert.equal(buyItem('wall'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, stone: 350, wood: 480, iron: 475 });
  assert.equal(G.P.owned.wall, 2);
  const before = structuredClone(G.P.res);
  assert.equal(buyItem('wall'), false);
  assert.equal(G.P.owned.wall, 2);
  assert.deepEqual(G.P.res, before);
});

test('buyItem: refuses past an item\'s max even with stores to spare', () => {
  fresh('def');
  G.P.res = { ...EMPTY, gold: 500, wood: 500 };
  assert.equal(itemOf('def', 'moat').max, 1);
  assert.equal(buyItem('moat'), true);
  assert.equal(buyItem('moat'), false);
  assert.equal(G.P.owned.moat, 1);
});

// ---- undoItem ----
test('undoItem: undoing a build gives a full refund', () => {
  fresh('def');
  G.P.res = { ...EMPTY, stone: 100, wood: 100 };
  buyItem('tower');
  assert.equal(undoItem('tower'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, stone: 100, wood: 100 });
  assert.equal(G.P.owned.tower, 0);
  assert.equal(G.P.today.tower, 0);
});

test('undoItem: undoing a wall upgrade refunds the cost of the tier being removed', () => {
  fresh('def');
  G.P.res = { ...EMPTY, stone: 500, wood: 500, iron: 500 };
  buyItem('wall'); buyItem('wall');
  assert.equal(undoItem('wall'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, stone: 440, wood: 480, iron: 500 });
  assert.equal(undoItem('wall'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, stone: 500, wood: 500, iron: 500 });
  assert.equal(G.P.owned.wall, 0);
});

test('undoItem: only today\'s builds can be undone, not starting troops', () => {
  fresh('def');
  const before = structuredClone(G.P);
  assert.equal(undoItem('spear'), false);
  assert.deepEqual(G.P, before);
});

test('undoItem: builds from an earlier day can no longer be undone', () => {
  fresh('def');
  G.P.res = { ...EMPTY, stone: 100, wood: 100 };
  buyItem('tower');
  endDay();
  assert.equal(undoItem('tower'), false);
  assert.equal(G.P.owned.tower, 1);
});

// ---- assignCrew ----
test('assignCrew: all five crews start at work, one per site', () => {
  fresh('def');
  assert.equal(CREWS, 5);
  assert.equal(crewsUsed(G.P), CREWS);
});

test('assignCrew: refuses a sixth crew', () => {
  fresh('def');
  assert.equal(assignCrew('forest', 1), false);
  assert.equal(G.P.workers.forest, 1);
  assert.equal(crewsUsed(G.P), 5);
});

test('assignCrew: a crew taken off one site can be put on another', () => {
  fresh('def');
  assert.equal(assignCrew('market', -1), true);
  assert.equal(crewsUsed(G.P), 4);
  assert.equal(assignCrew('quarry', 1), true);
  assert.equal(G.P.workers.quarry, 2);
  assert.equal(G.P.workers.market, 0);
});

test('assignCrew: a site never goes below zero crews', () => {
  fresh('def');
  assignCrew('mine', -1);
  assignCrew('mine', -1);
  assert.equal(G.P.workers.mine, 0);
  assert.equal(crewsUsed(G.P), 4);
});

// ---- gather ----
test('gather: the defender gets +50% from the quarry', () => {
  const S = newSide('def'); S.res = { ...EMPTY };
  const got = gather(S);
  assert.deepEqual(got, { wood: 10, stone: 12, iron: 5, gold: 8, men: 2 });
  assert.deepEqual(S.res, got);
});

test('gather: the attacker gets +50% from the forest and villages', () => {
  const S = newSide('att'); S.res = { ...EMPTY };
  assert.deepEqual(gather(S), { wood: 15, stone: 8, iron: 5, gold: 8, men: 3 });
});

test('gather: yield scales with the crews on a site, and idle sites give nothing', () => {
  const S = newSide('def'); S.res = { ...EMPTY };
  S.workers = { forest: 3, quarry: 2, mine: 0, market: 0, village: 0 };
  assert.deepEqual(gather(S), { wood: 30, stone: 24 });
  assert.deepEqual(S.res, { ...EMPTY, wood: 30, stone: 24 });
});

test('gather: a multiplier (AI difficulty) is applied and rounded per crew', () => {
  const S = newSide('def'); S.res = { ...EMPTY };
  // Hard is 1.3: quarry 8 x 1.5 x 1.3 = 15.6 -> 16; village 2 x 1.3 = 2.6 -> 3.
  assert.deepEqual(gather(S, 1.3), { wood: 13, stone: 16, iron: 7, gold: 10, men: 3 });
});

// ---- endDay ----
test('endDay: brings in the player\'s yields, clears today\'s builds and moves to the next day', () => {
  fresh('def');
  G.P.res = { ...EMPTY, stone: 100, wood: 100 };
  buyItem('tower');
  endDay();
  assert.equal(G.day, 2);
  assert.equal(G.final, false);
  assert.deepEqual(G.P.today, {});
  assert.deepEqual(G.P.res, { wood: 85 + 10, stone: 60 + 12, iron: 5, gold: 8, men: 2 });
  assert.ok(G.log.includes('Day 1. The crews brought in +10 wood, +12 stone, +5 iron, +8 gold, +2 men.'));
});

test('endDay: idle crews bring in nothing, and the log says so', () => {
  fresh('def');
  for (const s of ['forest', 'quarry', 'mine', 'market', 'village']) assignCrew(s, -1);
  const before = structuredClone(G.P.res);
  endDay();
  assert.deepEqual(G.P.res, before);
  assert.ok(G.log.includes('Day 1. The crews brought in nothing.'));
});

test('endDay: the AI opponent builds from its own catalog as the days pass', () => {
  fresh('def');
  const built0 = G.A.built.length;
  for (let d = 1; d <= DAYS; d++) endDay();
  assert.ok(G.A.built.length > built0, 'the AI built something over six days');
  for (const id of G.A.built) assert.ok(itemOf('att', id), `AI built a real attacker item: ${id}`);
});

test('endDay: after the sixth day comes the siege day', () => {
  for (const side of ['def', 'att']) {
    fresh(side);
    for (let d = 1; d < DAYS; d++) { endDay(); assert.equal(G.final, false, `${side}: not final after day ${d}`); }
    endDay();
    assert.equal(G.day, DAYS + 1);
    assert.equal(G.final, true);
    // A scout rumour may be logged after the dawn line, so look past the newest entry.
    assert.ok(G.log.slice(0, 2).some(l => l.startsWith('Dawn.')), `${side}: dawn is announced`);
  }
});

// ---- startCampaign ----
test('startCampaign: the player starts with the side\'s stores, and only Hard boosts the AI\'s', () => {
  for (const side of ['def', 'att']) {
    const enemy = side === 'def' ? 'att' : 'def';
    fresh(side, 'normal');
    assert.equal(G.side, side);
    assert.equal(G.enemy, enemy);
    assert.equal(G.day, 1);
    assert.deepEqual(G.P.res, START[side].res);
    assert.ok(G.A.plan);
  }
  // On Hard the AI starts with 20% more of everything before its first build.
  fresh('def', 'hard');
  const spent = G.A.built.length;
  assert.equal(spent, 0, 'seed 1: the AI could not afford its first wish on day 1');
  assert.deepEqual(G.A.res, { wood: 48, stone: 12, iron: 36, gold: 36, men: 12 });
});
