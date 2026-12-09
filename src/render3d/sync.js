// Per-frame sync: copies the simulation state into the 3D scene (units,
// wall and tower damage, projectiles, particles, ground decals, order marks).
import * as THREE from 'three';
import { UNITS, CAPTURE_SECS, KEEP } from '../core/config.js';
import { WD, marks } from '../core/state.js';
import { clamp, dist, TAU } from '../core/util.js';
import { segMid } from '../game/world.js';
import { R, M, X3, Z3, shared } from './context.js';
import { makeUnit3D, updateUnit3D, bar, barSeen } from './units3d.js';

const dm3 = new THREE.Object3D(), v3 = new THREE.Vector3(), seen = new Set();
function colorOf(c){
  let col = R.colCache.get(c);
  if(!col){ const m = c.match(/^#([0-9a-f]{6})/i); col = new THREE.Color(m ? parseInt(m[1],16) : 0x888888); R.colCache.set(c,col); }
  return col;
}
function nearestUnitId(p, team){
  let best=null, bd=1e9;
  for(const u of WD.units){ if(u.team!==team) continue; const d=Math.abs(u.x-p.x)+Math.abs(u.y-p.y); if(d<bd){bd=d;best=u;} }
  return best && bd<6 ? best.id : -1;
}

export function syncWorld(dt){
  const w = WD, S = R.scene;
  R.time += dt;
  barSeen.clear();
  // units
  seen.clear();
  for(const u of w.units){
    let o = R.units.get(u.id);
    if(!o){ o = makeUnit3D(u); R.units.set(u.id, o); }
    seen.add(u.id); updateUnit3D(o, u, dt);
  }
  for(const [id,o] of R.units) if(!seen.has(id)){ R.units.delete(id); o.die = 0; o.ring.visible=false; R.dying.push(o); }
  for(let i=R.dying.length-1;i>=0;i--){
    const o = R.dying[i]; o.die += dt;
    const k = Math.min(1, o.die*3);
    if(o.engine){ o.tip.rotation.z = k*0.35; o.root.position.y = -Math.max(0,o.die-0.4)*6; }
    else { o.tip.rotation.z = k*1.45; o.root.position.y = o.y - Math.max(0,o.die-1.2)*5; }
    if(o.die > (o.engine?3:2.2)){ S.remove(o.root); R.dying.splice(i,1); }
  }
  // walls
  for(const [s, v] of R.segs){
    const broken = s.hp<=0;
    if(s.hp < v.lastHp){ v.shake = 0.18; v.lastHp = s.hp; }
    for(const m of v.solid) m.visible = !broken;
    v.rubble.visible = broken;
    const f = s.hp/s.max;
    v.mat.color.copy(v.base).multiplyScalar(0.55+0.45*f);
    if(v.shake>0){ v.shake -= dt; const a = v.shake*6; v.g.position.set(v.cx+(Math.random()-.5)*a, 0, v.cz+(Math.random()-.5)*a); } else v.g.position.set(v.cx,0,v.cz);
    if(!broken && f<1){ const m=segMid(s); bar('s'+s.id, X3(m.x), (s.gate?R.wh+10:R.wh)+14, Z3(m.y), 30, f); }
  }
  for(const [t, v] of R.towers){
    const broken = t.hp<=0;
    if(t.hp < v.lastHp){ v.shake = 0.18; v.lastHp = t.hp; }
    for(const m of v.parts) m.visible = !broken;
    v.rubble.visible = broken;
    v.mat.color.copy(v.base).multiplyScalar(0.55+0.45*t.hp/t.max);
    if(!broken && t.hp<t.max) bar('t'+t.x+'_'+t.y, X3(t.x), R.towerH+26, Z3(t.y), 26, t.hp/t.max);
  }
  // keep flag and capture ring
  const cap = w.capture/CAPTURE_SECS;
  R.flag.material.color.copy(cap>0.5 ? M.att.color : M.def.color);
  R.flag.rotation.y = Math.sin(R.time*2.6)*0.28; R.flag.scale.y = 1+Math.sin(R.time*5)*0.04;
  const capQ = Math.round(cap*72);
  if(capQ !== R.capShown){
    if(R.capRing){ S.remove(R.capRing); R.capRing.geometry.dispose(); R.capRing=null; }
    if(capQ>0){ R.capRing = new THREE.Mesh(new THREE.RingGeometry(KEEP.r-3.5,KEEP.r+3.5,72,1,Math.PI/2,-capQ/72*TAU), M.ringCap); R.capRing.rotation.x=-Math.PI/2; R.capRing.position.set(X3(KEEP.x),0.9,Z3(KEEP.y)); S.add(R.capRing); }
    R.capShown = capQ;
  }
  // projectiles
  let na = 0, ns = 0;
  for(const p of w.proj){
    if(p.kind==='arrow'){
      if(na >= 800) continue;
      if(p._d0===undefined){
        p._d0 = Math.max(20, dist(p, p.t));
        const tw = w.towers.find(t=>Math.abs(t.x-p.x)<2 && Math.abs(t.y-p.y)<2);
        if(tw) p._h0 = R.towerH+6;
        else { const src = R.units.get(nearestUnitId(p, p.team)); p._h0 = (src ? src.y : 0) + 9; }
      }
      const to = R.units.get(p.t.id), h1 = (to ? to.y : 0) + 7;
      const d = dist(p, p.t), f = clamp(1 - d/p._d0, 0, 1), arc = p._d0*0.12;
      const h = p._h0 + (h1-p._h0)*f + Math.sin(f*Math.PI)*arc;
      const f2 = Math.min(1, f+0.03), h2 = p._h0 + (h1-p._h0)*f2 + Math.sin(f2*Math.PI)*arc;
      const ax = X3(p.x), az = Z3(p.y), a = Math.atan2(p.t.y-p.y, p.t.x-p.x);
      dm3.position.set(ax, h, az);
      v3.set(ax + Math.cos(a)*p._d0*0.03, h2, az + Math.sin(a)*p._d0*0.03);
      dm3.scale.set(1,1,1); dm3.lookAt(v3); dm3.updateMatrix();
      R.arrows.setMatrixAt(na++, dm3.matrix);
    } else {
      if(ns >= 80) continue;
      const f = p.t/p.dur, x = p.x0+(p.to.x-p.x0)*f, y = p.y0+(p.to.y-p.y0)*f;
      const h0 = p.big ? 30 : 14, hh = h0*(1-f) + 3*f + Math.sin(Math.PI*f)*Math.min(220, p.dur*110);
      dm3.position.set(X3(x), hh, Z3(y)); dm3.rotation.set(R.time*4, R.time*3, 0); dm3.scale.setScalar(p.big?5:3.6); dm3.updateMatrix();
      R.stones.setMatrixAt(ns++, dm3.matrix);
    }
  }
  R.arrows.count = na; R.arrows.instanceMatrix.needsUpdate = true;
  R.stones.count = ns; R.stones.instanceMatrix.needsUpdate = true;
  // particles
  const pos = R.points.geometry.attributes.position, col = R.points.geometry.attributes.color;
  let np = 0;
  for(const q of w.parts){
    if(np >= R.NP) break;
    const c = colorOf(q.c), k = Math.max(0, q.life/q.max);
    pos.setXYZ(np, X3(q.x), q.h===undefined?2:q.h, Z3(q.y));
    col.setXYZ(np, c.r*k + 0.18*(1-k), c.g*k + 0.16*(1-k), c.b*k + 0.14*(1-k));
    np++;
  }
  R.points.geometry.setDrawRange(0, np);
  if(np){ pos.clearUpdateRanges(); pos.addUpdateRange(0, np*3); col.clearUpdateRanges(); col.addUpdateRange(0, np*3); pos.needsUpdate = true; col.needsUpdate = true; }
  // scorch marks and blood painted onto the ground texture
  let newDecal = false;
  for(let i=w.decals.length-1;i>=0;i--){ const d=w.decals[i]; if(R.decalsDrawn.has(d)) break; R.decalsDrawn.add(d); const g=R.gctx; g.fillStyle=d.c; g.beginPath(); g.arc(d.x,d.y,d.r,0,TAU); g.fill(); newDecal = true; }
  if(newDecal && R.texDirty<=0) R.texDirty = 1;
  // re-upload the ground at most a few times a second (it is a large texture)
  if(R.texDirty>0){ R.texDirty -= dt; if(R.texDirty<0.75){ R.groundTex.needsUpdate = true; R.texDirty = 0; } }
  // order marks
  for(const m of marks) if(!R.marks.has(m)){ const r=new THREE.Mesh(R.markGeo || (R.markGeo = shared(new THREE.RingGeometry(4,5.5,28))), new THREE.MeshBasicMaterial({color:new THREE.Color(m.c), transparent:true, depthWrite:false})); r.material.userData.own=true; r.rotation.x=-Math.PI/2; r.position.set(X3(m.x),1,Z3(m.y)); S.add(r); R.marks.set(m,r); }
  for(const [m,r] of R.marks){ if(m.life<=0 || !marks.includes(m)){ S.remove(r); r.material.dispose(); R.marks.delete(m); continue; } const f=m.life/0.6; r.scale.setScalar(1+2.5*(1-f)); r.material.opacity=f; }
  // bars not touched this frame
  for(const [k,b] of R.bars){ if(!barSeen.has(k)){ if(k[0]==='u' && !R.units.has(+k.slice(1))){ R.scene.remove(b.g); b.fm.dispose(); R.bars.delete(k); } else b.g.visible=false; } }
  // ambience
  R.fire.scale.y = 1 + Math.sin(R.time*13)*0.2 + Math.sin(R.time*7.3)*0.1;
  R.sea.position.y = -26 + Math.sin(R.time*0.8)*0.4;
}
