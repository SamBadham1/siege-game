// Regenerate test/fixtures/sim-results.json from the current rules and AI.
// Run only on purpose (`npm run fixture`) and log the decision in docs/PROGRESS.md.
// Prints attacker win counts for the old and new results so the log can record both.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { runAll, FIXTURE } from '../test/fixture-runs.js';

const attWins = rs => ({ seeds: rs.slice(0, 60).filter(r => r.winner === 'att').length, grid: rs.slice(60).filter(r => r.winner === 'att').length });
const old = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE)) : null;
const out = runAll();
writeFileSync(FIXTURE, JSON.stringify(out));

const fmt = w => `attacker wins ${w.seeds}/60 seeds, ${w.grid}/9 plan grid`;
if (old) console.log(`before: ${fmt(attWins(old))}`);
console.log(`after:  ${fmt(attWins(out))}`);
const changed = old ? out.filter((r, i) => JSON.stringify(r) !== JSON.stringify(old[i])).length : out.length;
console.log(`${changed} of ${out.length} results changed; wrote ${FIXTURE.pathname}`);
