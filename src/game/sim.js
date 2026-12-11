// Battle simulation: unit AI, movement through walls and breaches, combat,
// towers, boiling oil and the win conditions. Runs at a fixed 30 Hz step and
// has no DOM or Three.js dependency, so it also runs headless (see test/).
import { UNITS, CAPTURE_SECS, W, H, WX, NY, SY, CLIFF, KEEP, GATE_C, TOWER_RANGE, TOWER_DMG, TOWER_CD } from '../core/config.js';
import { rnd, clamp, dist, TAU } from '../core/util.js';
import { WD } from '../core/state.js';
import { inside, inMoat, segMid, nearestOnSeg, outward, dockPoint, alive, gateSeg } from './world.js';

/** Entry points through the walls (breaches and docked siege towers), per team. Rebuilt every step. */
export const ents = {att:[], def:[]};

/** UI callbacks. The simulation never touches the DOM itself. */
export const hooks = {
  toast(msg){},
  finish(winner, reason){},
  /** A battle event worth hearing, at field position (x, y). Never draws random numbers. */
  sound(name, x, y){},
};
const toast = msg => { if(!WD.headless) hooks.toast(msg); };
const sfx = (name, x, y) => { if(!WD.headless) hooks.sound(name, x, y); };
function finish(winner, reason){
  WD.over = true; WD.winner = winner; WD.reason = reason;
  if(!WD.headless) hooks.finish(winner, reason);
}

export function computeEntries(team){
  const out = [];
  for(const s of WD.segs){
    let c=null, span=0;
    if(s.hp<=0){ c=(s.lo+s.hi)/2; span=(s.hi-s.lo)/2 - 4; }
    else if(team==='att' && s.dock && !s.dock.dead){ c=s.dockC; span=14; }
    if(c===null) continue;
    let o,i;
    if(s.wall==='w'){ o={x:WX-24,y:c}; i={x:WX+24,y:c}; }
    else if(s.wall==='n'){ o={x:c,y:NY-24}; i={x:c,y:NY+24}; }
    else { o={x:c,y:SY+24}; i={x:c,y:SY-24}; }
    out.push({seg:s, c, span, o, i});
  }
  return out;
}
function wallCrossing(a,b){
  if((a.x<=WX)!==(b.x<=WX) && b.x!==a.x){ const t=(WX-a.x)/(b.x-a.x), y=a.y+(b.y-a.y)*t; if(y>NY && y<SY) return {wall:'w', c:y}; }
  if((a.y<=NY)!==(b.y<=NY) && b.y!==a.y){ const t=(NY-a.y)/(b.y-a.y), x=a.x+(b.x-a.x)*t; if(x>WX) return {wall:'n', c:x}; }
  if((a.y>=SY)!==(b.y>=SY) && b.y!==a.y){ const t=(SY-a.y)/(b.y-a.y), x=a.x+(b.x-a.x)*t; if(x>WX) return {wall:'s', c:x}; }
  return null;
}
function canCross(a,b,team){
  const cr = wallCrossing(a,b); if(!cr) return false;
  for(const e of ents[team]) if(e.seg.wall===cr.wall && Math.abs(cr.c-e.c)<=e.span) return true;
  return false;
}
function nearGap(u,e){
  if(e.seg.wall==='w') return Math.abs(u.x-WX)<27 && Math.abs(u.y-e.c)<e.span;
  const y = e.seg.wall==='n'?NY:SY; return Math.abs(u.y-y)<27 && Math.abs(u.x-e.c)<e.span;
}
function wallApproach(u,p){
  if(!inside(u)){
    if(u.y < NY && u.x > WX-20) return {x:clamp(p.x,WX+8,CLIFF-8), y:NY-14};
    if(u.y > SY && u.x > WX-20) return {x:clamp(p.x,WX+8,CLIFF-8), y:SY+14};
    return {x:WX-14, y:clamp(p.y,NY+8,SY-8)};
  }
  const dW=p.x<WX?WX-p.x:1e9, dN=p.y<NY?NY-p.y:1e9, dS=p.y>SY?p.y-SY:1e9, m=Math.min(dW,dN,dS);
  if(m===dW) return {x:WX+14, y:clamp(p.y,NY+8,SY-8)};
  if(m===dN) return {x:clamp(p.x,WX+8,CLIFF-8), y:NY+14};
  return {x:clamp(p.x,WX+8,CLIFF-8), y:SY-14};
}
function tryPlace(u,nx,ny){
  nx = clamp(nx, 6, W-6); ny = clamp(ny, 6, H-6);
  if(nx > CLIFF-6 && ny > NY-30 && ny < SY+30) nx = CLIFF-6;
  const np = {x:nx,y:ny};
  if(inside(u)!==inside(np) && !canCross(u,np,u.team)) return false;
  u.x = nx; u.y = ny; return true;
}
function moveTo(u,p,dt){
  let g = p;
  const ui = inside(u);
  if(ui !== inside(p)){
    let best=null, bd=1e9;
    for(const e of ents[u.team]){ const near=ui?e.i:e.o; const d=dist(u,near)+dist(near,p); if(d<bd){bd=d;best=e;} }
    if(best) g = nearGap(u,best) ? (ui?best.o:best.i) : (ui?best.i:best.o);
    else g = wallApproach(u,p);
  }
  const dx=g.x-u.x, dy=g.y-u.y, d=Math.hypot(dx,dy);
  if(d<0.5) return;
  const s = UNITS[u.type];
  let sp = s.speed; if(WD.moat && inMoat(u)) sp *= s.engine?0.3:0.5;
  const st = Math.min(d, sp*dt);
  const nx=u.x+dx/d*st, ny=u.y+dy/d*st;
  u.ang = Math.atan2(dy,dx);
  if(!tryPlace(u,nx,ny)){ if(!tryPlace(u,nx,u.y)) tryPlace(u,u.x,ny); }
}

