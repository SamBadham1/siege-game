// Soldier and siege-engine models, their per-frame animation and health bars.
// Each model is built once per (type, team), merged into one vertex-coloured
// geometry, and shared by every unit of that kind: a soldier is two draw calls
// (body and weapon) instead of six or seven.
import * as THREE from 'three';
import { UNITS, WX, NY, SY } from '../core/config.js';
import { WD } from '../core/state.js';
import { dist } from '../core/util.js';
import { nearestOnSeg, inMoat } from '../game/world.js';
import { onWallWalk } from '../game/sim.js';
import { R, M, GEO, LOW, X3, Z3, bx, mergeColored, shared } from './context.js';

const modelCache = new Map();
/** Build `fill(group)` once, merge it to one coloured geometry, and reuse it. */
function cachedGeo(key, fill){
  let g = modelCache.get(key);
  if(!g){ const tmp = new THREE.Group(); fill(tmp); g = shared(mergeColored(tmp)); modelCache.set(key, g); }
  return g;
}
function unitMesh(geo, cast){ const m = new THREE.Mesh(geo, M.unit); m.castShadow = cast; m.receiveShadow = true; return m; }

function human(u){
  const tm = M[u.team], dk = M[u.team+'Dk'], key = u.type+':'+u.team;
  const root = new THREE.Group(), tip = new THREE.Group(), model = new THREE.Group();
  root.add(tip); tip.add(model);
  const bodyGeo = cachedGeo('body:'+key, g=>{
    g.add(new THREE.Mesh(GEO.body, u.type==='maa' ? M.steel : tm), new THREE.Mesh(GEO.head, M.skin));
    if(u.type!=='archer') g.add(new THREE.Mesh(GEO.helm, M.steel));
    if(u.type==='maa') g.add(bx(1,6,5.6,tm,3.2,6,0));
    if(u.type==='archer') g.add(new THREE.Mesh(GEO.helm, dk));
    if(u.type==='inf') g.add(bx(1,6.5,5,dk,2.6,6,-3.4));
  });
  const body = unitMesh(bodyGeo, !LOW); model.add(body);
  const pivot = new THREE.Group(); pivot.position.set(1.4,7,3.4); model.add(pivot);
  if(u.type==='archer') pivot.position.set(1.6,8,0);
  const weaponGeo = cachedGeo('weapon:'+u.type, g=>{
    switch(u.type){
      case 'inf': case 'maa': g.add(new THREE.Mesh(GEO.sword, M.steel)); break;
      case 'spear': g.add(new THREE.Mesh(GEO.spear, M.woodDk), new THREE.Mesh(GEO.tip, M.steel)); break;
      case 'archer': g.add(new THREE.Mesh(GEO.bow, M.woodDk)); break;
      case 'sapper': { const h=bx(.7,.7,9,M.woodDk,4,0,0); h.rotation.y=Math.PI/2; g.add(h, bx(1.2,6,1.2,M.iron,8.5,0,0)); break; }
    }
  });
  pivot.add(unitMesh(weaponGeo, !LOW));
  const sc = u.type==='maa' ? 1.15 : u.type==='archer' ? 0.95 : 1;
  model.scale.setScalar(sc);
  return {root, tip, model, body, pivot, kind:'human'};
}

