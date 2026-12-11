// Unit tests for Step 4: hiring crews, site upgrades and the market exchange
// (src/game/campaign.js), and the AI using them.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { SITES, DAYS, MAX_CREWS } from '../src/core/config.js';
import { mulberry32, setRng } from '../src/core/util.js';
import { G, setG } from '../src/core/state.js';
import {
  newSide, gather, siteYield, crewCap, crewsUsed, aiAssign, startCampaign, endDay,
  assignCrew, buyItem, undoItem, tradeLot, trade, undoTrade,
} from '../src/game/campaign.js';

const EMPTY = { wood: 0, stone: 0, iron: 0, gold: 0, men: 0 };
const site = id => SITES.find(s => s.id === id);
const fresh = (side = 'def', diff = 'normal') => startCampaign(side, diff);
const rich = () => { G.P.res = { wood: 500, stone: 500, iron: 500, gold: 500, men: 50 }; };

beforeEach(() => setRng(mulberry32(1)));
afterEach(() => { setG(null); setRng(Math.random); });

// ---- hiring crews ----
test('hire: each crew costs more than the last, and the cap stops at eight', () => {
  fresh('def'); G.P.res = { ...EMPTY, gold: 125, men: 9 };
  assert.equal(crewCap(G.P), 5);
  assert.equal(buyItem('crew'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, gold: 100, men: 7 });
  assert.equal(buyItem('crew'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, gold: 60, men: 4 });
  assert.equal(buyItem('crew'), true);
  assert.deepEqual(G.P.res, EMPTY);
  assert.equal(crewCap(G.P), MAX_CREWS);
  rich();
  assert.equal(buyItem('crew'), false, 'no fourth hire');
  assert.equal(crewCap(G.P), 8);
});

test('hire: a hired crew can be put to work, and works tonight', () => {
  fresh('def'); rich();
  assert.equal(assignCrew('forest', 1), false, 'five crews already busy');
  buyItem('crew');
  assert.equal(assignCrew('forest', 1), true);
  assert.equal(crewsUsed(G.P), 6);
  const wood = G.P.res.wood;
  endDay();
  assert.equal(G.P.res.wood, wood + 20);
});

test('hire: undoing a hire refunds it and takes a crew off the busiest site', () => {
  fresh('def'); rich();
  const res = { ...G.P.res };
  buyItem('crew');
  assignCrew('quarry', 1);
  assert.equal(undoItem('crew'), true);
  assert.deepEqual(G.P.res, res);
  assert.equal(crewCap(G.P), 5);
  assert.equal(crewsUsed(G.P), 5);
  assert.equal(G.P.workers.quarry, 1);
});

test('hire: an idle hired crew is undone without touching the sites', () => {
  fresh('def'); rich();
  buyItem('crew');
  const workers = { ...G.P.workers };
  undoItem('crew');
  assert.deepEqual(G.P.workers, workers);
});

// ---- site upgrades ----
test('upgrades: +50% on the site, on top of the side bonus, rounded per crew', () => {
  const up = (id, item) => ({ [item]: 1 });
  assert.equal(siteYield('def', site('forest'), 1, up('forest', 'sawmill')), 15);
  assert.equal(siteYield('def', site('quarry'), 1, up('quarry', 'dquarry')), 18);
  assert.equal(siteYield('att', site('forest'), 1, up('forest', 'sawmill')), 23);  // 10 x 1.5 x 1.5 = 22.5
  assert.equal(siteYield('att', site('village'), 1, up('village', 'muster')), 5);   // 2 x 1.5 x 1.5 = 4.5
  assert.equal(siteYield('def', site('mine'), 1, up('mine', 'shaft')), 8);          // 5 x 1.5 = 7.5
  assert.equal(siteYield('def', site('market'), 1, up('market', 'tpost')), 12);
  assert.equal(siteYield('def', site('forest'), 1, { dquarry: 1 }), 10, 'another site\'s upgrade does nothing here');
});

test('upgrades: gather uses what the side owns', () => {
  const S = newSide('def'); S.res = { ...EMPTY };
  S.owned.sawmill = 1;
  S.workers = { forest: 2, quarry: 0, mine: 0, market: 0, village: 0 };
  assert.deepEqual(gather(S), { wood: 30 });
});

test('upgrades: one of each, built from the stores', () => {
  fresh('def'); G.P.res = { ...EMPTY, stone: 15, iron: 10 };
  assert.equal(buyItem('sawmill'), true);
  assert.deepEqual(G.P.res, EMPTY);
  rich();
  assert.equal(buyItem('sawmill'), false);
});

