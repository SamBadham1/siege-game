// The 3D battlefield: renderer setup, the render step, adaptive quality for
// slower devices, and WebGL context-loss handling.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
import { R, LOW, initMaterials } from './context.js';
import { buildScene } from './scene.js';
import { syncWorld } from './sync.js';
import { stepCam, applyCam, cam, setView } from './camera.js';

export { R } from './context.js';
export { cam, setView, nextView, orbit, zoom, pan } from './camera.js';
export { groundAt, toScreen, unitAtScreen, structAtScreen } from './picking.js';

const MAX_DPR = LOW ? 1.5 : 2;

/** Create the renderer on `canvas`. Returns false if WebGL is unavailable. */
export function init3D(canvas, {onContextLost, onContextRestored}={}){
  if(R.ready) return true;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas, antialias:!LOW || (devicePixelRatio||1)<2, powerPreference:'high-performance'}); }
  catch(e){ console.error(e); return false; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  initMaterials();
  Object.assign(R, {ready:true, renderer, camera:new THREE.PerspectiveCamera(40,1,4,9000), ray:new THREE.Raycaster(), fit:1, w:0, h:0, time:0, scene:null,
    quality:0, perf:{avg:1/60, t:0, cool:0}, sizeDirty:true});
  applyQuality();
  new ResizeObserver(()=>{ R.sizeDirty = true; }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e=>{ e.preventDefault(); R.lost = true; onContextLost && onContextLost(); });
  canvas.addEventListener('webglcontextrestored', ()=>{ R.lost = false; onContextRestored && onContextRestored(); });
  return true;
}

/** Quality tiers: 0 full, 1 lower resolution, 2 lower resolution and no shadows. */
function applyQuality(){
  const dpr = devicePixelRatio || 1;
  R.renderer.setPixelRatio(R.quality>=1 ? 1 : Math.min(MAX_DPR, dpr));
  if(R.sun) R.sun.castShadow = R.quality < 2;
  R.sizeDirty = true;
}
/** Step quality down when the frame rate stays low. Never steps back up, to avoid flicker. */
function watchPerf(dt){
  const p = R.perf;
  if(dt<=0 || document.hidden) return;
  p.avg += (dt - p.avg)*0.05; p.t += dt;
  if(p.cool>0){ p.cool -= dt; return; }
  if(p.t > 4 && p.avg > 1/34 && R.quality < 2){
    R.quality++; applyQuality(); p.cool = 4; p.avg = 1/60;
    console.info(`[siege] low frame rate, quality tier ${R.quality}`);
  }
}

/** Build the scene for a new battle and warm up its shaders. */
export function startScene(world){
  buildScene(world);
  setView(0, true); R.sizeDirty = true; R.perf.t = 0; R.perf.avg = 1/60;
  if(R.sun) R.sun.castShadow = R.quality < 2;
  resize(); applyCam();
  R.renderer.compile(R.scene, R.camera);
}

function resize(){
  const c = R.renderer.domElement, cw = c.clientWidth, ch = c.clientHeight;
  if(!cw || !ch) return false;
  if(R.sizeDirty || cw!==R.w || ch!==R.h){
    R.w=cw; R.h=ch; R.renderer.setSize(cw,ch,false); R.camera.aspect=cw/ch; R.camera.updateProjectionMatrix(); R.fit = clamp(1.55/(cw/ch), 1, 2.4);
    R.sizeDirty = false;
  }
  return true;
}

export function render3D(dt){
  if(!R.scene || R.lost) return;
  if(R.sizeDirty && !resize()) return;
  watchPerf(dt);
  stepCam(dt); applyCam();
  const cd = cam.r*R.fit; R.scene.fog.near = cd*0.9+500; R.scene.fog.far = cd*2.2+2400;
  syncWorld(dt);
  R.renderer.render(R.scene, R.camera);
}

/** Debug: draw calls and GPU memory for the last frame. */
export function renderStats(){
  if(!R.ready) return null;
  const {render, memory} = R.renderer.info;
  return {calls:render.calls, triangles:render.triangles, geometries:memory.geometries, textures:memory.textures, quality:R.quality};
}
