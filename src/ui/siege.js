// The siege screen: game loop, HUD, end card, commands and pointer/touch/keyboard input.
import { UNITS, W, H, DIFF, PLURAL, CAPTURE_SECS, STEP } from '../core/config.js';
import { $, clamp } from '../core/util.js';
import { G, WD, setWD, marks } from '../core/state.js';
import { buildWorld, gateSeg, nearestOnSeg } from '../game/world.js';
import { step, setHold, canHitUnits, hooks } from '../game/sim.js';
import { R, init3D, startScene, render3D, setView, nextView, orbit, zoom, pan, groundAt, toScreen, unitAtScreen, structAtScreen } from '../render3d/index.js';
import { screens, show, setPressed, toast, hideToast } from './dom.js';
import { newCampaign, toMenu } from './plan.js';
import { finishCampaign } from './save-ui.js';
import { helpOpen } from './help.js';
import { getPref, setPref } from './storage.js';
import { play, setMuted, isMuted } from '../audio/sfx.js';
import { X3, Z3 } from '../render3d/context.js';

const cv = $('#cv');
let running=false, paused=false, speed=1, armedAmove=false, lastFrame=0, acc=0, autoPaused=false, helpPaused=false;
/** What a one-finger (or left-button) drag does: select troops, turn the view, or pan it. */
const DRAG_MODES = ['sel','orbit','pan'], DRAG_LABEL = {sel:'Drag: select', orbit:'Drag: turn', pan:'Drag: pan'};
let dragMode = 'sel';
const myTeam = () => G.side;
const COARSE = matchMedia('(pointer:coarse)').matches;

// the simulation reports events through hooks
hooks.toast = msg => toast(msg);
hooks.finish = (winner, reason) => showEnd(winner, reason);
// battle sounds pan towards where they happen on screen, and are quieter off screen
hooks.sound = (name, x, y) => {
  let lr = 0, vol = 1;
  if(R.scene){
    const s = toScreen(X3(x), 4, Z3(y)), ahead = s.z < 1;
    if(ahead) lr = clamp((s.x/R.w)*2 - 1, -1, 1) * 0.6;
    if(!ahead || s.x < 0 || s.x > R.w || s.y < 0 || s.y > R.h) vol = 0.45;
  }
  play(name, {pan:lr, vol});
};

export const MUTE_KEY = 'harrowmere.muted';
function showMuted(){ $('#b-mute').setAttribute('aria-pressed', String(isMuted())); }
function toggleMute(){ setMuted(!isMuted()); setPref(MUTE_KEY, isMuted() ? '1' : '0'); showMuted(); toast(isMuted() ? 'Sound off' : 'Sound on', 1200); }

export function beginSiege(){
  const D = G.side==='def'?G.P:G.A, A = G.side==='att'?G.P:G.A;
  setWD(buildWorld(D, A));
  WD.playerTeam = G.side;
  show('siege');
  $('#hs-side').textContent = G.side==='def' ? 'Defending' : 'Besieging';
  $('#c-siege').hidden = G.side!=='att';
  paused=false; autoPaused=false; helpPaused=false; speed=1; setPressed('#speed button','sp','1'); $('#b-pause').textContent='Pause'; armedAmove=false; marks.length=0; updateCmdBtns();
  setDragMode('sel', true);
  if(!init3D(cv, {onContextLost, onContextRestored})){ toast('3D graphics could not start in this browser. Try another browser, or turn on hardware acceleration.', 8000); return; }
  $('#loading').hidden = false;
  requestAnimationFrame(()=>{
    startScene(WD); $('#loading').hidden = true;
    running=true; acc=0; lastFrame=performance.now();
    requestAnimationFrame(frame);
    if(window.innerHeight > window.innerWidth && window.innerWidth < 700) setTimeout(()=>toast('Turn your phone sideways for a bigger battlefield. Two fingers turn and zoom the view.', 4200), 4700);
    setTimeout(()=>toast(G.side==='def' ? 'Your garrison fights on its own. Select troops to take command.' : 'Your army advances on its own. Select troops or engines to take command.', 4200), 300);
  });
}
function frame(ts){
  if(!running) return;
  const dt = Math.min(0.1, (ts-lastFrame)/1000); lastFrame = ts;
  if(!paused && !WD.over){ acc += dt*speed; let n=0; while(acc >= STEP && n<12){ step(STEP); acc -= STEP; n++; if(WD.over) break; } }
  for(let i=marks.length-1;i>=0;i--){ marks[i].life-=dt; if(marks[i].life<=0) marks.splice(i,1); }
  render3D(dt);
  updateHud();
  requestAnimationFrame(frame);
}

