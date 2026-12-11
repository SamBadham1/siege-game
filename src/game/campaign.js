// The six-day campaign: gathering, building, and the AI opponent's plans.
// Pure game state; the UI calls these and then re-renders.
import { RES, RES_LABEL, SITES, SIDE_BONUS, DIFF, CATALOG, START, AI_PLANS, AI_FILLER, CREWS, DAYS, TOWER_SLOTS, UPGRADE_MULT, SITE_UPGRADE, TRADE_RES } from '../core/config.js';
import { pick } from '../core/util.js';
import { G, setG } from '../core/state.js';
import { emptyLayout, towerSlots, WALL_CHOICES } from './world.js';

export function newSide(side){
  return {side, res:{...START[side].res}, owned:{...START[side].owned}, workers:{forest:1,quarry:1,mine:1,market:1,village:1}, today:{}, trades:{}, wi:0, stuck:0, plan:null, built:[], layout:emptyLayout()};
}
export function itemOf(side,id){ return CATALOG[side].find(i=>i.id===id); }
export function costOf(item, owned){ const n=owned[item.id]||0; return Array.isArray(item.cost) ? item.cost[n] : item.cost; }
export function canAfford(res,c){ return !!c && RES.every(r=>(res[r]||0) >= (c[r]||0)); }
export function pay(res,c,sign=-1){ for(const r in c) res[r] += sign*c[r]; }
/** Crews a side can put to work: five, plus any hired. */
export function crewCap(S){ return CREWS + (S.owned.crew||0); }
/** One crew's day of work at a site: side bonus, site upgrade (if owned) and any multiplier, rounded. */
export function siteYield(side, site, mult=1, owned=null){
  const up = owned && owned[SITE_UPGRADE[site.id]] ? UPGRADE_MULT : 1;
  return Math.round(site.yield*(SIDE_BONUS[side][site.id]||1)*up*mult);
}
export function gather(S, mult=1){
  const got = {};
  for(const s of SITES){ const n=(S.workers[s.id]||0)*siteYield(S.side,s,mult,S.owned); if(n){ S.res[s.res]+=n; got[s.res]=(got[s.res]||0)+n; } }
  return got;
}
function wishAt(S,k){
  const list = AI_PLANS[S.side][S.plan], i = S.wi + k;
  return i < list.length ? list[i] : AI_FILLER[S.side][(i-list.length) % AI_FILLER[S.side].length];
}
export function aiAssign(S){
  const need = {};
  for(let k=0;k<3;k++){ const it=itemOf(S.side,wishAt(S,k)); const c=costOf(it,S.owned); if(c) for(const r in c) need[r]=(need[r]||0)+c[r]; }
  const w = SITES.map(s=>Math.max(0,(need[s.res]||0)-S.res[s.res]) / siteYield(S.side,s,1,S.owned));
  let tot = w.reduce((a,b)=>a+b,0);
  if(tot<=0){ SITES.forEach(s=>S.workers[s.id]=1); return; }
  const crews = crewCap(S), raw = w.map(x=>x/tot*crews), base = raw.map(Math.floor);
  let left = crews - base.reduce((a,b)=>a+b,0);
  const order = raw.map((x,i)=>[x-base[i],i]).sort((a,b)=>b[0]-a[0]);
  for(let j=0;j<left;j++) base[order[j][1]]++;
  SITES.forEach((s,i)=>S.workers[s.id]=base[i]);
}
export function aiBuild(S, final){
  let guard = 0;
  while(guard++ < 300){
    const id = wishAt(S,0), it = itemOf(S.side,id);
    if((S.owned[id]||0) >= it.max){ S.wi++; continue; }
    const c = costOf(it,S.owned);
    if(canAfford(S.res,c)){ pay(S.res,c); S.owned[id]=(S.owned[id]||0)+1; S.wi++; S.stuck=0; S.built.push(id); continue; }
    if(final){
      const opts = CATALOG[S.side].filter(x=>x.unit && (S.owned[x.id]||0)<x.max && canAfford(S.res,costOf(x,S.owned)));
      if(!opts.length) break;
      const x = pick(opts); pay(S.res,costOf(x,S.owned)); S.owned[x.id]=(S.owned[x.id]||0)+1; S.built.push(x.id);
      continue;
    }
    if(++S.stuck > 2){ S.wi++; S.stuck=0; }
    break;
  }
}

