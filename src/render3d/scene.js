// Builds the static battlefield for one siege: ground, sea and cliffs, trees,
// the besiegers' camp, moat, walls, towers and the keep. Static parts are
// merged by material so the whole castle costs a few dozen draw calls.
import * as THREE from 'three';
import { W, H, WX, NY, SY, CLIFF, KEEP, GATE_C } from '../core/config.js';
import { mulberry32, TAU } from '../core/util.js';
import { makeGround } from '../render2d/map2d.js';
import { R, M, GEO, LOW, X3, Z3, WALL_H, DONJON, bx, cy, mergeByMaterial, shared } from './context.js';

function rubble(len, wide, mat, n, seed){
  const tmp = new THREE.Group(), r = mulberry32(seed);
  for(let i=0;i<n;i++){ const s=2.5+r()*5.5; const m=bx(s, s*(0.45+r()*0.5), s, r()<.55?mat:M.rubble, (r()-.5)*wide, s*0.22, (r()-.5)*len); m.rotation.set(r()*.6, r()*3, r()*.6); tmp.add(m); }
  const g = new THREE.Group(); g.add(...mergeByMaterial(tmp));
  g.visible = false; return g;
}
/** Merge a temporary group's meshes and add the result to `parent`. */
function addMerged(parent, tmp, opts){ const ms = mergeByMaterial(tmp, opts); if(ms.length) parent.add(...ms); return ms; }

/** Free everything the previous battle's scene owns (shared geometry and materials stay). */
export function disposeScene(){
  if(!R.scene) return;
  R.scene.traverse(o=>{
    if(o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if(o.material && o.material.userData && o.material.userData.own) o.material.dispose();
  });
  if(R.groundTex){ R.groundTex.dispose(); R.groundTex = null; }
  if(R.sun) R.sun.shadow.dispose();
  R.scene = null;
}

export function buildScene(w){
  disposeScene();
  const S = new THREE.Scene(); R.scene = S;
  S.background = new THREE.Color(0xb3c6cc); S.fog = new THREE.Fog(0xb3c6cc, 1500, 4300);
  S.add(new THREE.HemisphereLight(0xe8eef0, 0x5a4a35, 1.25));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
  sun.position.set(-420, 640, 320); sun.target.position.set(60,0,0);
  sun.castShadow = R.quality < 2; const ms = LOW?1024:2048; sun.shadow.mapSize.set(ms,ms);
  Object.assign(sun.shadow.camera, {left:-780,right:780,top:780,bottom:-780,near:50,far:2000});
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.8; sun.shadow.radius = 2;
  S.add(sun, sun.target); R.sun = sun;
  const tier = w.tier, wh = WALL_H[tier], th = tier===0?9:12;
  R.wh = wh; R.th = th; R.towerH = wh+26;

  // ground, outer land, sea and cliff
  const gc = makeGround(true); R.gctx = gc.getContext('2d'); R.decalsDrawn = new WeakSet(); R.texDirty = 0;
  const tex = new THREE.CanvasTexture(gc); tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, R.renderer.capabilities.getMaxAnisotropy()); tex.repeat.set(CLIFF/W,1); R.groundTex = tex;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(CLIFF,H), new THREE.MeshLambertMaterial({map:tex}));
  ground.material.userData.own = true;
  ground.rotation.x = -Math.PI/2; ground.position.set(X3(CLIFF/2),0,0); ground.receiveShadow = true; S.add(ground);
  const land = new THREE.Mesh(GEO.plane, M.land); land.rotation.x=-Math.PI/2; land.scale.set(3200,5200,1); land.position.set(X3(CLIFF)-1600,-0.4,0); land.receiveShadow=true; S.add(land);
  const road = new THREE.Mesh(GEO.plane, M.road); road.rotation.x=-Math.PI/2; road.scale.set(1500,30,1); road.position.set(X3(0)-750,-0.2,Z3(430)); S.add(road);
  const sea = new THREE.Mesh(GEO.plane, M.sea); sea.rotation.x=-Math.PI/2; sea.scale.set(3000,5200,1); sea.position.set(X3(CLIFF)+1500,-26,0); S.add(sea); R.sea = sea;
  const cliff = new THREE.Mesh(GEO.plane, M.cliff); cliff.rotation.y = Math.PI/2; cliff.scale.set(5200,27,1); cliff.position.set(X3(CLIFF),-13,0); S.add(cliff);

  // trees (instanced) and the besiegers' camp
  const pts = [], r = mulberry32(21);
  for(let i=0;i<170;i++){ const top=r()<.5; pts.push([r()*(WX-80), top? r()*95 : H-r()*95]); }
  for(let i=0;i<45;i++){ const top=r()<.5; pts.push([WX+r()*(CLIFF-WX-40), top? r()*(NY-78) : H-r()*(H-SY-78)]); }
  for(let i=0;i<(LOW?450:800);i++){ const x=-1500+r()*(CLIFF+1480), y=-1300+r()*(H+2600); if(x>-12 && y>-12 && y<H+12) continue; if(x<0 && Math.abs(y-430)<50) continue; pts.push([x,y]); }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.2,1.7,7,5).translate(0,3.5,0), M.trunk, pts.length);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(7,19,7).translate(0,16,0), M.leaf, pts.length);
  const dm = new THREE.Object3D(), tc = new THREE.Color();
  pts.forEach(([x,y],i)=>{ const s=0.75+r()*0.9; dm.position.set(X3(x),0,Z3(y)); dm.rotation.y=r()*TAU; dm.scale.set(s,s*(0.85+r()*0.4),s); dm.updateMatrix(); trunks.setMatrixAt(i,dm.matrix); crowns.setMatrixAt(i,dm.matrix); tc.setHex([0x33472a,0x3c5230,0x2e4326,0x46603a][Math.floor(r()*4)]); crowns.setColorAt(i,tc); });
  trunks.computeBoundingSphere(); crowns.computeBoundingSphere();
  // only trees near the field cast shadows; the shadow camera does not reach the rest
  crowns.castShadow = trunks.castShadow = true; crowns.receiveShadow = true; S.add(trunks, crowns);
  const camp = new THREE.Group();
  const tentGeo = new THREE.ConeGeometry(9,13,4).rotateY(Math.PI/4).translate(0,6.5,0);
  for(let i=0;i<22;i++){ const x=40+r()*170, y=210+r()*380; if(Math.abs(y-415)<30) continue; const t=new THREE.Mesh(tentGeo,M.tent); t.position.set(X3(x),0,Z3(y)); t.rotation.y=r()*0.6; camp.add(t); }
  for(const [x,y] of [[200,250],[200,560],[90,400]]){ camp.add(cy(.5,26,M.woodDk,X3(x),13,Z3(y))); camp.add(bx(11,7,.4,M.att,X3(x)+5.5,22,Z3(y))); }
  addMerged(S, camp); tentGeo.dispose();
  const fire = new THREE.Mesh(new THREE.ConeGeometry(2.6,5,6).translate(0,2.5,0), M.fire); fire.position.set(X3(130),0,Z3(330)); S.add(fire); R.fire = fire;

  // moat with raised drawbridge
  if(w.moat){
    const wa = (x0,x1,y0,y1) => { const m=new THREE.Mesh(GEO.plane,M.water); m.rotation.x=-Math.PI/2; m.scale.set(x1-x0,y1-y0,1); m.position.set(X3((x0+x1)/2),0.5,Z3((y0+y1)/2)); S.add(m); };
    wa(WX-44,WX-10,NY-44,SY+44); wa(WX-10,CLIFF,NY-44,NY-10); wa(WX-10,CLIFF,SY+10,SY+44);
    const db = bx(3,40,46,M.woodDk,X3(WX-14),wh*0.5+6,Z3(GATE_C)); db.rotation.z = -0.15; S.add(db);
  }

  // walls: one group per segment, its parts merged per material; rubble shown once breached
  const wallMat = [M.wood, M.stone, M.stoneDk][tier];
  R.segs = new Map(); R.pick = [];
  const rot = {w:Math.PI, n:Math.PI/2, s:-Math.PI/2};
  const merlon = tier===0 ? shared(new THREE.ConeGeometry(2.2,5,5)) : null;
  for(const s of w.segs){
    const len = s.hi-s.lo, mid = (s.lo+s.hi)/2, g = new THREE.Group();
    const cx = s.wall==='w' ? X3(WX) : X3(mid), cz = s.wall==='w' ? Z3(mid) : Z3(s.wall==='n'?NY:SY);
    g.position.set(cx,0,cz); g.rotation.y = rot[s.wall]; S.add(g);
    const mat = wallMat.clone(); mat.userData.own = true;
    const tmp = new THREE.Group();
    if(!s.gate){
      tmp.add(bx(th, wh, len, mat, 0, wh/2, 0));
      for(let k=-len/2+4; k<len/2-1; k+=9){
        if(tier===0){ const c=new THREE.Mesh(merlon, mat); c.position.set(0,wh+2.5,k); tmp.add(c); }
        else tmp.add(bx(3.4,5,5,mat,th/2-1.7,wh+2.5,k));
      }
      tmp.add(bx(16,3,len,M.wood,-(th/2+8),wh-6.5,0));
    } else {
      const gh = wh+10, gm = (tier===0?M.stoneDk:mat);
      for(const sg of [-1,1]){ tmp.add(bx(th+12,gh,12,gm,0,gh/2,sg*(len/2-6))); for(let k=0;k<2;k++) tmp.add(bx(4,5,4,gm,(th+12)/2-2,gh+2.5,sg*(len/2-6)+(k?3.5:-3.5))); }
      tmp.add(bx(th+12,9,len-24,gm,0,gh-4.5,0));
      const door = bx(3,gh-9,len-24,M.door,th/2+4,(gh-9)/2,0);
      const bands = Math.round(1+(s.max-650)/300);
      for(let k=0;k<bands;k++) door.add(bx(1.3,0.06,1.02,M.iron,0.2,-0.35+0.7*(k+1)/(bands+1),0,false));
      tmp.add(door, bx(16,3,len-24,M.wood,-(th/2+8),wh-6.5,0));
      if(w.oil.length) tmp.add(cy(4,4,M.iron,(th+12)/2-2,gh+2,0));
    }
    const solid = addMerged(g, tmp);
    for(const m of solid){ m.userData.st = s; R.pick.push(m); }
    const rb = rubble(len-6, s.gate?24:20, wallMat, s.gate?18:22, s.id.charCodeAt(0)*31+s.id.charCodeAt(1)); g.add(rb);
    R.segs.set(s, {g, solid, rubble:rb, mat, base:mat.color.clone(), lastHp:s.hp, shake:0, cx, cz});
  }
  const corners = new THREE.Group();
  for(const [x,y] of [[WX,NY],[WX,SY],[CLIFF-7,NY],[CLIFF-7,SY]]) corners.add(bx(th+8,wh+8,th+8,wallMat,X3(x),(wh+8)/2,Z3(y)));
  addMerged(S, corners);

  // towers
  R.towers = new Map();
  const towerBody = new THREE.CylinderGeometry(16,18,R.towerH,16);
  for(const t of w.towers){
    const g = new THREE.Group(); g.position.set(X3(t.x),0,Z3(t.y)); S.add(g);
    const h = R.towerH, mat = M.stone.clone(); mat.userData.own = true;
    const tmp = new THREE.Group();
    const body = new THREE.Mesh(towerBody, mat); body.position.y=h/2; tmp.add(body);
    tmp.add(cy(17.5,3,M.stoneLt,0,h+1.5,0));
    for(let k=0;k<10;k++){ const a=k/10*TAU; tmp.add(bx(4,5,4,mat,Math.cos(a)*15.5,h+5.5,Math.sin(a)*15.5)); }
    tmp.add(cy(.4,16,M.woodDk,0,h+11,0), bx(.4,6,10,M.def,0,h+15,5));
    const parts = addMerged(g, tmp);
    for(const m of parts){ m.userData.st = t; R.pick.push(m); }
    const rb = rubble(34, 34, M.stone, 20, Math.round(t.x+t.y)); g.add(rb);
    R.towers.set(t, {g, parts, rubble:rb, mat, base:mat.color.clone(), lastHp:t.hp, shake:0});
  }
  towerBody.dispose();

  // keep: paved yard (the capture zone) and the great tower behind it
  const dj = new THREE.Group(); dj.position.set(X3(DONJON.x),0,Z3(DONJON.y)); S.add(dj);
  const djTmp = new THREE.Group();
  djTmp.add(bx(40,92,74,M.stone,0,46,0)); djTmp.add(bx(44,4,78,M.stoneLt,0,93,0));
  const turret = new THREE.CylinderGeometry(8,9,108,12), roof = new THREE.ConeGeometry(10,16,12);
  for(const [dx,dz] of [[-20,-37],[20,-37],[-20,37],[20,37]]){ const tw=new THREE.Mesh(turret, M.stone); tw.position.set(dx,54,dz); djTmp.add(tw); const rf=new THREE.Mesh(roof, M.def); rf.position.set(dx,116,dz); djTmp.add(rf); }
  for(let k=-30;k<=30;k+=10){ djTmp.add(bx(4,5,4,M.stone,-18,97.5,k)); djTmp.add(bx(4,5,4,M.stone,18,97.5,k)); }
  djTmp.add(bx(1.5,22,14,M.door,-20.5,11,0));
  for(const k of [-22,22]) djTmp.add(bx(1.2,9,4,M.iron,-20.4,58,k));
  djTmp.add(cy(.6,34,M.woodDk,0,112,0));
  addMerged(dj, djTmp); turret.dispose(); roof.dispose();
  const flagM = M.def.clone(); flagM.userData.own = true; flagM.side = THREE.DoubleSide;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(22,13).translate(11,0,0), flagM); flag.position.set(0,122,0); dj.add(flag); R.flag = flag;
  const zone = new THREE.Mesh(new THREE.RingGeometry(KEEP.r-1.5,KEEP.r+1.5,72), M.ringZone); zone.rotation.x=-Math.PI/2; zone.position.set(X3(KEEP.x),0.7,Z3(KEEP.y)); S.add(zone);
  R.capRing = null; R.capShown = -1;

  // static scenery never moves: skip its per-frame matrix updates
  S.traverse(o=>{ if(o!==S && !o.isLight){ o.updateMatrix(); o.matrixAutoUpdate = false; } });
  for(const v of R.segs.values()) v.g.matrixAutoUpdate = true;   // walls shake when hit
  sea.matrixAutoUpdate = fire.matrixAutoUpdate = flag.matrixAutoUpdate = true;

  // dynamic layers
  R.units = new Map(); R.dying = []; R.bars = new Map(); R.marks = new Map();
  R.arrows = new THREE.InstancedMesh(GEO.arrow, M.arrow, 800); R.arrows.count = 0; R.arrows.frustumCulled = false; S.add(R.arrows);
  R.stones = new THREE.InstancedMesh(GEO.stone, M.stoneBall, 80); R.stones.count = 0; R.stones.castShadow = true; R.stones.frustumCulled = false; S.add(R.stones);
  const NP = 2000, pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP*3),3).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NP*3),3).setUsage(THREE.DynamicDrawUsage));
  if(!R.dotTex){
    const dot = document.createElement('canvas'); dot.width=dot.height=32; const dg=dot.getContext('2d'); const grd=dg.createRadialGradient(16,16,0,16,16,16); grd.addColorStop(0,'rgba(255,255,255,1)'); grd.addColorStop(.6,'rgba(255,255,255,.8)'); grd.addColorStop(1,'rgba(255,255,255,0)'); dg.fillStyle=grd; dg.fillRect(0,0,32,32);
    R.dotTex = new THREE.CanvasTexture(dot);
  }
  R.points = new THREE.Points(pg, new THREE.PointsMaterial({size:4.5, vertexColors:true, map:R.dotTex, transparent:true, depthWrite:false, alphaTest:.05}));
  R.points.frustumCulled = false; R.points.material.userData.own = true; S.add(R.points); R.NP = NP;
  R.colCache = new Map();
}