export function onWallWalk(u){ return u.team==='def' && inside(u) && (u.x<WX+30 || u.y<NY+30 || u.y>SY-30); }
export function effRange(u){ const s=UNITS[u.type]; return s.range + (s.ranged && onWallWalk(u) ? 35 : 0); }
export function canHitUnits(u){ const s=UNITS[u.type]; return !(u.type==='ram' || u.type==='stower'); }
function acquire(u, radius){
  const s = UNITS[u.type], melee = !s.ranged && !s.artillery, ui = inside(u);
  let best=null, bs=1e9;
  for(const o of WD.units){
    if(o.dead || o.team===u.team) continue;
    if(melee && inside(o)!==ui) continue;
    const d = dist(u,o) - UNITS[o.type].r;
    if(d > radius) continue;
    let score = d;
    if(s.ranged && UNITS[o.type].engine) score += 400;
    if(s.artillery && !UNITS[o.type].engine) score += 0;
    if(score < bs){ bs=score; best=o; }
  }
  return best;
}
function structPoint(st,u){
  if(st.kind==='seg'){ const p=nearestOnSeg(st,u), o=outward(st.wall), k=inside(u)?-8:8; return {x:p.x+o.x*k, y:p.y+o.y*k}; }
  const a = Math.atan2(u.y-st.y, u.x-st.x); return {x:st.x+Math.cos(a)*20, y:st.y+Math.sin(a)*20};
}
function artyAim(st,u){
  if(st.kind==='seg'){ const p=nearestOnSeg(st,u); if(st.wall==='w') p.y=clamp(p.y,st.lo+10,st.hi-10); else p.x=clamp(p.x,st.lo+10,st.hi-10); return p; }
  return {x:st.x, y:st.y};
}
function pickArtyTarget(u){
  if(u.target && u.target.kind && u.target.hp>0) return u.target;
  const towers = WD.towers.filter(t=>t.hp>0);
  const breached = WD.segs.some(s=>s.hp<=0);
  let focus = WD.focus && WD.focus.hp>0 ? WD.focus : null;
  if(!focus && !breached){
    let bd=1e9; for(const s of WD.segs) if(s.wall==='w' && !s.gate && s.hp>0){ const d=dist(segMid(s),segMid(WD.focus)); if(d<bd){bd=d;focus=s;} }
    if(focus) WD.focus = focus;
  }
  let best=null, bd=1e9;
  if(focus){ for(const t of towers){ const d=dist(t,segMid(focus)); if(d<200 && d<bd){bd=d;best=t;} } if(best) return best; return focus; }
  for(const t of towers){ const d=dist(t,u); if(d<bd){bd=d;best=t;} }
  if(best) return best;
  for(const s of WD.segs) if(s.hp>0 && s.wall==='w'){ const d=dist(segMid(s),u); if(d<bd){bd=d;best=s;} }
  return best;
}
function pickDockSeg(u){
  const claimed = s => WD.units.some(o=>o!==u && !o.dead && o.type==='stower' && o.dockSeg===s);
  let best=null, bd=1e9;
  for(const pass of [0,1]){
    for(const s of WD.segs){
      if(s.hp<=0 || s.gate || claimed(s)) continue;
      if(pass===0 && s.wall!=='w') continue;
      const d = dist(u,dockPoint(s)); if(d<bd){bd=d;best=s;}
    }
    if(best) return best;
  }
  return null;
}
function pickWallTarget(u, preferGate){
  const g = gateSeg();
  if(preferGate && g.hp>0) return g;
  let best=null, bd=1e9;
  for(const s of WD.segs){ if(s.hp<=0 || (s.gate && !preferGate)) continue; const d=dist(nearestOnSeg(s,u),u) + (s===WD.focus?-80:0); if(d<bd){bd=d;best=s;} }
  return best;
}
function keepSpot(u){ if(!u.kp) u.kp={x:KEEP.x-20+rnd()*40, y:KEEP.y-30+rnd()*60}; return u.kp; }