function engine(u){
  const tm = M[u.team], root = new THREE.Group(), tip = new THREE.Group(), model = new THREE.Group();
  root.add(tip); tip.add(model);
  const o = {root, tip, model, kind:u.type};
  const key = u.type+':'+u.team;
  const wheels = (g, xs, z, y=3) => { for(const x of xs) for(const s of [-1,1]){ const w=new THREE.Mesh(GEO.wheel,M.woodDk); w.position.set(x,y,s*z); g.add(w); } };
  /** A moving part: a group placed like the original, holding one merged mesh. */
  const part = (k, x, y, z, fill) => { const grp = new THREE.Group(); grp.position.set(x,y,z); grp.add(unitMesh(cachedGeo(k, fill), true)); model.add(grp); return grp; };
  if(u.type==='ram'){
    model.add(unitMesh(cachedGeo(key, g=>{
      g.add(bx(30,8,16,M.wood,0,8,0));
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(10,10,32,3).rotateZ(Math.PI/2), M.woodLt); roof.position.set(0,15,0); roof.scale.set(1,0.7,0.95); g.add(roof);
      g.add(bx(4,9,17,tm,-14,9,0));
      wheels(g, [-10,10], 8.5);
    }), true));
    o.log = part('ram-log', 0,0,0, g=>g.add(bx(34,3.6,3.6,M.woodDk,4,6,0), bx(5,5,5,M.iron,22,6,0)));
  } else if(u.type==='stower'){
    const h = R.wh+18; o.h = h;
    model.add(unitMesh(cachedGeo(key+':'+h, g=>{
      g.add(bx(26,h,26,M.wood,0,h/2,0));
      for(let k=1;k<4;k++) g.add(bx(27,1.4,27,M.woodDk,0,h*k/4,0));
      for(const [x,z] of [[-11,-11],[-11,11],[11,-11],[11,11]]) g.add(bx(4,6,4,M.woodDk,x,h+3,z));
      g.add(bx(.4,9,12,tm,-13.4,h-8,0));
      wheels(g, [-9,9], 13.5, 3);
    }), true));
    o.ramp = part('stower-ramp', 13,R.wh+3,0, g=>g.add(bx(20,1.4,14,M.woodLt,10,0,0)));
    o.ramp.rotation.z = Math.PI/2;
  } else if(u.type==='catapult'){
    model.add(unitMesh(cachedGeo(key, g=>{
      g.add(bx(24,3,14,M.wood,0,5,0));
      for(const s of [-1,1]) g.add(bx(2,11,2,M.woodDk,5,11,s*5.5));
      g.add(bx(2.4,2.4,13,tm,5,16,0));
      wheels(g, [-8,8], 8, 3);
    }), true));
    o.arm = part('catapult-arm', 6,7,0, g=>g.add(bx(20,1.6,1.6,M.woodDk,-10,0,0), bx(4.5,1.5,4.5,M.woodDk,-20,1,0))); o.rest=0; o.fire=-1.35;
  } else {
    model.add(unitMesh(cachedGeo(key, g=>{
      g.add(bx(32,3,20,M.wood,0,3,0));
      for(const s of [-1,1]){ const a=bx(3,34,3,M.woodDk,-4,17,s*8); a.rotation.z=.18; const b=bx(3,34,3,M.woodDk,4,17,s*8); b.rotation.z=-.18; g.add(a,b); }
      g.add(bx(4,5,18,tm,-14,6.5,0));
      wheels(g, [-11,11], 11, 3);
    }), true));
    o.arm = part('treb-arm', 0,32,0, g=>g.add(bx(46,2.2,2.2,M.woodDk,-10,0,0), bx(9,9,9,M.iron,12,-5,0))); o.rest=0.85; o.fire=-1.25;
  }
  return o;
}

const ringGeos = new Map();
export function makeUnit3D(u){
  const s = UNITS[u.type];
  const o = s.engine ? engine(u) : human(u);
  let rg = ringGeos.get(s.r);
  if(!rg){ rg = shared(new THREE.RingGeometry(s.r+2.5, s.r+4.2, 28)); ringGeos.set(s.r, rg); }
  const ring = new THREE.Mesh(rg, M.sel); ring.rotation.x=-Math.PI/2; ring.position.y=0.6; ring.visible=false; o.root.add(ring); o.ring = ring;
  o.px = u.x; o.py = u.y; o.y = 0; o.walk = Math.random()*6; o.team = u.team; o.engine = !!s.engine;
  o.root.position.set(X3(u.x),0,Z3(u.y)); o.root.rotation.y = -u.ang;
  R.scene.add(o.root);
  return o;
}