test('economy: nothing to hire or upgrade on the siege day, but troops can still be raised', () => {
  fresh('def');
  for (let d = 1; d <= DAYS; d++) endDay();
  assert.equal(G.final, true);
  rich();
  assert.equal(buyItem('crew'), false);
  assert.equal(buyItem('sawmill'), false);
  assert.equal(buyItem('archer'), true);
});

// ---- market exchange ----
test('tradeLot: two crew-days given for one crew-day got, at base yields', () => {
  assert.deepEqual(tradeLot('wood', 'iron'), { give: { wood: 20 }, get: { iron: 5 } });
  assert.deepEqual(tradeLot('iron', 'stone'), { give: { iron: 10 }, get: { stone: 8 } });
  assert.deepEqual(tradeLot('gold', 'wood'), { give: { gold: 16 }, get: { wood: 10 } });
});

test('tradeLot: men cannot be traded, and a resource cannot be traded for itself', () => {
  assert.equal(tradeLot('men', 'gold'), null);
  assert.equal(tradeLot('gold', 'men'), null);
  assert.equal(tradeLot('wood', 'wood'), null);
  assert.equal(tradeLot('wood', 'silk'), null);
});

test('trade: swaps one lot, and refuses when the stores are short', () => {
  fresh('def'); G.P.res = { ...EMPTY, wood: 39 };
  assert.equal(trade('wood', 'iron'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, wood: 19, iron: 5 });
  assert.equal(trade('wood', 'iron'), false);
  assert.deepEqual(G.P.res, { ...EMPTY, wood: 19, iron: 5 });
  assert.equal(trade('men', 'iron'), false);
});

test('undoTrade: reverses one of today\'s trades in full', () => {
  fresh('def'); G.P.res = { ...EMPTY, wood: 40 };
  trade('wood', 'iron'); trade('wood', 'iron');
  assert.equal(undoTrade('wood', 'iron'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, wood: 20, iron: 5 });
  assert.equal(undoTrade('wood', 'iron'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, wood: 40 });
  assert.equal(undoTrade('wood', 'iron'), false, 'nothing left to undo');
});

test('undoTrade: refuses once what the trade brought in has been spent', () => {
  fresh('def'); G.P.res = { ...EMPTY, wood: 20 };
  trade('wood', 'iron');
  G.P.res.iron = 4;
  assert.equal(undoTrade('wood', 'iron'), false);
  assert.deepEqual(G.P.res, { ...EMPTY, iron: 4 });
});

test('trade: yesterday\'s trades cannot be undone, and the market is open on the siege day', () => {
  fresh('def'); G.P.res = { ...EMPTY, wood: 20 };
  trade('wood', 'iron');
  endDay();
  assert.equal(undoTrade('wood', 'iron'), false);
  for (let d = 2; d <= DAYS; d++) endDay();
  assert.equal(G.final, true);
  G.P.res = { ...EMPTY, gold: 16 };
  assert.equal(trade('gold', 'wood'), true);
  assert.deepEqual(G.P.res, { ...EMPTY, wood: 10 });
});

// ---- the AI ----
test('AI: aiAssign puts every crew to work, hired ones included', () => {
  for (const plan of ['walls', 'towers', 'garrison']) {
    const S = newSide('def'); S.plan = plan; S.owned.crew = 2;
    aiAssign(S);
    assert.equal(crewsUsed(S), 7, plan);
  }
});

test('AI: over six days both AI sides hire crews and build an upgrade', () => {
  for (const side of ['def', 'att']) {
    fresh(side);
    for (let d = 1; d <= DAYS; d++) endDay();
    assert.ok((G.A.owned.crew || 0) >= 1, `${G.enemy} AI hired a crew`);
    assert.ok(['sawmill', 'dquarry', 'shaft', 'tpost', 'muster'].some(id => G.A.owned[id]), `${G.enemy} AI built an upgrade`);
  }
});

test('AI: scouts never report the enemy\'s crews or upgrades', () => {
  fresh('att', 'easy'); // on Easy, scouts name every work the enemy finishes
  for (let d = 1; d <= DAYS; d++) endDay();
  assert.ok(G.A.owned.crew >= 1, 'the defender AI did hire');
  const log = G.log.join('\n').toLowerCase();
  for (const name of ['hire a crew', 'sawmill', 'deep quarry', 'mine shaft', 'trading post', 'muster hall']) {
    assert.ok(!log.includes(name), `log mentions ${name}`);
  }
});