export function setHold(u){ u.mode='hold'; u.holdPt={x:u.x,y:u.y}; u.order=null; u.target=null; u.goal=null; }

function decide(u){
  const s = UNITS[u.type];
  if(u.type==='stower' && u.docked){ u.goal=null; u.target=null; return; }
  switch(u.mode){
    case 'move': u.target=null; u.goal=u.order; if(dist(u,u.order)<7) setHold(u); return;
    case 'attack': if(!alive(u.order)) { setHold(u); return; } u.target=u.order; u.goal=null; return;
    case 'dock': u.dockSeg=u.order; u.goal=dockPoint(u.order); u.target=null; if(u.order.hp<=0) setHold(u); return;
    case 'amove': {
      const t = canHitUnits(u) ? acquire(u, s.ranged||s.artillery ? effRange(u) : 90) : null;
      u.target=t; u.goal=u.order; if(!t && dist(u,u.order)<8) setHold(u); return;
    }
    case 'hold': {
      let t = null;
      if(s.artillery){ t = acquire(u,s.range); if(!t){ let bd=1e9; for(const st of [...WD.towers,...WD.segs]) if(st.hp>0){ const d=dist(u,artyAim(st,u)); if(d<=s.range && d<bd){bd=d;t=st;} } } }
      else if(u.type==='ram'){ const g=gateSeg(); if(g.hp>0 && dist(u,structPoint(g,u))<40) t=g; }
      else if(canHitUnits(u)){ t = acquire(u, s.ranged ? effRange(u) : 45); if(t && !s.ranged && dist(t,u.holdPt)>90) t=null; }
      u.target=t; u.goal = (!t && dist(u,u.holdPt)>8) ? u.holdPt : null; return;
    }
  }
  if(u.team==='att') autoAtt(u, s); else autoDef(u, s);
}
function autoAtt(u, s){
  u.goal = null;
  switch(u.type){
    case 'catapult': case 'treb': {
      u.target = pickArtyTarget(u);
      if(!u.target) u.target = acquire(u, s.range);
      return;
    }
    case 'ram': { const g=gateSeg(); u.target = g.hp>0 ? g : null; return; }
    case 'stower': {
      if(!u.dockSeg || u.dockSeg.hp<=0) u.dockSeg = pickDockSeg(u);
      u.target=null; u.goal = u.dockSeg ? dockPoint(u.dockSeg) : null; return;
    }
    case 'sapper': {
      const t = acquire(u,40); if(t){ u.target=t; return; }
      if(ents.att.length && WD.segs.filter(x=>x.hp<=0).length>=2){ u.target=null; u.goal=keepSpot(u); return; }
      u.target = pickWallTarget(u,false); return;
    }
    case 'archer': {
      if(!WD.assault){ u.target = acquire(u, s.range*0.6); u.goal = {x:500, y:clamp(u.y,NY+30,SY-30)}; return; }
      const t = acquire(u, effRange(u)); if(t){ u.target=t; return; }
      u.target=null;
      u.goal = ents.att.length ? keepSpot(u) : {x:WX-165, y:clamp(u.y,NY+30,SY-30)};
      return;
    }
    default: {
      const t = acquire(u,80); if(t){ u.target=t; return; }
      u.target = null;
      if(WD.assault && ents.att.length){ u.goal = keepSpot(u); return; }
      if(WD.assault){ u.target = pickWallTarget(u,true); return; }
      u.goal = {x:470, y:clamp(u.y,NY+20,SY-20)};
    }
  }
}
function autoDef(u, s){
  if(u.type==='archer'){
    const t = acquire(u, effRange(u)); u.target=t;
    u.goal = t ? null : (u.slot||u.post);
    return;
  }
  const near = acquire(u,70); if(near){ u.target=near; u.goal=null; return; }
  let inv=null, bd=1e9;
  for(const o of WD.units) if(!o.dead && o.team==='att' && inside(o) && !UNITS[o.type].engine){ const d=dist(o,u); if(d<bd){bd=d;inv=o;} }
  const reach = u.type==='maa' ? 320 : 520;
  if(inv && bd<reach){ u.target=inv; u.goal=null; return; }
  u.target=null;
  const es = ents.att;
  if(es.length && (u.type==='spear' || u.id%2===0)){ const e=es[u.id%es.length]; u.goal={x:e.i.x+((u.id*7)%15)-7, y:e.i.y+((u.id*11)%15)-7}; return; }
  u.goal = u.post;
}