function onContextLost(){
  if(!paused){ autoPaused = true; setPaused(true, false); }
  $('#loading').textContent = 'The 3D view was interrupted. It will come back by itself, or reload the page.';
  $('#loading').hidden = false;
}
function onContextRestored(){
  $('#loading').hidden = true; $('#loading').textContent = 'Raising the castle…';
  if(autoPaused){ autoPaused = false; setPaused(false); }
}

// ---- HUD ----
function fmtTime(s){ s=Math.max(0,Math.ceil(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }
const hud = {};
/** Only touch the DOM when a value actually changes. */
function setHtml(id, html){ if(hud[id]!==html){ hud[id]=html; $(id).innerHTML = html; } }
function updateHud(){
  const me = myTeam();
  let mine=0, theirs=0; const sel = [];
  for(const u of WD.units){ if(u.team===me) mine++; else theirs++; if(u.sel) sel.push(u); }
  setHtml('#hs-time', fmtTime(WD.limit - WD.t));
  setHtml('#hs-forces', `Yours <b>${mine}</b> · Enemy <b>${theirs}</b>`);
  const g = gateSeg(), towers = WD.towers.filter(t=>t.hp>0).length;
  setHtml('#hs-works', `Gate <b>${g.hp>0?Math.round(g.hp/g.max*100)+'%':'broken'}</b> · Towers <b>${towers}/${WD.towers.length}</b> · Breaches <b>${WD.segs.filter(s=>s.hp<=0 && !s.gate).length}</b>`);
  const capW = (WD.capture/CAPTURE_SECS*100).toFixed(1)+'%';
  if(hud.cap!==capW){ hud.cap=capW; $('#hs-cap').style.width = capW; }
  if(!sel.length) setHtml('#sel-info', 'No units selected');
  else {
    const c = {}; sel.forEach(u=>c[u.type]=(c[u.type]||0)+1);
    const modes = new Set(sel.map(u=>u.mode));
    const ml = modes.size>1 ? 'mixed orders' : ({auto:'fighting on their own',hold:'holding',move:'moving',amove:'attack-moving',attack:'attacking',dock:'heading for the wall'})[[...modes][0]];
    setHtml('#sel-info', Object.entries(c).map(([t,n])=>`<b>${n}</b> ${n>1?PLURAL[t]:UNITS[t].name}`).join(' · ') + ` <span style="opacity:.75">(${ml})</span>`);
  }
}
function showEnd(winner, reason){
  finishCampaign(); // the campaign is over, so there is nothing left to continue
  const won = winner===G.side;
  setTimeout(()=>play(won ? 'victory' : 'defeat'), 700);
  setTimeout(()=>{
    running = false;
    $('#end-eyebrow').textContent = `${G.side==='def'?'Defending':'Besieging'} · ${DIFF[G.diff].label} · ${fmtTime(WD.t)} of fighting`;
    $('#end-title').textContent = won ? 'Victory' : 'Defeat';
    const R2 = {
      capture: G.side==='att' ? 'Your banner flies over the keep. Harrowmere is yours.' : 'The enemy held the keep. Harrowmere has fallen.',
      routed:  G.side==='att' ? 'Your last soldiers have fallen or fled. The siege is broken.' : 'The last of the attackers are dead or fleeing. Harrowmere stands.',
      time:    G.side==='att' ? 'A relief army arrived before you could take the keep. You are forced to withdraw.' : 'You held out until the relief army arrived. Harrowmere stands.',
    };
    $('#end-reason').textContent = R2[reason];
    const st = WD.stats, me = G.side, them = G.side==='def'?'att':'def';
    $('#end-stats').innerHTML = `<span class="h"></span><span class="h">Yours</span><span class="h">Enemy</span>
      <span>Took the field</span><b>${st[me].start}</b><b>${st[them].start}</b>
      <span>Lost</span><b>${st[me].lost}</b><b>${st[them].lost}</b>
      <span>Wall breaches</span><b style="grid-column:span 2">${WD.segs.filter(s=>s.hp<=0&&!s.gate).length}${gateSeg().hp<=0?', and the gate broken':''}</b>
      <span>Towers destroyed</span><b style="grid-column:span 2">${WD.works.towers} of ${WD.towers.length}</b>`;
    show('end');
    $('#btn-again').focus();
  }, 1800);
}
function setPaused(p, announce=true){
  paused = p; $('#b-pause').textContent = paused?'Resume':'Pause';
  if(paused && announce) toast('Paused', 100000); else if(!paused) hideToast();
}
function togglePause(){ autoPaused = false; setPaused(!paused); }
function setDragMode(m, quiet){
  dragMode = m; const b = $('#b-drag');
  b.textContent = DRAG_LABEL[m]; b.setAttribute('aria-pressed', String(m!=='sel'));
  if(!quiet) toast(m==='sel' ? 'Drag to select troops.' : m==='orbit' ? 'Drag to turn the view. Tap again to pan.' : 'Drag to move the view. Tap again to select troops.');
}

// ---- orders ----
const selected = () => WD.units.filter(u=>u.sel);
function clearSel(){ WD.units.forEach(u=>u.sel=false); }
function issueOrder(sx, sy, amove, slop){
  const sel = selected().filter(u=>!(u.type==='stower' && u.docked)); if(!sel.length) return false;
  const p = groundAt(sx,sy); if(!p) return false;
  p.x = clamp(p.x, 8, W-8); p.y = clamp(p.y, 8, H-8);
  const enemyTeam = myTeam()==='def'?'att':'def';
  const foe = unitAtScreen(sx, sy, enemyTeam, slop);
  const st = !foe && myTeam()==='att' ? structAtScreen(sx, sy) : null;
  const movers = [];
  for(const u of sel){
    const s = UNITS[u.type];
    u.target=null; u.goal=null; u.think=0;
    if(foe && canHitUnits(u)){ u.mode='attack'; u.order=foe; continue; }
    if(st){
      if(u.type==='stower' && st.kind==='seg' && !st.gate){ u.mode='dock'; u.order=st; continue; }
      if(s.artillery || u.type==='inf' || u.type==='sapper' || (u.type==='ram' && st.kind==='seg')){ u.mode='attack'; u.order=st; continue; }
    }
    movers.push(u);
  }
  const n = movers.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n/cols);
  movers.sort((a,b)=>a.y-b.y || a.x-b.x).forEach((u,i)=>{
    const ox = ((i%cols)-(cols-1)/2)*15, oy = (Math.floor(i/cols)-(rows-1)/2)*15;
    u.mode = amove ? 'amove' : 'move'; u.order = {x:clamp(p.x+ox,8,W-8), y:clamp(p.y+oy,8,H-8)};
  });
  const mk = foe ? foe : st ? (st.kind==='seg' ? nearestOnSeg(st,p) : st) : p;
  marks.push({x:mk.x,y:mk.y,life:0.6,c: foe||st ? '#e8705a' : (amove?'#f0b25a':'#f6e7a8')});
  return true;
}
function updateCmdBtns(){ $('#c-amove').classList.toggle('armed', armedAmove); }
function cmd(c){
  if(!WD) return;
  const me = myTeam();
  if(c==='all'){ clearSel(); WD.units.forEach(u=>{ if(u.team===me && !UNITS[u.type].engine) u.sel=true; }); }
  if(c==='siege'){ clearSel(); WD.units.forEach(u=>{ if(u.team===me && UNITS[u.type].engine) u.sel=true; }); }
  if(c==='amove'){ if(selected().length){ armedAmove=!armedAmove; if(armedAmove) toast(COARSE ? 'Attack-move: tap a destination' : 'Attack-move: click a destination'); } else toast('Select troops first'); }
  if(c==='hold') selected().forEach(setHold);
  if(c==='auto') selected().forEach(u=>{ u.mode='auto'; u.order=null; u.think=0; });
  updateCmdBtns();
}

// ---- pointer input: mouse, pen and touch ----
const ptrs = new Map();
let down=null, two=null, lastClick={t:0,type:null};
const selbox = $('#selbox');
function rel(e){ const r=cv.getBoundingClientRect(); return {x:e.clientX-r.left, y:e.clientY-r.top}; }
function showBox(a,b){ selbox.style.display='block'; selbox.style.left=Math.min(a.x,b.x)+'px'; selbox.style.top=Math.min(a.y,b.y)+'px'; selbox.style.width=Math.abs(b.x-a.x)+'px'; selbox.style.height=Math.abs(b.y-a.y)+'px'; }
function hideBox(){ selbox.style.display='none'; }
function twoState(){ const [a,b] = [...ptrs.values()]; return {mx:(a.x+b.x)/2, my:(a.y+b.y)/2, d:Math.hypot(a.x-b.x,a.y-b.y)}; }

function onPointerDown(e){
  if(!WD || WD.over || !R.scene) return;
  cv.setPointerCapture(e.pointerId);
  const p = rel(e); ptrs.set(e.pointerId, p);
  if(ptrs.size===2){ down=null; hideBox(); two=twoState(); return; }
  if(ptrs.size>2) return;
  let mode;
  if(e.pointerType==='mouse') mode = e.button===1 || (e.button===2 && e.shiftKey) ? 'pan' : e.button===2 ? 'rorbit' : dragMode;
  else mode = dragMode;
  // fingers are less precise than a mouse: a bigger dead zone before a tap becomes a drag, and bigger hit areas
  const touch = e.pointerType==='touch';
  down = {p, last:p, btn:e.button, shift:e.shiftKey, mode, moved:false, slop: touch?14:8, hit: touch?10:0};
}
function onPointerMove(e){
  if(!ptrs.has(e.pointerId)) return;
  const p = rel(e); ptrs.set(e.pointerId, p);
  if(ptrs.size>=2 && two){
    const n = twoState();
    orbit(n.mx-two.mx, (n.my-two.my)*0.8);
    if(two.d>10 && n.d>10) zoom(two.d/n.d);
    two = n; return;
  }
  if(!down) return;
  if(!down.moved && Math.hypot(p.x-down.p.x, p.y-down.p.y) > down.slop) down.moved = true;
  if(!down.moved) return;
  const dx = p.x-down.last.x, dy = p.y-down.last.y; down.last = p;
  if(down.mode==='sel') showBox(down.p, p);
  else if(down.mode==='pan') pan(dx, dy);
  else orbit(dx, dy);
}
function onPointerEnd(e){
  if(!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if(two){ if(ptrs.size<2) two=null; down=null; return; }
  if(!down) return;
  const d = down; down = null; hideBox();
  if(e.type==='pointercancel' || !WD || WD.over) return;
  const p = rel(e);
  if(d.mode==='sel' && d.moved){
    const x0=Math.min(d.p.x,p.x), x1=Math.max(d.p.x,p.x), y0=Math.min(d.p.y,p.y), y1=Math.max(d.p.y,p.y);
    if(!d.shift) clearSel();
    for(const u of WD.units){ if(u.team!==myTeam()) continue; const o=R.units.get(u.id); if(!o) continue; const q=o.root.position, s=toScreen(q.x,q.y+6,q.z); if(s.z<1 && s.x>=x0 && s.x<=x1 && s.y>=y0 && s.y<=y1) u.sel=true; }
    return;
  }
  if(d.moved) return;
  if(d.btn===1 && e.pointerType==='mouse') return;
  if(d.mode==='rorbit'){ issueOrder(p.x, p.y, armedAmove, d.hit); armedAmove=false; updateCmdBtns(); return; }
  // a tap selects or orders whatever the drag mode
  const mine = unitAtScreen(p.x, p.y, myTeam(), d.hit);
  if(mine && !armedAmove){
    const now = performance.now();
    if(now-lastClick.t < 350 && lastClick.type===mine.type){ WD.units.forEach(u=>{ if(u.team===myTeam() && u.type===mine.type) u.sel=true; }); }
    else { if(!d.shift) clearSel(); mine.sel = !d.shift || !mine.sel; }
    lastClick = {t:now, type:mine.type};
    return;
  }
  if(selected().length){ issueOrder(p.x, p.y, armedAmove, d.hit); armedAmove=false; updateCmdBtns(); }
}

function onKey(e){
  if(screens.siege.hidden || !WD || WD.over || helpOpen()) return;
  if(e.target.closest && e.target.closest('input,textarea')) return;
  const k = e.key.toLowerCase();
  if(k===' '){ e.preventDefault(); togglePause(); }
  else if(k==='a' && (e.ctrlKey||e.metaKey)){ e.preventDefault(); cmd('all'); }
  else if(k==='a') cmd('amove');
  else if(k==='s') cmd('hold');
  else if(k==='d') cmd('auto');
  else if(k==='q' && R.scene) orbit(-40,0);
  else if(k==='e' && R.scene) orbit(40,0);
  else if(k==='v' && R.scene) nextView();
  else if(k==='m') toggleMute();
  else if((k==='='||k==='+') && R.scene) zoom(0.85);
  else if(k==='-' && R.scene) zoom(1.18);
  else if(k==='arrowleft' && R.scene){ e.preventDefault(); pan(40,0); }
  else if(k==='arrowright' && R.scene){ e.preventDefault(); pan(-40,0); }
  else if(k==='arrowup' && R.scene){ e.preventDefault(); pan(0,40); }
  else if(k==='arrowdown' && R.scene){ e.preventDefault(); pan(0,-40); }
  else if(k==='escape'){ clearSel(); armedAmove=false; updateCmdBtns(); }
  else if(k==='1'||k==='2'||k==='3'){ speed=+k; setPressed('#speed button','sp',k); }
}

export function initSiegeUI(){
  cv.addEventListener('contextmenu', e=>e.preventDefault());
  cv.addEventListener('pointerdown', onPointerDown);
  cv.addEventListener('pointermove', onPointerMove);
  cv.addEventListener('pointerup', onPointerEnd);
  cv.addEventListener('pointercancel', onPointerEnd);
  cv.addEventListener('wheel', e=>{ if(!R.scene) return; e.preventDefault(); zoom(Math.exp(e.deltaY*0.0012)); }, {passive:false});
  document.querySelector('.cmds').addEventListener('click', e=>{ const b=e.target.closest('button[data-cmd]'); if(b) cmd(b.dataset.cmd); });
  window.addEventListener('keydown', onKey);
  $('#b-pause').addEventListener('click', togglePause);
  setMuted(getPref(MUTE_KEY) === '1'); showMuted();
  $('#b-mute').addEventListener('click', toggleMute);
  // the help panel pauses the battle while it is open, unless it was paused already
  $('#b-help-siege').addEventListener('click', ()=>{ if(running && WD && !WD.over && !paused){ helpPaused = true; setPaused(true, false); } });
  $('#help').addEventListener('close', ()=>{ if(helpPaused){ helpPaused = false; if(running && WD && !WD.over) setPaused(false); } });
  document.querySelectorAll('#speed button').forEach(b=>b.addEventListener('click',()=>{ speed=+b.dataset.sp; setPressed('#speed button','sp',b.dataset.sp); }));
  $('#b-view').addEventListener('click', ()=>{ if(R.scene) nextView(); });
  $('#b-drag').addEventListener('click', ()=>setDragMode(DRAG_MODES[(DRAG_MODES.indexOf(dragMode)+1)%DRAG_MODES.length]));
  const fs = $('#b-full');
  if(document.fullscreenEnabled && COARSE){
    fs.hidden = false;
    fs.addEventListener('click', ()=>{ if(document.fullscreenElement) document.exitFullscreen(); else screens.siege.requestFullscreen().catch(()=>{}); });
    document.addEventListener('fullscreenchange', ()=>fs.setAttribute('aria-pressed', String(!!document.fullscreenElement)));
  }
  // pause when the tab or app is hidden (a call, a notification, switching apps)
  document.addEventListener('visibilitychange', ()=>{
    if(!running || !WD || WD.over) return;
    if(document.hidden && !paused){ autoPaused = true; setPaused(true, false); }
    else if(!document.hidden && autoPaused){ setPaused(true); }
  });
  $('#btn-again').addEventListener('click', ()=>{ running=false; newCampaign(G.side, G.diff); });
  $('#btn-menu').addEventListener('click', ()=>{ running=false; toMenu(); });
}

/** Debug: jump straight to a siege with a sample army (for testing the 3D field). */
export function demo(side='att'){
  const D = {owned:{wall:1,tower:4,gate:1,moat:1,oil:1,archer:14,spear:10,maa:4}};
  const A = {owned:{inf:30,archer:12,sapper:5,ram:2,stower:2,catapult:2,treb:1,mantlet:2}};
  return {side, enemy:side==='def'?'att':'def', diff:'normal', day:7, final:true, log:[], P:side==='def'?D:A, A:side==='def'?A:D};
}
