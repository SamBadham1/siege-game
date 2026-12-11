// 2D top-down drawing of the field, used for the start screen picture and the
// planning-screen preview. makeGround() also paints the 3D ground texture.
import { UNITS, W, H, WX, NY, SY, CLIFF, KEEP, GATE_C, COL } from '../core/config.js';
import { mulberry32, TAU } from '../core/util.js';
import { outward } from '../game/world.js';

let groundCv = null;
export function makeGround(flat){
  const c = document.createElement('canvas'); c.width=W; c.height=H;
  const g = c.getContext('2d'), r = mulberry32(7);
  g.fillStyle='#5d7140'; g.fillRect(0,0,W,H);
  for(let i=0;i<14000;i++){ const x=r()*W, y=r()*H, k=r(); g.fillStyle = k<.33?'#667b47':k<.66?'#53673a':'#6f8150'; g.fillRect(x,y,2+r()*3,1+r()*2); }
  g.strokeStyle='rgba(150,124,82,.85)'; g.lineWidth=34; g.lineCap='round';
  g.beginPath(); g.moveTo(-20,430); g.bezierCurveTo(200,380,420,440,WX-30,GATE_C); g.stroke();
  g.strokeStyle='rgba(120,98,62,.35)'; g.lineWidth=2;
  for(let i=0;i<5;i++){ g.beginPath(); g.moveTo(-20,422+i*4); g.bezierCurveTo(200,372+i*4,420,432+i*4,WX-30,GATE_C-8+i*4); g.stroke(); }
  g.fillStyle='#857559'; g.fillRect(WX,NY,CLIFF-WX,SY-NY);
  for(let i=0;i<2600;i++){ const x=WX+r()*(CLIFF-WX), y=NY+r()*(SY-NY); g.fillStyle=r()<.5?'#7b6c52':'#8f7f62'; g.fillRect(x,y,3+r()*5,2+r()*3); }
  g.strokeStyle='rgba(70,58,40,.35)'; g.lineWidth=1;
  for(let x=WX+30;x<CLIFF;x+=30) for(let y=NY+15;y<SY;y+=30){ if(r()<.5) g.strokeRect(x+r()*6,y+r()*6,18+r()*8,12+r()*6); }
  g.fillStyle='#2d5363'; g.fillRect(CLIFF,0,W-CLIFF,H);
  for(let i=0;i<80;i++){ g.fillStyle='rgba(200,225,230,.18)'; g.fillRect(CLIFF+4+r()*14,r()*H,4+r()*6,1); }
  g.fillStyle='#4a4237'; for(let y=0;y<H;y+=6){ g.fillRect(CLIFF-3-r()*4,y,7+r()*4,6); }
  if(flat){
    // 3D field: soft keep-yard paving and tree shade instead of drawn trees and tents
    g.fillStyle='#9a8d72'; g.beginPath(); g.arc(KEEP.x,KEEP.y,KEEP.r+8,0,TAU); g.fill();
    g.strokeStyle='rgba(70,58,40,.4)'; for(let k=0;k<5;k++){ g.beginPath(); g.arc(KEEP.x,KEEP.y,14+k*13,0,TAU); g.stroke(); }
    return c;
  }
  const tree = (x,y,s) => { g.fillStyle='rgba(0,0,0,.22)'; g.beginPath(); g.arc(x+3,y+4,s,0,TAU); g.fill(); g.fillStyle=r()<.5?'#33472a':'#3c5230'; g.beginPath(); g.arc(x,y,s,0,TAU); g.fill(); g.fillStyle='rgba(120,150,80,.25)'; g.beginPath(); g.arc(x-s*.3,y-s*.3,s*.5,0,TAU); g.fill(); };
  for(let i=0;i<150;i++){ const top=r()<.5; const x=r()*(WX-80), y=top? r()*95 : H-r()*95; tree(x,y,7+r()*9); }
  for(let i=0;i<40;i++){ const top=r()<.5; const x=WX+r()*(CLIFF-WX-20), y=top? r()*(NY-70) : H-r()*(H-SY-70); tree(x,y,6+r()*8); }
  for(let i=0;i<22;i++){
    const x=40+r()*170, y=210+r()*380; if(Math.abs(y-415)<30) continue;
    g.fillStyle='rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(x-9,y+7); g.lineTo(x+12,y+7); g.lineTo(x+3,y-5); g.fill();
    g.fillStyle=r()<.3?'#c9b48a':'#ddcfa8'; g.beginPath(); g.moveTo(x-10,y+5); g.lineTo(x+10,y+5); g.lineTo(x,y-9); g.closePath(); g.fill();
    g.strokeStyle='#7a6440'; g.lineWidth=1; g.beginPath(); g.moveTo(x,y-9); g.lineTo(x,y+5); g.stroke();
  }
  g.fillStyle='#3a2a1a'; g.beginPath(); g.arc(130,330,5,0,TAU); g.fill(); g.fillStyle='#e08a2a'; g.beginPath(); g.arc(130,330,2.5,0,TAU); g.fill();
  return c;
}
function drawMoat(g){
  g.fillStyle='#3d6a78';
  g.fillRect(WX-44, NY-44, 34, SY-NY+88);
  g.fillRect(WX-44, NY-44, CLIFF-WX+44, 34);
  g.fillRect(WX-44, SY+10, CLIFF-WX+44, 34);
  g.strokeStyle='rgba(210,230,235,.25)'; g.lineWidth=1;
  g.strokeRect(WX-44+.5, NY-44+.5, CLIFF-WX+44, SY-NY+88);
  g.fillStyle='#4b3621'; g.fillRect(WX-14, GATE_C-26, 6, 52);
}
function wallColor(tier){ return ['#7a5634','#958e80','#6d685f'][tier]; }
function drawSeg(g, s, tier){
  const a = s.wall==='w' ? {x:WX,y:s.lo} : {x:s.lo,y:s.wall==='n'?NY:SY};
  const b = s.wall==='w' ? {x:WX,y:s.hi} : {x:s.hi,y:s.wall==='n'?NY:SY};
  const vert = s.wall==='w';
  if(s.hp <= 0){
    const r = mulberry32(s.id.charCodeAt(0)*31+s.id.charCodeAt(1));
    for(let i=0;i<26;i++){ const t=r(); const x=a.x+(b.x-a.x)*t+(r()-.5)*(vert?22:6), y=a.y+(b.y-a.y)*t+(r()-.5)*(vert?6:22); g.fillStyle=r()<.5?wallColor(tier):'#5b5448'; g.fillRect(x-2,y-2,3+r()*4,3+r()*4); }
    return;
  }
  if(s.gate){
    g.fillStyle='#4d4a44'; g.fillRect(WX-11, s.lo, 22, s.hi-s.lo);
    g.fillStyle='#5c3d22'; g.fillRect(WX-6, s.lo+14, 12, s.hi-s.lo-28);
    g.strokeStyle='#2c2a26'; g.lineWidth=1.5; g.strokeRect(WX-11, s.lo, 22, s.hi-s.lo);
    g.strokeStyle='rgba(30,30,30,.7)'; g.lineWidth=1;
    for(let k=1;k<=Math.min(3,1+(s.max-650)/300);k++){ const y=s.lo+14+k*(s.hi-s.lo-28)/((1+(s.max-650)/300)+1); g.beginPath(); g.moveTo(WX-6,y); g.lineTo(WX+6,y); g.stroke(); }
    g.beginPath(); g.moveTo(WX-6,GATE_C); g.lineTo(WX+6,GATE_C); g.stroke();
  } else {
    g.strokeStyle = wallColor(tier); g.lineWidth = tier===0?9:12; g.lineCap='butt';
    g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y); g.stroke();
    g.strokeStyle='rgba(0,0,0,.35)'; g.lineWidth=1; g.beginPath();
    const o = outward(s.wall), off = (tier===0?4.5:6);
    g.moveTo(a.x+o.x*off,a.y+o.y*off); g.lineTo(b.x+o.x*off,b.y+o.y*off); g.stroke();
    g.fillStyle = tier===0 ? '#5b3d22' : 'rgba(0,0,0,.28)';
    const len = vert? b.y-a.y : b.x-a.x;
    for(let k=4;k<len;k+=9){ const x=vert?a.x+o.x*(off+1):a.x+k, y=vert?a.y+k:a.y+o.y*(off+1); g.fillRect(x-2,y-2,4,4); }
  }
}
function drawTower(g,t){
  g.fillStyle='rgba(0,0,0,.3)'; g.beginPath(); g.arc(t.x+4,t.y+5,18,0,TAU); g.fill();
  g.fillStyle='#8e877a'; g.beginPath(); g.arc(t.x,t.y,17,0,TAU); g.fill();
  g.strokeStyle='#4a453d'; g.lineWidth=1.5; g.stroke();
  g.fillStyle='#6f695e'; for(let k=0;k<10;k++){ const a=k/10*TAU; g.fillRect(t.x+Math.cos(a)*14-2,t.y+Math.sin(a)*14-2,4,4); }
  g.fillStyle='#a49d8f'; g.beginPath(); g.arc(t.x,t.y,9,0,TAU); g.fill();
  g.fillStyle=COL.def; g.beginPath(); g.arc(t.x,t.y,3.5,0,TAU); g.fill();
}
function drawKeep(g){
  const k=KEEP;
  g.fillStyle='rgba(0,0,0,.3)'; g.fillRect(k.x-32,k.y-30,70,70);
  g.fillStyle='#8a8375'; g.fillRect(k.x-35,k.y-35,70,70);
  g.strokeStyle='#4a453d'; g.lineWidth=2; g.strokeRect(k.x-35,k.y-35,70,70);
  g.fillStyle='#a19a8b'; g.fillRect(k.x-24,k.y-24,48,48);
  g.fillStyle='#6f695e'; for(let i=0;i<4;i++){ const cx=k.x+(i%2?28:-28), cy=k.y+(i<2?-28:28); g.beginPath(); g.arc(cx,cy,8,0,TAU); g.fill(); }
  g.strokeStyle='#3a2a1a'; g.lineWidth=1.5; g.beginPath(); g.moveTo(k.x,k.y); g.lineTo(k.x,k.y-22); g.stroke();
  g.fillStyle = COL.def; g.beginPath(); g.moveTo(k.x,k.y-22); g.lineTo(k.x+14,k.y-17); g.lineTo(k.x,k.y-12); g.fill();
}
function drawUnit(g,u){
  const s = UNITS[u.type], col = COL[u.team], dk = u.team==='att'?COL.attDk:COL.defDk;
  g.save(); g.translate(u.x,u.y);
  if(s.engine){
    g.rotate(u.ang);
    g.fillStyle='rgba(0,0,0,.3)'; g.fillRect(-s.r+3,-s.r*.7+4,s.r*2,s.r*1.4);
    g.fillStyle='#6d4c2f'; g.fillRect(-s.r,-s.r*.6,s.r*2,s.r*1.2);
    g.strokeStyle='#3a2716'; g.lineWidth=1; g.strokeRect(-s.r,-s.r*.6,s.r*2,s.r*1.2);
    g.fillStyle=col; g.fillRect(-s.r,-s.r*.6,4,s.r*1.2);
    g.restore(); return;
  }
  g.fillStyle='rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(1.5,2.5,s.r,s.r*.75,0,0,TAU); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(0,0,s.r,0,TAU); g.fill();
  g.strokeStyle=dk; g.lineWidth=1.3; g.stroke();
  g.restore();
}
function drawWorld(g, w){
  if(!groundCv) groundCv = makeGround(false);
  g.drawImage(groundCv,0,0);
  if(w.moat) drawMoat(g);
  drawKeep(g);
  for(const s of w.segs) drawSeg(g, s, w.tier);
  g.fillStyle = wallColor(w.tier); for(const [x,y] of [[WX,NY],[WX,SY]]){ g.fillRect(x-7,y-7,14,14); }
  for(const t of w.towers) drawTower(g,t);
  const us = w.units.slice().sort((a,b)=>(UNITS[b.type].engine?1:0)-(UNITS[a.type].engine?1:0) || a.y-b.y);
  for(const u of us) drawUnit(g,u);
}
// Planning-screen markings drawn over the field: tower slots and the chosen assault segment.
function drawOverlay(g, o){
  g.save();
  for(const r of o.rings||[]){
    g.beginPath(); g.arc(r.x, r.y, r.kind==='sel'?23:17, 0, TAU);
    if(r.kind==='sel'){ g.setLineDash([]); g.strokeStyle='#f2c14e'; g.lineWidth=4; }
    else { g.setLineDash([5,4]); g.strokeStyle='rgba(243,234,210,.9)'; g.lineWidth=2.5; g.fillStyle='rgba(243,234,210,.16)'; g.fill(); }
    g.stroke();
  }
  g.setLineDash([]);
  if(o.target){
    const s = o.target, x = WX-20;
    g.strokeStyle='rgba(181,64,47,.9)'; g.lineWidth=9; g.lineCap='round';
    g.beginPath(); g.moveTo(x, s.lo+8); g.lineTo(x, s.hi-8); g.stroke();
    const m = (s.lo+s.hi)/2; g.fillStyle='rgba(181,64,47,.95)';
    g.beginPath(); g.moveTo(x-34, m-12); g.lineTo(x-10, m); g.lineTo(x-34, m+12); g.closePath(); g.fill();
  }
  g.restore();
}
export function paint(cv2, w, overlay){
  const dpr = Math.min(2, window.devicePixelRatio||1);
  const cw = cv2.clientWidth, ch = cv2.clientHeight;
  if(!cw || !ch) return null;
  if(cv2.width !== Math.round(cw*dpr) || cv2.height !== Math.round(ch*dpr)){ cv2.width=Math.round(cw*dpr); cv2.height=Math.round(ch*dpr); }
  const g = cv2.getContext('2d');
  const s = Math.min(cw/W, ch/H), ox=(cw-W*s)/2, oy=(ch-H*s)/2;
  g.setTransform(1,0,0,1,0,0); g.fillStyle='#14110d'; g.fillRect(0,0,cv2.width,cv2.height);
  g.setTransform(dpr*s,0,0,dpr*s,dpr*ox,dpr*oy);
  g.save(); g.beginPath(); g.rect(0,0,W,H); g.clip();
  drawWorld(g, w);
  if(overlay) drawOverlay(g, overlay);
  g.restore();
  return {s,ox,oy};
}
