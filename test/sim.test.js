// Battle-logic regression test. The fixture holds results recorded from the
// original single-file game (legacy/siege-3d.html, window.__siege.simulate),
// so any change to the rules or the AI shows up here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulate } from '../src/game/headless.js';

const golden = JSON.parse(readFileSync(new URL('./fixtures/original-results.json', import.meta.url)));

function runAll(){
  const out = [];
  for(let s=1; s<=60; s++) out.push(simulate(s));
  for(const d of ['walls','towers','garrison']) for(const a of ['bombard','assault','swarm']) out.push(simulate(1000, {defPlan:d, attPlan:a, attMult:1.3}));
  return out;
}

test('simulated sieges match the original game exactly', () => {
  const out = runAll();
  assert.equal(out.length, golden.length);
  out.forEach((r, i) => assert.deepEqual(r, golden[i], `simulation ${i} differs`));
});

test('simulations are deterministic for a seed', () => {
  assert.deepEqual(simulate(7), simulate(7));
});

test('both sides can win', () => {
  const winners = new Set(golden.map(r => r.winner));
  assert.ok(winners.has('att') && winners.has('def'));
});