function nearestSegAlive(u){
  let best=null, bd=1e9;
  for(const s of WD.segs){ const d=dist(nearestOnSeg(s,u),u); if(d<bd){bd=d;best=s;} }
  return best && best.hp>0;
}
function unitHeight(u){
  if(u.team==='def' && u.type==='archer' && onWallWalk(u) && nearestSegAlive(u)){
    const nearW = u.x<WX+30 ? u.x-WX : 99, nearN = u.y-NY, nearS = SY-u.y, m = Math.min(nearW,nearN,nearS);
    if(m < 26) return R.wh-5;
  }
  if(WD.moat && inMoat(u) && !UNITS[u.type].engine) return -3;
  return 0;
}

export function updateUnit3D(o, u, dt){
  const s = UNITS[u.type];
  const hy = unitHeight(u);
  o.y += (hy-o.y)*Math.min(1, dt*8);
  const mv = Math.hypot(u.x-o.px, u.y-o.py); o.px=u.x; o.py=u.y;
  o.root.position.set(X3(u.x), o.y, Z3(u.y));
  let da = -u.ang - o.root.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
  o.root.rotation.y += da*Math.min(1, dt*12);
  o.ring.visible = !!u.sel;
  if(o.kind==='human'){
    if(mv>0.02){ o.walk += mv*0.45; o.model.position.y = Math.abs(Math.sin(o.walk))*1.3; o.model.rotation.z = Math.sin(o.walk)*0.06; }
    else { o.model.position.y *= 0.8; o.model.rotation.z *= 0.8; }
    o.body.material = u.hitT>0 ? M.flash : M.unit;
    const f = u.fireT>0 ? Math.sin((1-u.fireT/0.3)*Math.PI) : 0;
    if(u.type==='spear') o.pivot.position.x = 1.4 + f*4;
    else if(u.type==='archer') o.pivot.rotation.x = f*0.2;
    else o.pivot.rotation.z = -f*1.3 + (u.fireT>0?0:0.25);
  } else {
    if(o.kind==='ram'){
      const f = u.fireT>0 ? Math.sin((u.fireT/0.35)*Math.PI) : 0; o.log.position.x = f*6;
    } else if(o.kind==='stower'){
      const goal = u.docked ? 0 : Math.PI/2; o.ramp.rotation.z += (goal-o.ramp.rotation.z)*Math.min(1,dt*3);
    } else if(o.arm){
      const p = u.fireT>0 ? 1 - u.fireT/0.7 : 0;
      o.arm.rotation.z = o.rest + (o.fire-o.rest)*Math.sin(p*Math.PI);
    }
  }
  if(o.engine && mv>0.02){ o.walk += mv*0.3; o.model.rotation.x = Math.sin(o.walk*2)*0.02; }
  if(u.hp < u.max) bar('u'+u.id, X3(u.x), o.y + (o.engine ? (o.h||24)+8 : 19), Z3(u.y), s.engine? s.r*2 : 12, u.hp/u.max);
}

// ---- health bars: camera-facing quads, created on first damage ----
export const barSeen = new Set();
export function bar(key, x, y, z, wd, f){
  let b = R.bars.get(key);
  if(!b){
    const g = new THREE.Group(), bg = new THREE.Mesh(GEO.plane, M.barBg), fm = new THREE.MeshBasicMaterial({color:0x7fb05a, depthWrite:false}), fg = new THREE.Mesh(GEO.barFg, fm);
    fm.userData.own = true; bg.renderOrder = 10; fg.renderOrder = 11; fg.position.z = 0.05; g.add(bg, fg); R.scene.add(g);
    b = {g, bg, fg, fm}; R.bars.set(key, b);
  }
  barSeen.add(key);
  b.g.visible = true; b.g.position.set(x,y,z); b.g.quaternion.copy(R.camera.quaternion);
  const k = Math.max(1, R.camera.position.distanceTo(b.g.position)/700);
  b.bg.scale.set((wd+1)*k, 2.4*k, 1); b.fg.scale.set(Math.max(0.001,wd*f)*k, 1.4*k, 1); b.fg.position.x = -wd/2*k;
  b.fm.color.setHex(f>.5?0x7fb05a:f>.25?0xd6a83a:0xc8452f);
}