function hurt(u, dmg, kind){
  if(u.dead) return;
  const s = UNITS[u.type];
  if(kind==='arrow'){
    if(s.arrowResist) dmg *= 1-s.arrowResist;
    if(u.team==='att') dmg *= 1-0.1*WD.mantlets;
    if(onWallWalk(u)) dmg *= 0.5;
  }
  if(kind==='melee' && s.armor) dmg *= 1-s.armor;
  u.hp -= dmg; u.hitT = 0.12;
  if(u.hp <= 0){
    u.dead = true; WD.stats[u.team].lost++;
    burst(u.x,u.y, s.engine?'#6b4a2c':'#7a1f17', s.engine?14:6, s.engine?60:30);
    WD.decals.push({x:u.x,y:u.y,r:s.engine?10:3.5,c:s.engine?'rgba(40,28,16,.75)':'rgba(70,18,12,.55)'});
    if(WD.decals.length>400) WD.decals.shift();
    if(u.type==='stower' && u.docked && u.dockSeg){ u.dockSeg.dock=null; toast('A siege tower has burned.'); }
  }
}
function hurtStruct(st, dmg){
  if(st.hp<=0) return;
  st.hp -= dmg;
  if(st.hp <= 0){
    st.hp = 0;
    if(st.kind==='seg'){ WD.works.breaches++; toast(st.gate ? 'The gate has been smashed open!' : `The ${({w:'west',n:'north',s:'south'})[st.wall]} wall is breached!`); const m=segMid(st); burst(m.x,m.y,'#9a917f',22,70); sfx(st.gate?'gate':'breach', m.x, m.y); }
    else { WD.works.towers++; toast('A tower has fallen.'); burst(st.x,st.y,'#9a917f',22,70); sfx('collapse', st.x, st.y); }
  }
}
function fireArrow(src, tgt, dmg, team){ WD.proj.push({kind:'arrow', x:src.x, y:src.y, t:tgt, dmg, team}); }
function fireStone(u, p){
  const s = UNITS[u.type], sc = u.type==='treb'?16:12;
  const to = {x:p.x+(rnd()-0.5)*2*sc, y:p.y+(rnd()-0.5)*2*sc};
  const d = dist(u,to);
  WD.proj.push({kind:'stone', x0:u.x, y0:u.y, to, t:0, dur:Math.max(0.6,d/260), dmg:s.dmg, sdmg:s.sdmg, splash:s.splash, team:u.team, big:u.type==='treb'});
}
function impact(p){
  let bs=null, bd=1e9;
  for(const s of WD.segs) if(s.hp>0){ const d=dist(nearestOnSeg(s,p.to),p.to); if(d<bd){bd=d;bs=s;} }
  if(bs && bd < p.splash*0.7) hurtStruct(bs, p.sdmg);
  for(const t of WD.towers) if(t.hp>0 && dist(t,p.to) < p.splash*0.5+17) hurtStruct(t, p.sdmg);
  for(const u of WD.units) if(!u.dead && u.team!==p.team && dist(u,p.to) < p.splash) hurt(u, p.dmg, 'stone');
  burst(p.to.x, p.to.y, '#a59a82', p.big?14:9, 45);
  sfx(p.big?'bigImpact':'impact', p.to.x, p.to.y);
  WD.decals.push({x:p.to.x,y:p.to.y,r:p.big?7:5,c:'rgba(60,48,32,.35)'});
}
function attack(u, t, tp){
  const s = UNITS[u.type];
  u.ang = Math.atan2(tp.y-u.y, tp.x-u.x);
  if(u.cd > 0) return;
  if(s.artillery){ if(s.minRange && dist(u,tp)<s.minRange) return; fireStone(u, tp); u.cd=s.cd; u.fireT=0.7; return; }
  if(s.ranged){ if(t.kind) return; fireArrow(u, t, s.dmg, u.team); u.cd=s.cd*(0.9+rnd()*0.2); u.fireT=0.3; return; }
  if(t.kind){
    const dmg = u.type==='ram' ? (t.gate ? s.gateDmg : s.wall) : s.wall;
    if(!dmg){ u.target=null; return; }
    hurtStruct(t, dmg); u.cd=s.cd; u.fireT=0.35;
    if(u.type==='ram'){ burst(tp.x,tp.y,'#8a6a44',5,40); sfx('ram', tp.x, tp.y); }
    return;
  }
  let dmg = s.dmg; if(s.vsEngine && UNITS[t.type].engine) dmg *= s.vsEngine;
  if(u.team==='def' && inside(u)) dmg *= 1.1;
  hurt(t, dmg, 'melee'); u.cd = s.cd*(0.9+rnd()*0.2); u.fireT=0.2;
}

function stepUnit(u, dt){
  const s = UNITS[u.type];
  u.cd -= dt; u.think -= dt; if(u.hitT>0) u.hitT-=dt; if(u.fireT>0) u.fireT-=dt;
  if(u.think <= 0){ u.think = 0.3 + rnd()*0.1; decide(u); }
  if(u.type==='stower'){
    if(u.docked) return;
    if(u.dockSeg && u.dockSeg.hp>0 && dist(u,dockPoint(u.dockSeg)) < 5){
      u.docked = true; u.dockSeg.dock = u; u.dockSeg.dockC = (u.dockSeg.lo+u.dockSeg.hi)/2;
      const dp = dockPoint(u.dockSeg); u.x=dp.x; u.y=dp.y; u.ang=Math.atan2(-outward(u.dockSeg.wall).y,-outward(u.dockSeg.wall).x);
      toast('A siege tower has reached the wall!'); return;
    }
  }
  let t = u.target;
  if(t && !alive(t)){ u.target = t = null; }
  if(t){
    let tp, reach;
    if(t.kind){ tp = s.artillery ? artyAim(t,u) : structPoint(t,u); reach = (s.artillery ? s.range : s.range+4); }
    else { tp = t; reach = effRange(u) + UNITS[t.type].r + (s.ranged||s.artillery ? 0 : s.r); }
    const d = dist(u,tp);
    if(d <= reach && !(t.kind && !s.artillery && inside(u)!==inside(tp))){ attack(u,t,tp); return; }
    if(s.artillery && t.kind) { moveTo(u, tp, dt); return; }
    moveTo(u, tp, dt); return;
  }
  if(u.goal && dist(u,u.goal) > 3) moveTo(u, u.goal, dt);
}

function separate(){
  const us = WD.units, n = us.length;
  for(let i=0;i<n;i++){
    const a = us[i]; if(a.dead) continue;
    const sa = UNITS[a.type];
    for(let j=i+1;j<n;j++){
      const b = us[j]; if(b.dead) continue;
      const sb = UNITS[b.type];
      if(!!sa.engine !== !!sb.engine) continue;
      const dx=b.x-a.x, dy=b.y-a.y, R=sa.r+sb.r;
      if(Math.abs(dx)>R || Math.abs(dy)>R) continue;
      const d2 = dx*dx+dy*dy; if(d2>=R*R) continue;
      const d = Math.sqrt(d2)||0.01, ov=(R-d)*0.5, nx=dx/d||1, ny=dy/d;
      const fa = a.docked?0:(b.docked?2:1), fb = b.docked?0:(a.docked?2:1);
      if(fa) tryPlace(a, a.x-nx*ov*fa*0.8, a.y-ny*ov*fa*0.8);
      if(fb) tryPlace(b, b.x+nx*ov*fb*0.8, b.y+ny*ov*fb*0.8);
    }
  }
}

export function step(dt){
  const w = WD;
  w.t += dt;
  ents.att = computeEntries('att'); ents.def = computeEntries('def');
  if(!w.assault){
    const n = ents.att.length;
    const engines = w.units.some(o=>o.team==='att' && (o.type==='ram'||o.type==='stower'||UNITS[o.type].artillery));
    const broken = w.segs.some(s=>s.hp<=0);
    if((n>=2 && broken) || n>=3 || (n>=1 && w.t>90) || w.t>140 || !engines){ w.assault = true; if(w.playerTeam==='def') toast('The enemy is storming the walls!'); }
  }
  for(const u of w.units) if(!u.dead) stepUnit(u, dt);
  separate();
  for(const t of w.towers){
    if(t.hp<=0) continue; t.cd -= dt; if(t.cd>0) continue;
    let best=null, bs=1e9;
    for(const u of w.units){ if(u.dead||u.team!=='att') continue; const d=dist(u,t); if(d>TOWER_RANGE) continue; const sc=d+(UNITS[u.type].engine?300:0); if(sc<bs){bs=sc;best=u;} }
    if(best){ fireArrow(t, best, TOWER_DMG, 'def'); t.cd = TOWER_CD; } else t.cd = 0.3;
  }
  const gp = {x:WX-22, y:GATE_C};
  for(const o of w.oil){
    o.cd -= dt; if(o.charges<=0 || o.cd>0) continue;
    const vic = w.units.filter(u=>!u.dead && u.team==='att' && dist(u,gp)<70);
    if(vic.length>=3 || vic.some(v=>UNITS[v.type].engine)){
      for(const v of vic) hurt(v, 45, 'oil');
      o.charges--; o.cd = 7; burst(gp.x-10, gp.y, '#d08a2a', 24, 50, 24); burst(gp.x-10, gp.y, '#2b2014', 12, 30, 24); sfx('oil', gp.x, gp.y);
      toast(o.charges ? 'Boiling oil poured on the gate!' : 'Boiling oil poured. That cauldron is empty.');
    } else o.cd = 0.3;
  }
  for(let i=w.proj.length-1;i>=0;i--){
    const p = w.proj[i];
    if(p.kind==='arrow'){
      if(p.t.dead){ w.proj.splice(i,1); continue; }
      const dx=p.t.x-p.x, dy=p.t.y-p.y, d=Math.hypot(dx,dy), sp=420*dt;
      if(d<=sp+3){ hurt(p.t, p.dmg, 'arrow'); w.proj.splice(i,1); continue; }
      p.x += dx/d*sp; p.y += dy/d*sp; p.a = Math.atan2(dy,dx);
    } else {
      p.t += dt; if(p.t >= p.dur){ impact(p); w.proj.splice(i,1); }
    }
  }
  for(let i=w.parts.length-1;i>=0;i--){ const q=w.parts[i]; q.life-=dt; if(q.life<=0){ w.parts.splice(i,1); continue; } q.x+=q.vx*dt; q.y+=q.vy*dt; q.vx*=0.92; q.vy*=0.92; if(q.h!==undefined){ q.h+=q.vh*dt; q.vh-=110*dt; if(q.h<0.6){q.h=0.6;q.vh=0;} } }
  if(w.units.some(u=>u.dead)) w.units = w.units.filter(u=>!u.dead);
  let a=0, d=0;
  for(const u of w.units) if(dist(u,KEEP) < KEEP.r){ if(u.team==='def') d++; else if(!UNITS[u.type].engine) a++; }
  if(a && !d) w.capture += dt; else if(!a) w.capture = Math.max(0, w.capture - dt*0.5);
  w.contested = a>0 && d>0;
  const attFoot = w.units.filter(u=>u.team==='att' && !UNITS[u.type].engine).length;
  if(w.capture >= CAPTURE_SECS) finish('att', 'capture');
  else if(attFoot === 0) finish('def', 'routed');
  else if(w.t >= w.limit) finish('def', 'time');
}
// particles: the 2D maps ignore height; the 3D field uses h/vh (h0 lifts oil to the gate top)
export function burst(x,y,c,n,sp,h0){
  if(WD.headless) return;
  for(let i=0;i<n;i++){ const a=rnd()*TAU, v=sp*(0.3+rnd()); WD.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:0.4+rnd()*0.5,max:0.9,c,s:1.5+rnd()*2,h:(h0||2)+Math.random()*5,vh:15+Math.random()*sp*0.9}); }
}
