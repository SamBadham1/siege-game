// Saving and loading the campaign. Pure logic: the storage (localStorage in the
// browser, a fake in tests) is passed in, so this runs in Node.
// A save is {"v":1,"g":<campaign>}. Everything read back is checked and copied
// into a fresh object; anything unexpected makes the whole save invalid.
import { RES, SITES, DIFF, CATALOG, AI_PLANS, DAYS, TRADE_RES } from '../core/config.js';
import { WALL_CHOICES, emptyLayout } from './world.js';
import { crewCap } from './campaign.js';

export const SAVE_KEY = 'harrowmere.campaign';
export const SAVE_VERSION = 1;

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isCount = v => Number.isInteger(v) && v >= 0;
function need(ok, what){ if(!ok) throw new Error(`bad save: ${what}`); }

/** A map of names to whole numbers >= 0, where every name passes `okKey`. */
function counts(o, okKey, what){
  need(isObj(o), what);
  const out = {};
  for(const [k, v] of Object.entries(o)){ need(okKey(k) && isCount(v), `${what}.${k}`); out[k] = v; }
  return out;
}

function readSide(S, side, isAI){
  need(isObj(S) && S.side === side, `${side} side`);
  const ids = new Set(CATALOG[side].map(i => i.id)), isItem = k => ids.has(k);
  const res = {};
  for(const r of RES){ need(isCount(S.res && S.res[r]), `${side}.res.${r}`); res[r] = S.res[r]; }
  const owned = counts(S.owned, isItem, `${side}.owned`);
  for(const it of CATALOG[side]) need((owned[it.id] || 0) <= it.max, `${side}.owned.${it.id} over max`);
  const workers = {};
  for(const s of SITES){ need(isCount(S.workers && S.workers[s.id]), `${side}.workers.${s.id}`); workers[s.id] = S.workers[s.id]; }
  const out = {side, res, owned, workers,
    today: counts(S.today, isItem, `${side}.today`),
    trades: counts(S.trades ?? {}, k => { const [a, b] = k.split('>'); return TRADE_RES.includes(a) && TRADE_RES.includes(b) && a !== b; }, `${side}.trades`),
    wi: S.wi, stuck: S.stuck, plan: S.plan, built: S.built, layout: emptyLayout()};
  need(SITES.reduce((n, s) => n + workers[s.id], 0) <= crewCap(out), `${side}.workers over crew cap`);
  need(isCount(S.wi) && isCount(S.stuck), `${side}.wi/stuck`);
  need(isAI ? Object.hasOwn(AI_PLANS[side], S.plan) : S.plan === null, `${side}.plan`);
  need(Array.isArray(S.built) && S.built.every(isItem), `${side}.built`);
  out.built = [...S.built];
  const L = S.layout ?? emptyLayout();
  need(isObj(L), `${side}.layout`);
  need(Array.isArray(L.towers ?? []) && (L.towers ?? []).every(isCount), `${side}.layout.towers`);
  for(const k of ['spears', 'target']) need(L[k] == null || WALL_CHOICES.includes(L[k]), `${side}.layout.${k}`);
  out.layout = {towers: [...(L.towers ?? [])], spears: L.spears ?? null, target: L.target ?? null};
  return out;
}

/** The campaign as save text. */
export function serialize(g){ return JSON.stringify({v: SAVE_VERSION, g}); }

/** A campaign from save text. Throws an Error saying what was wrong if it is not a valid save. */
export function deserialize(text){
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('bad save: not JSON'); }
  need(isObj(data) && data.v === SAVE_VERSION, 'version');
  const g = data.g;
  need(isObj(g) && (g.side === 'def' || g.side === 'att'), 'side');
  need(g.enemy === (g.side === 'def' ? 'att' : 'def'), 'enemy');
  need(Object.hasOwn(DIFF, g.diff), 'difficulty');
  need(Number.isInteger(g.day) && g.day >= 1 && g.day <= DAYS + 1, 'day');
  need(g.final === (g.day > DAYS), 'final');
  need(g.id === undefined || (typeof g.id === 'string' && g.id.length <= 64), 'id');
  need(Array.isArray(g.log) && g.log.every(l => typeof l === 'string'), 'log');
  const out = {side: g.side, enemy: g.enemy, diff: g.diff, day: g.day, final: g.final,
    P: readSide(g.P, g.side, false), A: readSide(g.A, g.enemy, true), log: [...g.log]};
  if(g.id !== undefined) out.id = g.id;
  return out;
}

/** Save the campaign. Returns false if the storage refused (full, blocked, missing). */
export function writeSave(storage, g){
  try { storage.setItem(SAVE_KEY, serialize(g)); return true; } catch { return false; }
}

/**
 * Read the saved campaign: null if there is none (or storage cannot be read),
 * {g} if it loads, or {error} if it is broken, in which case it is deleted.
 */
export function readSave(storage){
  let text;
  try { text = storage.getItem(SAVE_KEY); } catch { return null; }
  if(text == null) return null;
  try { return {g: deserialize(text)}; }
  catch(e){ clearSave(storage); return {error: e.message}; }
}

export function clearSave(storage){ try { storage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ } }
