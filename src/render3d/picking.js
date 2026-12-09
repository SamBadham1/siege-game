// Screen-to-world picking: ground point under the cursor, units near a tap,
// and walls or towers under the cursor (for attack orders).
import * as THREE from 'three';
import { UNITS, W, H } from '../core/config.js';
import { WD } from '../core/state.js';
import { dist } from '../core/util.js';
import { nearestOnSeg } from '../game/world.js';
import { R } from './context.js';

const v3 = new THREE.Vector3(), nd = new THREE.Vector2();
function ndc(sx,sy){ return nd.set(sx/R.w*2-1, -(sy/R.h)*2+1); }
export function groundAt(sx,sy){
  R.ray.setFromCamera(ndc(sx,sy), R.camera);
  const o = R.ray.ray.origin, d = R.ray.ray.direction;
  if(d.y > -1e-4) return null;
  const t = -o.y/d.y; return {x:o.x+d.x*t+W/2, y:o.z+d.z*t+H/2};
}
export function toScreen(x,y,z){ v3.set(x,y,z).project(R.camera); return {x:(v3.x+1)/2*R.w, y:(1-v3.y)/2*R.h, z:v3.z}; }
function pxRadius(p, r){ const d = R.camera.position.distanceTo(p); return r/(d*Math.tan(R.camera.fov*Math.PI/360))*R.h/2; }
/** Nearest unit of `team` drawn under the screen point. `slop` widens the hit area for fingers. */
export function unitAtScreen(sx,sy,team,slop=0){
  let best=null, bd=1e9;
  for(const u of WD.units){
    if(u.team!==team) continue; const o = R.units.get(u.id); if(!o) continue;
    const p = o.root.position, sc = toScreen(p.x, p.y+(o.engine?10:6), p.z); if(sc.z>1) continue;
    const rr = Math.max(14+slop, pxRadius(p, UNITS[u.type].r+4)), d = Math.hypot(sc.x-sx, sc.y-sy);
    if(d<rr && d<bd){ bd=d; best=u; }
  }
  return best;
}
function structAt(p){
  for(const t of WD.towers) if(t.hp>0 && dist(t,p)<20) return t;
  let best=null, bd=1e9;
  for(const s of WD.segs){ if(s.hp<=0) continue; const d=dist(nearestOnSeg(s,p),p); if(d<14 && d<bd){bd=d;best=s;} }
  return best;
}
export function structAtScreen(sx,sy){
  R.ray.setFromCamera(ndc(sx,sy), R.camera);
  const hits = R.ray.intersectObjects(R.pick, false);
  for(const h of hits){ const st = h.object.userData.st; if(st && st.hp>0 && h.object.visible) return st; }
  const p = groundAt(sx,sy); return p ? structAt(p) : null;
}