/** On a hard difficulty the AI opponent starts with 20% more of everything. */
export function aiHeadStart(S, diff){
  if(DIFF[diff].ai>1) for(const r of RES) S.res[r] = Math.round(S.res[r]*1.2);
}
export function startCampaign(side, diff){
  const enemy = side==='def'?'att':'def';
  setG({side, enemy, diff, day:1, final:false, P:newSide(side), A:newSide(enemy), log:[]});
  G.A.plan = pick(Object.keys(AI_PLANS[enemy]));
  aiHeadStart(G.A, diff);
  aiBuild(G.A,false);
  G.log.unshift(side==='def'
    ? 'Day 1. Riders bring word: an army six days west, with engines in its baggage train.'
    : 'Day 1. The host breaks camp. Harrowmere lies six days east, behind its timber palisade.');
}
export function endDay(){
  const m = DIFF[G.diff].ai;
  const got = gather(G.P);
  aiAssign(G.A); gather(G.A, m);
  const parts = RES.filter(r=>got[r]).map(r=>`+${got[r]} ${RES_LABEL[r].toLowerCase()}`);
  G.log.unshift(`Day ${G.day}. The crews brought in ${parts.length?parts.join(', '):'nothing'}.`);
  const before = G.A.built.length;
  G.P.today = {}; G.P.trades = {};
  G.day++;
  if(G.day > DAYS){ G.final = true; aiBuild(G.A,true); G.log.unshift(G.side==='def' ? 'Dawn. Their banners are on the ridge. Make your last preparations.' : 'Dawn. Harrowmere is in sight. Make your last preparations.'); }
  else aiBuild(G.A,false);
  rumour(G.A.built.slice(before));
}
function rumour(ids){
  ids = ids.filter(id=>!itemOf(G.enemy,id).eco); // scouts report soldiers and works, not crews and sawmills
  const big = ids.filter(id=>!itemOf(G.enemy,id).unit);
  if(!big.length && ids.length<3) return;
  const d = G.diff;
  if(big.length){
    const it = itemOf(G.enemy, big[0]);
    if(d==='easy') G.log.unshift(`Scouts saw the enemy finish: ${big.map(i=>itemOf(G.enemy,i).name.toLowerCase()).join(', ')}.`);
    else if(G.enemy==='att') G.log.unshift(it.id==='mantlet' ? 'Scouts hear sawing and hammering in the enemy camp.' : 'Scouts report great timbers being dragged into the enemy camp.');
    else G.log.unshift(it.id==='tower'||it.id==='wall' ? 'Scouts see masons at work on the castle.' : 'Smoke and hammering from inside the castle walls.');
  } else G.log.unshift(G.enemy==='att' ? 'More men have joined the enemy host.' : 'More men have been seen on the castle walls.');
}

// ---- player actions on the planning screen ----
const crewsUsed = P => SITES.reduce((a,s)=>a+(P.workers[s.id]||0),0);
export { crewsUsed };
/** Move one work crew on or off a site (d = +1 or -1). */
export function assignCrew(siteId, d){
  const P = G.P;
  if(d>0 && crewsUsed(P)>=crewCap(P)) return false;
  P.workers[siteId] = Math.max(0,(P.workers[siteId]||0)+d); return true;
}
/** Build or recruit one of an item, paying from the stores. */
export function buyItem(id){
  const P = G.P, it = itemOf(G.side,id), n = P.owned[it.id]||0; if(n>=it.max) return false;
  if(it.eco && G.final) return false; // no more gathering once the siege day comes
  const c = costOf(it,P.owned); if(!canAfford(P.res,c)) return false;
  pay(P.res,c); P.owned[it.id]=n+1; P.today[it.id]=(P.today[it.id]||0)+1;
  if(it.id==='tower') P.layout.towers = towerSlots(P); // the new tower takes the lowest free slot
  return true;
}
/** Undo one of an item built today, with a full refund. The last tower built is the one removed. */
export function undoItem(id){
  const P = G.P, it = itemOf(G.side,id); if(!P.today[it.id]) return false;
  P.owned[it.id]--; P.today[it.id]--; pay(P.res, costOf(it,P.owned), 1);
  if(it.id==='tower') P.layout.towers = towerSlots(P);
  if(it.id==='crew') trimCrews(P);
  return true;
}
/** After a hired crew is undone, take one off the busiest site if too many are at work. */
function trimCrews(P){
  while(crewsUsed(P) > crewCap(P)){
    let best = SITES[0].id; for(const s of SITES) if((P.workers[s.id]||0) > (P.workers[best]||0)) best = s.id;
    P.workers[best]--;
  }
}

// ---- market exchange: two crew-days of one resource for one crew-day of another ----
const lot = r => SITES.find(s=>s.res===r).yield;
/** What one trade gives and gets, or null if it is not allowed. */
export function tradeLot(from, to){
  if(from===to || !TRADE_RES.includes(from) || !TRADE_RES.includes(to)) return null;
  return {give:{[from]:2*lot(from)}, get:{[to]:lot(to)}};
}
/** Trade one lot. Open every day, the siege day included. */
export function trade(from, to){
  const P = G.P, t = tradeLot(from,to); if(!t || !canAfford(P.res,t.give)) return false;
  pay(P.res,t.give); pay(P.res,t.get,1);
  const k = from+'>'+to; P.trades[k] = (P.trades[k]||0)+1; return true;
}
/** Undo one of today's trades, if what it brought in has not been spent. */
export function undoTrade(from, to){
  const P = G.P, t = tradeLot(from,to), k = from+'>'+to;
  if(!t || !P.trades[k] || !canAfford(P.res,t.get)) return false;
  pay(P.res,t.get); pay(P.res,t.give,1); P.trades[k]--; return true;
}

// ---- layout choices: free, and open until the siege starts ----
/** Move the player's tower from one slot to a free slot (indices into TOWER_SLOTS). */
export function moveTower(from, to){
  const P = G.P; if(G.side!=='def') return false;
  const slots = towerSlots(P), i = slots.indexOf(from);
  if(i<0 || !Number.isInteger(to) || to<0 || to>=TOWER_SLOTS.length || slots.includes(to)) return false;
  slots[i] = to; P.layout.towers = slots; return true;
}
/** Post the defender's spearmen behind a west-wall segment, or at the gate (null). */
export function setSpearPost(segId){
  if(G.side!=='def' || !(segId===null || WALL_CHOICES.includes(segId))) return false;
  G.P.layout.spears = segId; return true;
}
/** Choose the west-wall segment the attack falls on, or leave it to the captains (null). */
export function setTarget(segId){
  if(G.side!=='att' || !(segId===null || WALL_CHOICES.includes(segId))) return false;
  G.P.layout.target = segId; return true;
}
