// The AI-vs-AI games recorded in test/fixtures/sim-results.json: seeds 1-60 with
// random plans, then every defender plan against every attacker plan on seed 1000
// with the attacker's gathering boosted 1.3x. Shared by test/sim.test.js and
// scripts/regen-fixture.js so the two can never disagree about what is played.
import { simulate } from '../src/game/headless.js';

export const FIXTURE = new URL('./fixtures/sim-results.json', import.meta.url);

export function runAll(){
  const out = [];
  for(let s=1; s<=60; s++) out.push(simulate(s));
  for(const d of ['walls','towers','garrison']) for(const a of ['bombard','assault','swarm']) out.push(simulate(1000, {defPlan:d, attPlan:a, attMult:1.3}));
  return out;
}
