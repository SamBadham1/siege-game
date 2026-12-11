// Balance report: many headless AI-vs-AI games, run in parallel worker threads.
//   npm run balance                 200 seeds
//   npm run balance -- --seeds 400  more seeds, narrower uncertainty
// Prints the attacker win rate at Normal against the target (exit code 1 if
// outside it), win rates for every plan matchup, and the effect of difficulty.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { simulate } from '../src/game/headless.js';

export const TARGET = { lo: 0.45, hi: 0.55 }; // attacker win rate, AI vs AI at Normal (Q3, 2026-12-12)
const DEF_PLANS = ['walls', 'towers', 'garrison'], ATT_PLANS = ['bombard', 'assault', 'swarm'];

function tasksFor(N) {
  const G = Math.max(20, Math.round(N / 3)), H = Math.max(20, Math.round(N / 2));
  const tasks = [];
  const add = (tag, seed, opts) => tasks.push({ i: tasks.length, tag, seed, opts });
  for (let s = 1; s <= N; s++) add('main', s, {});
  for (const d of DEF_PLANS) for (const a of ATT_PLANS) for (let s = 1; s <= G; s++) add(`grid:${d}:${a}`, s, { defPlan: d, attPlan: a });
  for (const ai of ['att', 'def']) for (const level of ['easy', 'hard']) for (let s = 1; s <= H; s++) add(`diff:${ai}:${level}`, s, { diff: { ai, level } });
  return { tasks, G, H };
}

function run(tasks) {
  const n = Math.min(availableParallelism(), 16), chunks = Array.from({ length: n }, () => []);
  tasks.forEach((t, k) => chunks[k % n].push(t));
  return Promise.all(chunks.filter(c => c.length).map(chunk => new Promise((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: chunk });
    w.once('message', ok); w.once('error', fail);
  }))).then(parts => { const out = []; for (const p of parts) for (const r of p) out[r.i] = r; return { out, workers: n }; });
}

const pct = (k, n) => (n ? (100 * k / n).toFixed(1).padStart(5) + '%' : '    -');
/** 95% Wilson interval for k wins in n games, as "lo–hi%". */
function ci(k, n) {
  const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return `${(100 * (c - h)).toFixed(0)}–${(100 * (c + h)).toFixed(0)}%`;
}

async function main() {
  const arg = process.argv.indexOf('--seeds'), N = arg > 0 ? parseInt(process.argv[arg + 1], 10) : 200;
  if (!(N > 0)) { console.error('usage: npm run balance -- --seeds <n>'); process.exit(2); }
  const t0 = Date.now(), { tasks, G, H } = tasksFor(N), { out, workers } = await run(tasks);
  const by = {};
  tasks.forEach((t, k) => { (by[t.tag] ??= []).push(out[k]); });
  const attWins = rs => rs.filter(r => r.winner === 'att').length;

  const main = by.main, k = attWins(main), rate = k / main.length, ok = rate >= TARGET.lo && rate <= TARGET.hi;
  console.log(`Balance report: ${tasks.length} games on ${workers} workers, ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
  console.log(`Normal, AI vs AI (seeds 1–${N}, random plans)`);
  console.log(`  attacker wins ${k}/${main.length} =${pct(k, main.length)}  (95% range ${ci(k, main.length)})  target ${Math.round(TARGET.lo * 100)}–${Math.round(TARGET.hi * 100)}%  ${ok ? 'OK' : 'OUTSIDE TARGET'}`);
  const planRate = (key, val) => { const rs = main.filter(r => r[key] === val); return `${val} ${pct(attWins(rs), rs.length)} (${rs.length})`; };
  console.log(`  by attacker plan: ${ATT_PLANS.map(a => planRate('att', a)).join(' · ')}`);
  console.log(`  by defender plan: ${DEF_PLANS.map(d => planRate('def', d)).join(' · ')}\n`);

  console.log(`Attacker win % for each plan matchup (seeds 1–${G} each)`);
  console.log(`  ${'defender \\ attacker'.padEnd(20)}${ATT_PLANS.map(a => a.padStart(10)).join('')}`);
  for (const d of DEF_PLANS) console.log(`  ${d.padEnd(20)}${ATT_PLANS.map(a => pct(attWins(by[`grid:${d}:${a}`]), G).padStart(10)).join('')}`);
  const colAvg = a => { const rs = DEF_PLANS.flatMap(d => by[`grid:${d}:${a}`]); return pct(attWins(rs), rs.length); };
  console.log(`  ${'all defender plans'.padEnd(20)}${ATT_PLANS.map(a => colAvg(a).padStart(10)).join('')}\n`);

  console.log(`Difficulty: one side plays as the AI opponent of a player game (seeds 1–${H})`);
  const row = (ai, label, win) => {
    const cell = lvl => { const rs = lvl === 'normal' ? main.slice(0, H) : by[`diff:${ai}:${lvl}`]; const w = rs.filter(r => r.winner === win).length; return pct(w, rs.length).padStart(9); };
    console.log(`  ${label.padEnd(34)}${['easy', 'normal', 'hard'].map(cell).join('')}`);
  };
  console.log(`  ${''.padEnd(34)}${['Easy', 'Normal', 'Hard'].map(s => s.padStart(9)).join('')}`);
  row('att', 'AI attacks: attacker win %', 'att');
  row('def', 'AI defends: defender win %', 'def');
  process.exit(ok ? 0 : 1);
}

// Entry point last, so every helper above is defined before it runs.
if (!isMainThread) {
  parentPort.postMessage(workerData.map(t => { const r = simulate(t.seed, t.opts); return { i: t.i, winner: r.winner, def: r.def, att: r.att }; }));
} else {
  await main();
}
