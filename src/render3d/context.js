// Shared 3D state: the renderer bundle (R), shared materials (M) and
// geometries (GEO), coordinate mapping and small mesh helpers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, H } from '../core/config.js';
import { TAU } from '../core/util.js';

/** Phones and tablets: lighter shadows, fewer trees, lower pixel ratio. */
export const LOW = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700;
/** Map the 2D field (x, y) onto the 3D ground plane (x, z), centred on the origin. */
export const X3 = x => x - W/2, Z3 = y => y - H/2;
export const WALL_H = [20,28,32];
export const DONJON = {x:1150, y:400};

/** Renderer, camera, scene and per-battle lookups. Null until init3D() succeeds. */
export const R = { ready:false };

export let M = null, GEO = null;
export function initMaterials(){
  const L = (c,o) => new THREE.MeshLambertMaterial(Object.assign({color:c}, o||{}));
  M = {
    wood:L(0x7a5634), woodDk:L(0x4a321c), woodLt:L(0x8f6a40), stone:L(0x958e80), stoneDk:L(0x6d685f), stoneLt:L(0xa49d8f),
    rubble:L(0x5b5448), iron:L(0x3d3833), steel:L(0x9a9da2), skin:L(0xd9b38c), cloth:L(0xddcfa8), door:L(0x5c3d22),
    att:L(0xb5402f), def:L(0x3a6896), attDk:L(0x5e1a12), defDk:L(0x16314d), flash:L(0xfff2e0),
    leaf:L(0xffffff), trunk:L(0x4a3522), tent:L(0xddcfa8), fire:new THREE.MeshBasicMaterial({color:0xf0a040}),
    // one material for every unit: colours are baked into the merged geometry
    unit:L(0xffffff, {vertexColors:true}),
    water:new THREE.MeshPhongMaterial({color:0x3d6a78, shininess:90, specular:0x6688aa, transparent:true, opacity:.9}),
    sea:new THREE.MeshPhongMaterial({color:0x2d5363, shininess:12, specular:0x1a2a30}),
    cliff:L(0x4a4237), land:L(0x56693b), road:L(0x8a7450),
    arrow:new THREE.MeshBasicMaterial({color:0xefe2c0}), stoneBall:L(0xbdb3a0),
    sel:new THREE.MeshBasicMaterial({color:0xf6e7a8, transparent:true, opacity:.9, depthWrite:false}),
    barBg:new THREE.MeshBasicMaterial({color:0x000000, transparent:true, opacity:.6, depthWrite:false}),
    ringZone:new THREE.MeshBasicMaterial({color:0xf3ead2, transparent:true, opacity:.35, depthWrite:false, side:THREE.DoubleSide}),
    ringCap:new THREE.MeshBasicMaterial({color:0xb5402f, transparent:true, opacity:.95, depthWrite:false, side:THREE.DoubleSide}),
  };
  GEO = {
    box: shared(new THREE.BoxGeometry(1,1,1)),
    body: shared(new THREE.CylinderGeometry(3,3.8,8,8).translate(0,5,0)),
    head: shared(new THREE.SphereGeometry(2.3,10,8).translate(0,11.1,0)),
    helm: shared(new THREE.SphereGeometry(2.6,10,6,0,TAU,0,Math.PI/2).translate(0,11.3,0)),
    sword: shared(new THREE.BoxGeometry(8,0.7,0.9).translate(4,0,0)),
    spear: shared(new THREE.CylinderGeometry(.35,.35,24,5).rotateZ(Math.PI/2).translate(5,0,0)),
    tip: shared(new THREE.ConeGeometry(.9,3,5).rotateZ(-Math.PI/2).translate(18.5,0,0)),
    bow: shared(new THREE.TorusGeometry(4.2,.35,4,14,Math.PI).rotateZ(-Math.PI/2).translate(1.2,0,0)),
    wheel: shared(new THREE.CylinderGeometry(3,3,2,10).rotateX(Math.PI/2)),
    cyl: shared(new THREE.CylinderGeometry(1,1,1,10)),
    stone: shared(new THREE.SphereGeometry(1,8,6)),
    arrow: shared(new THREE.BoxGeometry(.5,.5,8)),
    plane: shared(new THREE.PlaneGeometry(1,1)),
    barFg: shared(new THREE.PlaneGeometry(1,1).translate(.5,0,0)),
  };
}
/** Mark a geometry as shared so scene teardown does not dispose it. */
export function shared(g){ g.userData.shared = true; return g; }

export function bx(w,h,d,m,x,y,z,cast=true){ const o=new THREE.Mesh(GEO.box,m); o.scale.set(w,h,d); o.position.set(x,y,z); o.castShadow=cast; o.receiveShadow=true; return o; }
export function cy(r,h,m,x,y,z){ const o=new THREE.Mesh(GEO.cyl,m); o.scale.set(r,h,r); o.position.set(x,y,z); o.castShadow=true; o.receiveShadow=true; return o; }

// ---- merging: many small meshes become a few draw calls ----
function bakedGeometries(root){
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), out = [];
  root.traverse(o=>{
    if(!o.isMesh) return;
    const g = o.geometry.clone();
    for(const k of Object.keys(g.attributes)) if(!['position','normal','uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(o.matrixWorld.clone().premultiply(inv));
    out.push({g, mat:o.material});
  });
  // mergeGeometries needs every input indexed or every input non-indexed
  if(out.some(p=>!p.g.index)) for(const p of out) if(p.g.index){ const n=p.g.toNonIndexed(); p.g.dispose(); p.g=n; }
  return out;
}
/**
 * Merge every mesh under `root` into one mesh per material (static scenery).
 * Returns the merged meshes; `root` itself is left untouched.
 */
export function mergeByMaterial(root, {cast=true, receive=true}={}){
  const byMat = new Map();
  for(const p of bakedGeometries(root)){ if(!byMat.has(p.mat)) byMat.set(p.mat, []); byMat.get(p.mat).push(p.g); }
  const meshes = [];
  for(const [mat, geos] of byMat){
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    geos.forEach(g=>g.dispose());
    m.castShadow = cast; m.receiveShadow = receive;
    meshes.push(m);
  }
  return meshes;
}
/**
 * Merge every mesh under `root` into a single geometry whose vertex colours
 * come from each part's material colour. Draw it with M.unit.
 */
export function mergeColored(root){
  const parts = bakedGeometries(root);
  for(const p of parts){
    const n = p.g.attributes.position.count, c = new Float32Array(n*3), col = p.mat.color;
    for(let i=0;i<n;i++){ c[i*3]=col.r; c[i*3+1]=col.g; c[i*3+2]=col.b; }
    p.g.setAttribute('color', new THREE.BufferAttribute(c,3));
  }
  const g = mergeGeometries(parts.map(p=>p.g));
  parts.forEach(p=>p.g.dispose());
  return g;
}
