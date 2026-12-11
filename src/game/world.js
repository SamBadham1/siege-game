// The siege field: wall geometry helpers and building the world from what
// each side owns. Rules unchanged from the original game.
import { UNITS, SIEGE_SECS, W, H, WX, NY, SY, CLIFF, KEEP, GATE_C, TOWER_SLOTS, TOWER_HP, TOWER_CD, TIER_MULT } from '../core/config.js';
import { rnd, clamp } from '../core/util.js';
import { WD } from '../core/state.js';

let UID = 1;
export const inside = p => p.x > WX && p.y > NY && p.y < SY;
export function inMoat(p){
  if(p.x < WX-44 || p.y < NY-44 || p.y > SY+44) return false;
  if(p.x <= WX-10) return true;
  return (p.y >= NY-44 && p.y <= NY-10) || (p.y >= SY+10 && p.y <= SY+44);
}
export function segMid(s){ const c=(s.lo+s.hi)/2; return s.wall==='w' ? {x:WX,y:c} : {x:c,y:s.wall==='n'?NY:SY}; }
export function nearestOnSeg(s,p){ return s.wall==='w' ? {x:WX,y:clamp(p.y,s.lo,s.hi)} : {x:clamp(p.x,s.lo,s.hi), y:s.wall==='n'?NY:SY}; }
export function outward(wall){ return wall==='w'?{x:-1,y:0}:wall==='n'?{x:0,y:-1}:{x:0,y:1}; }
export function dockPoint(s){ const m=segMid(s), o=outward(s.wall); return {x:m.x+o.x*17, y:m.y+o.y*17}; }
export function alive(t){ return t && (t.kind ? t.hp>0 : !t.dead); }
export function gateSeg(){ return WD.segs.find(s=>s.gate); }

// ---- layout: where a side's works go (chosen on the planning screen) ----
/** West-wall segments the spearmen can hold and the attacker can assault (the gate, w2, is separate). */
export const WALL_CHOICES = ['w0','w1','w3','w4'];
export function emptyLayout(){ return {towers:[], spears:null, target:null}; }
/**
 * The tower slots (indices into TOWER_SLOTS) for a side's towers, in build order.
 * Valid choices in S.layout.towers come first; any towers without a valid
 * choice take the lowest free slots, which is the original fixed order.
 */
export function towerSlots(S){
  const n = Math.min(S.owned.tower||0, TOWER_SLOTS.length), out = [];
  for(const i of (S.layout && S.layout.towers) || []){
    if(out.length>=n) break;
    if(Number.isInteger(i) && i>=0 && i<TOWER_SLOTS.length && !out.includes(i)) out.push(i);
  }
  for(let i=0; out.length<n; i++) if(!out.includes(i)) out.push(i);
  return out;
}
const wallChoice = (S, key) => { const v = S.layout && S.layout[key]; return WALL_CHOICES.includes(v) ? v : null; };

export function mkUnit(team,type,x,y){
  const s = UNITS[type];
  return {id:UID++, team, type, x, y, hp:s.hp, max:s.hp, cd:rnd()*s.cd, think:rnd()*0.3, mode:'auto',
    ang: team==='att'?0:Math.PI, target:null, goal:null, order:null, sel:false, hitT:0, fireT:0, dead:false};
}

export function buildWorld(D, A){
  UID = 1;
  const w = {t:0, limit:SIEGE_SECS, units:[], proj:[], parts:[], decals:[], segs:[], towers:[], oil:[],
    moat:!!D.owned.moat, mantlets:A.owned.mantlet||0, tier:D.owned.wall||0, capture:0, over:false,
    stats:{att:{start:0,lost:0}, def:{start:0,lost:0}}, works:{breaches:0,towers:0}, focus:null};
  const segHp = 420*TIER_MULT[w.tier];
  const wy = [NY,262,354,446,538,SY];
  for(let i=0;i<5;i++){ const gate=i===2, hp=gate?650+300*(D.owned.gate||0):segHp; w.segs.push({kind:'seg', id:'w'+i, wall:'w', lo:wy[i], hi:wy[i+1], gate, hp, max:hp, dock:null}); }
  const xs = [WX, 865, 970, 1075, CLIFF];
  for(const wall of ['n','s']) for(let i=0;i<4;i++) w.segs.push({kind:'seg', id:wall+i, wall, lo:xs[i], hi:xs[i+1], gate:false, hp:segHp, max:segHp, dock:null});
  // The random roll is always made, so a chosen target leaves later random draws unchanged.
  const roll = rnd(), target = wallChoice(A,'target');
  w.focus = target ? w.segs.find(s=>s.id===target) : w.segs[roll<0.5?1:3];
  for(const i of towerSlots(D)){ const s=TOWER_SLOTS[i]; w.towers.push({kind:'tower', slot:i, x:s.x, y:s.y, hp:TOWER_HP, max:TOWER_HP, cd:rnd()*TOWER_CD}); }
  for(let i=0;i<(D.owned.oil||0);i++) w.oil.push({charges:3, cd:1+i*2.5});

  const slots = [];
  for(let i=0;i<16;i++) slots.push({x:WX+14, y:NY+18+i*(SY-NY-36)/15});
  for(let i=0;i<7;i++){ slots.push({x:WX+40+i*55, y:NY+14}); slots.push({x:WX+40+i*55, y:SY-14}); }
  const add = (team,type,x,y,extra) => { const u=mkUnit(team,type,x,y); Object.assign(u,extra||{}); w.units.push(u); w.stats[team].start++; return u; };
  for(let i=0;i<(D.owned.archer||0);i++){ const s=slots[i%slots.length]; add('def','archer',s.x+(i>=slots.length?6:0),s.y,{slot:{x:s.x,y:s.y}}); }
  const spearSeg = wallChoice(D,'spears'), spearY = spearSeg ? segMid(w.segs.find(s=>s.id===spearSeg)).y : GATE_C;
  for(let i=0;i<(D.owned.spear||0);i++){ const x=WX+38+Math.floor(i/6)*14, y=spearY+((i%6)-2.5)*14; add('def','spear',x,y,{post:{x,y}}); }
  for(let i=0;i<(D.owned.maa||0);i++){ const x=KEEP.x-95-Math.floor(i/6)*15, y=KEEP.y+((i%6)-2.5)*15; add('def','maa',x,y,{post:{x,y}}); }
  for(let i=0;i<(A.owned.inf||0);i++) add('att','inf',255-Math.floor(i/10)*14, 400+((i%10)-4.5)*14);
  for(let i=0;i<(A.owned.archer||0);i++) add('att','archer',300-Math.floor(i/10)*12, 400+((i%10)-4.5)*15);
  for(let i=0;i<(A.owned.sapper||0);i++) add('att','sapper',240-Math.floor(i/5)*13, 240+(i%5)*14);
  const eY = [400,350,450];
  for(let i=0;i<(A.owned.ram||0);i++) add('att','ram',380,eY[i]);
  const tY = [300,500,220];
  for(let i=0;i<(A.owned.stower||0);i++) add('att','stower',360,tY[i]);
  const cY = [190,610,140,660];
  for(let i=0;i<(A.owned.catapult||0);i++) add('att','catapult',330,cY[i]);
  const bY = [260,540];
  for(let i=0;i<(A.owned.treb||0);i++) add('att','treb',230,bY[i]);
  return w;
}

