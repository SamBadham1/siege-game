// Small shared helpers. `rnd` is a live binding: setRng() swaps the random
// source so the AI, the battle and the previews can be replayed from a seed.
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export let rnd = Math.random;
export function setRng(fn){ rnd = fn || Math.random; }
/** Run fn with a seeded random source, then restore the previous one. */
export function withSeed(seed, fn){ const r0 = rnd; rnd = mulberry32(seed); try { return fn(); } finally { rnd = r0; } }
export const $ = s => document.querySelector(s);
export const clamp = (v,a,b) => v<a?a:v>b?b:v;
export const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
export const TAU = Math.PI*2;
export const pick = arr => arr[Math.floor(rnd()*arr.length)];
