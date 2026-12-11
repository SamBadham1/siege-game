// Battle-logic regression test. The fixture holds the results of 69 seeded
// AI-vs-AI games under the current rules, so any change to the rules or the AI
// shows up here. Until Step 4 these matched the original single-file game
// (legacy/siege-3d.html); regenerate with `npm run fixture` only on purpose,
// and log the decision in docs/PROGRESS.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulate } from '../src/game/headless.js';
import { runAll, FIXTURE } from './fixture-runs.js';

const golden = JSON.parse(readFileSync(FIXTURE));

test('simulated sieges match the recorded results exactly', () => {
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
