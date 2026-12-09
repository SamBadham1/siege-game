// Orbit camera around a ground target: turn (theta), tilt (phi), distance (r)
// and pan (tx, tz), with eased moves between preset views.
import { clamp } from '../core/util.js';
import { WX, KEEP } from '../core/config.js';
import { G } from '../core/state.js';
import { R, X3 } from './context.js';

export const cam = {theta:-1.15, phi:0.92, r:950, tx:140, tz:0};
let camGoal = null, viewIdx = 0;
const VIEWS_ATT = [
  {theta:-1.15, phi:0.92, r:950, tx:120, tz:0},
  {theta:-1.45, phi:1.12, r:380, tx:X3(WX)-10, tz:0},
  {theta:-0.6, phi:1.02, r:520, tx:X3(500), tz:60},
  {theta:0, phi:0.08, r:1150, tx:0, tz:0},
];
const VIEWS_DEF = [
  {theta:1.95, phi:0.95, r:950, tx:80, tz:0},
  {theta:-1.55, phi:1.1, r:400, tx:X3(WX)-10, tz:0},
  {theta:2.4, phi:1.05, r:430, tx:X3(KEEP.x), tz:0},
  {theta:0, phi:0.08, r:1150, tx:0, tz:0},
];
const views = () => G && G.side==='def' ? VIEWS_DEF : VIEWS_ATT;

export function applyCam(){
  const r = cam.r*R.fit, sp = Math.sin(cam.phi);
  R.camera.position.set(cam.tx + r*sp*Math.sin(cam.theta), r*Math.cos(cam.phi), cam.tz + r*sp*Math.cos(cam.theta));
  R.camera.lookAt(cam.tx, 0, cam.tz);
}
export function stepCam(dt){
  if(!camGoal) return;
  const k = Math.min(1, dt*3.5);
  let dth = camGoal.theta - cam.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
  cam.theta += dth*k; cam.phi += (camGoal.phi-cam.phi)*k; cam.r += (camGoal.r-cam.r)*k; cam.tx += (camGoal.tx-cam.tx)*k; cam.tz += (camGoal.tz-cam.tz)*k;
  if(Math.abs(dth)<0.002 && Math.abs(camGoal.r-cam.r)<1 && Math.abs(camGoal.tx-cam.tx)<0.5 && Math.abs(camGoal.phi-cam.phi)<0.002) camGoal = null;
}
export function setView(i, instant){
  const vs = views(); viewIdx = (i+vs.length)%vs.length; const v = vs[viewIdx];
  if(instant){ Object.assign(cam, v); camGoal = null; } else camGoal = {...v};
}
export const nextView = () => setView(viewIdx+1);
export function orbit(dx, dy){ camGoal = null; cam.theta -= dx*0.006; cam.phi = clamp(cam.phi - dy*0.005, 0.06, 1.38); }
export function zoom(f){ camGoal = null; cam.r = clamp(cam.r*f, 160, 2200); }
export function pan(dx, dy){
  camGoal = null;
  const s = cam.r*R.fit*0.0016;
  const fx = -Math.sin(cam.theta), fz = -Math.cos(cam.theta);
  const rx = Math.cos(cam.theta), rz = -Math.sin(cam.theta);
  cam.tx = clamp(cam.tx - (rx*dx - fx*dy)*s, -900, 800); cam.tz = clamp(cam.tz - (rz*dx - fz*dy)*s, -700, 700);
}
