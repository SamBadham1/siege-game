// Start screen and the six-day planning screen.
import { DAYS, RES, RES_LABEL, SITES, SIDE_BONUS, DIFF, CATALOG, PLURAL, TIER_NAME, TOWER_SLOTS, W, H, SITE_UPGRADE, TRADE_RES } from '../core/config.js';
import { $, mulberry32, withSeed } from '../core/util.js';
import { G, setG } from '../core/state.js';
import { startCampaign, endDay, siteYield, costOf, canAfford, crewsUsed, crewCap, assignCrew, buyItem, undoItem, moveTower, setSpearPost, setTarget, tradeLot, trade, undoTrade } from '../game/campaign.js';
import { buildWorld, towerSlots, WALL_CHOICES } from '../game/world.js';
import { paint } from '../render2d/map2d.js';
import { screens, show, setPressed } from './dom.js';
import { beginSiege } from './siege.js';
import { saveCampaign, loadCampaign } from './save-ui.js';

// ---- start screen ----
let pickSide = 'def', pickDiff = 'normal';
let heroW = null;
function heroWorld(){
  const D = {owned:{wall:1,tower:4,gate:1,moat:1,oil:1,archer:10,spear:8,maa:4}};
  const A = {owned:{inf:24,archer:10,sapper:4,ram:2,stower:2,catapult:2,treb:1,mantlet:2}};
  const w = withSeed(3, ()=>buildWorld(D,A));
  w.units.forEach(u=>{ if(u.team==='att'){ u.x += 120; } });
  return w;
}
export function paintHero(){ if(screens.start.hidden) return; if(!heroW) heroW = heroWorld(); paint($('#hero'), heroW); }

export function newCampaign(side, diff){ startCampaign(side, diff); saveCampaign(); selTower = null; show('plan'); renderPlan(); }
export function toMenu(){ setG(null); show('start'); refreshContinue(); requestAnimationFrame(paintHero); }

// ---- continue a saved campaign ----
/** Show the Continue button if there is a save that loads (a broken one is discarded with a toast). */
function refreshContinue(){
  const g = loadCampaign(), b = $('#btn-continue');
  b.hidden = !g;
  if(g) b.textContent = `Continue ${g.final ? 'on the siege day' : `day ${g.day} of ${DAYS}`}, ${g.side==='def'?'defending':'besieging'} (${DIFF[g.diff].label})`;
}
function continueCampaign(){
  const g = loadCampaign();
  if(!g){ refreshContinue(); return; }
  setG(g); selTower = null; show('plan'); renderPlan();
}

// ---- planning screen ----
function costHtml(c, res){
  if(!c) return '<span class="c">Fully built</span>';
  return RES.filter(r=>c[r]).map(r=>`<span class="c ${res[r]<c[r]?'short':''}" title="${RES_LABEL[r]}"><span class="dot d-${r}"></span>${c[r]} ${RES_LABEL[r].toLowerCase()}</span>`).join('');
}
export function renderPlan(){
  const P = G.P, side = G.side;
  const daysLeft = DAYS - G.day + 1;
  $('#ph-side').textContent = (side==='def'?'Defending Harrowmere':'Besieging Harrowmere') + ' · ' + DIFF[G.diff].label;
  $('#ph-day').textContent = G.final ? 'The day of the siege' : `Day ${G.day} of ${DAYS}`;
  $('#ph-march').textContent = G.final ? (side==='def' ? 'The enemy is at the gates. Spend what is left, then man the walls.' : 'The walls are in sight. Spend what is left, then begin the assault.')
    : (side==='def' ? `The enemy host is ${daysLeft} day${daysLeft>1?'s':''}' march away.` : `${daysLeft} day${daysLeft>1?'s':''}' march to Harrowmere.`);
  const inc = {}; if(!G.final) for(const s of SITES){ const n=(P.workers[s.id]||0)*siteYield(side,s,1,P.owned); if(n) inc[s.res]=(inc[s.res]||0)+n; }
  $('#stock').innerHTML = RES.map(r=>`<div class="chip"><span class="k"><span class="dot d-${r}"></span>${RES_LABEL[r]}</span><span class="v">${P.res[r]}</span><span class="inc">${inc[r]?'+'+inc[r]+' tonight':'&nbsp;'}</span></div>`).join('');
  const used = crewsUsed(P), cap = crewCap(P);
  $('#gather-hint').textContent = G.final ? 'No time left to gather. Whatever is in your stores is all you have.' : 'Each crew works one site for the day. Yields arrive when you end the day.';
  $('#crews').innerHTML = G.final ? '' : `${Array.from({length:cap},(_,i)=>`<i class="${i<used?'on':''}"></i>`).join('')}<span>&nbsp;${cap-used} of ${cap} crews idle</span>`;
  $('#sites').innerHTML = SITES.map(s=>{
    const n = P.workers[s.id]||0, y = siteYield(side,s,1,P.owned), bonus = (SIDE_BONUS[side][s.id]||1)>1, up = !!P.owned[SITE_UPGRADE[s.id]];
    return `<div class="site"><div><div class="nm"><span class="dot d-${s.res}"></span>${s.name}${bonus?' <span class="bonus">+50%</span>':''}${up?' <span class="bonus">upgraded</span>':''}</div><div class="sub">${s.note} · ${y} ${RES_LABEL[s.res].toLowerCase()} per crew</div></div>
      <div class="stepper"><button data-w="${s.id}" data-dw="-1" ${G.final||n<=0?'disabled':''} aria-label="Remove a crew from ${s.name}">−</button><span class="n">${n}</span><button data-w="${s.id}" data-dw="1" ${G.final||used>=cap?'disabled':''} aria-label="Add a crew to ${s.name}">+</button></div></div>`;
  }).join('');
  const groups = {};
  for(const it of CATALOG[side]) (groups[it.grp] = groups[it.grp]||[]).push(it);
  $('#catalog').innerHTML = Object.entries(groups).map(([gname,items])=>`<div class="cat-group"><div class="cat-label">${gname}</div>${items.map(it=>{
    const n = P.owned[it.id]||0, c = n<it.max ? costOf(it,P.owned) : null, ok = c && canAfford(P.res,c) && !(it.eco && G.final), today = P.today[it.id]||0;
    const nm = it.id==='wall' ? `Walls: ${TIER_NAME[n]}` : it.name;
    const own = it.id==='wall' ? `tier ${n+1} of 3` : it.id==='crew' ? `${n} of ${it.max} hired` : (it.unit ? `${n} in service` : `${n} of ${it.max}`);
    return `<div class="item"><div><div class="nm">${nm}<span class="own">${own}</span></div><div class="ds">${it.desc}</div><div class="cost">${costHtml(c,P.res)}</div></div>
      <div class="it-act"><button class="btn sm" data-sell="${it.id}" ${today?'':'disabled'} aria-label="Undo one ${it.name}">Undo</button><button class="btn" data-buy="${it.id}" ${ok?'':'disabled'}>${it.unit?'Recruit':it.id==='crew'?'Hire':(it.id==='wall'?'Upgrade':'Build')}</button></div></div>`;
  }).join('')}</div>`).join('');
  const f = CATALOG[side].filter(it=>P.owned[it.id] && it.id!=='wall' && !it.eco).map(it=>{
    const n = P.owned[it.id], nm = n>1 && PLURAL[it.id] ? PLURAL[it.id] : (it.id==='mantlet' ? (n>1?'mantlets':'mantlet') : it.name);
    return `${n} ${nm.toLowerCase()}`; });
  if(side==='def') f.unshift(TIER_NAME[P.owned.wall||0].toLowerCase());
  $('#forces').innerHTML = `<b>Yours:</b> ${f.join(', ') || 'nothing yet'}.`;
  renderMarket();
  renderLayout();
  renderScout();
  $('#log').innerHTML = G.log.slice(0,14).map(l=>`<li>${l}</li>`).join('');
  $('#btn-end').textContent = G.final ? (side==='def'?'Man the walls':'Begin the assault') : (G.day===DAYS ? 'End the last day' : 'End day');
  $('#pf-note').textContent = G.final ? 'The siege plays out in real time in 3D. Your troops fight on their own, and you can take command whenever you like.' : (used<cap ? `${cap-used} crew${cap-used>1?'s are':' is'} idle.` : '');
  requestAnimationFrame(paintPreview);
}
function scoutValue(id, n){
  if(G.diff==='easy') return String(n);
  const h = mulberry32((id.length*131 + G.day*977 + id.charCodeAt(0)*13) | 0)();
  if(G.diff==='normal'){ if(n===0) return h<.8?'0':'1?'; const v=Math.max(0,n+Math.round((h-.5)*2*Math.max(1,n*.3))); return '≈ '+v; }
  return n===0 ? (h<.7?'none seen':'a few?') : n<=2 ? 'a few' : n<=6 ? 'several' : 'many';
}
function renderScout(){
  const A = G.A, en = G.enemy;
  const rows = CATALOG[en].filter(it=>it.id!=='wall' && !it.eco).map(it=>`<div><span>${PLURAL[it.id]||it.name}</span><b>${scoutValue(it.id, A.owned[it.id]||0)}</b></div>`);
  if(en==='def') rows.unshift(`<div><span>Walls</span><b>${G.diff==='hard'?'unclear':TIER_NAME[A.owned.wall||0].split(' ')[0].toLowerCase()}</b></div>`);
  $('#scout').innerHTML = rows.join('') + `<div class="none">${G.diff==='easy'?'Your scouts got close. These counts are exact.':G.diff==='normal'?'Counts are estimates from a distance.':'Your scouts could not get close. Expect surprises.'}</div>`;
}
function previewWorld(){
  const P = G.P;
  const base = {def:{owned:{wall:0}}, att:{owned:{}}};
  const D = G.side==='def' ? P : base.def, A = G.side==='att' ? P : base.att;
  return withSeed(11, ()=>buildWorld(D,A));
}

// ---- market exchange ----
let tradeFrom = 'wood', tradeTo = 'iron';
function renderMarket(){
  const P = G.P;
  if(tradeFrom===tradeTo) tradeTo = TRADE_RES.find(r=>r!==tradeFrom);
  const t = tradeLot(tradeFrom, tradeTo), k = tradeFrom+'>'+tradeTo, done = P.trades[k]||0;
  const seg = (attr, cur, lbl) => `<div class="seg" role="group" aria-label="${lbl}">${TRADE_RES.map(r=>
    `<button data-${attr}="${r}" aria-pressed="${cur===r}" ${attr==='get'&&r===tradeFrom?'disabled':''}><span class="dot d-${r}"></span>${RES_LABEL[r]}</button>`).join('')}</div>`;
  $('#market').innerHTML = `<div class="lbl">Market exchange</div>
    <p class="hint">Trade two days' work of one resource for one day's work of another. Men cannot be traded.</p>
    <div class="trade-row"><span class="tlbl">Give</span>${seg('give', tradeFrom, 'Resource to give')}</div>
    <div class="trade-row"><span class="tlbl">Get</span>${seg('get', tradeTo, 'Resource to get')}</div>
    <div class="trade-act"><span class="deal">${t.give[tradeFrom]} ${RES_LABEL[tradeFrom].toLowerCase()} for ${t.get[tradeTo]} ${RES_LABEL[tradeTo].toLowerCase()}${done?` · ${done} today`:''}</span>
      <button class="btn sm" data-untrade ${done && canAfford(P.res,t.get)?'':'disabled'}>Undo</button><button class="btn" data-trade ${canAfford(P.res,t.give)?'':'disabled'}>Trade</button></div>`;
}

// ---- layout: tower slots on the map, spear post and assault target as buttons ----
const WALL_NAME = {w0:'North end', w1:'North of gate', w3:'South of gate', w4:'South end'};
let selTower = null;   // slot index of the tower picked up on the map, or null
let previewXf = null;  // {s,ox,oy} from the last paint, to turn taps into field coordinates
function renderLayout(){
  const P = G.P, el = $('#layout');
  if(selTower!==null && !(G.side==='def' && towerSlots(P).includes(selTower))) selTower = null;
  const seg = (attr, cur, first) => `<div class="seg" role="group">${[[null, first], ...WALL_CHOICES.map(id=>[id, WALL_NAME[id]])].map(([id,nm])=>
    `<button data-${attr}="${id||''}" aria-pressed="${cur===id}">${nm}</button>`).join('')}</div>`;
  if(G.side==='def'){
    const n = towerSlots(P).length;
    const hint = !n ? 'Build towers, then place them on the map.'
      : selTower===null ? 'Tap a tower on the map, then an empty slot, to move it.' : 'Now tap an empty slot (dashed ring) to move the tower there.';
    el.innerHTML = `<p class="hint" id="layout-hint">${hint}</p><div class="lbl" id="lbl-post">Spearmen hold</div>${seg('post', P.layout.spears, 'The gate')}`;
    el.querySelector('.seg').setAttribute('aria-labelledby','lbl-post');
  } else {
    el.innerHTML = `<div class="lbl" id="lbl-target">The assault falls on</div>${seg('target', P.layout.target, "Captains' choice")}`;
    el.querySelector('.seg').setAttribute('aria-labelledby','lbl-target');
  }
}
function previewOverlay(w){
  const P = G.P;
  if(G.side==='att'){
    const t = P.layout.target;
    return t ? {target:w.segs.find(s=>s.id===t)} : null;
  }
  const used = towerSlots(P); if(!used.length) return null;
  const rings = TOWER_SLOTS.map((s,i)=>!used.includes(i) ? {x:s.x, y:s.y, kind:'free'} : i===selTower ? {x:s.x, y:s.y, kind:'sel'} : null).filter(Boolean);
  return {rings};
}
export function paintPreview(){ if(screens.plan.hidden || !G) return; const w = previewWorld(); previewXf = paint($('#preview'), w, previewOverlay(w)); }
/** The tower slot under a tap on the preview, or -1. */
function slotAt(e){
  if(!previewXf) return -1;
  const r = $('#preview').getBoundingClientRect();
  const x = (e.clientX - r.left - previewXf.ox) / previewXf.s, y = (e.clientY - r.top - previewXf.oy) / previewXf.s;
  if(x<0 || y<0 || x>W || y>H) return -1;
  let best = -1, bd = 30; // generous radius in field units, so a fingertip finds the slot
  TOWER_SLOTS.forEach((s,i)=>{ const d = Math.hypot(s.x-x, s.y-y); if(d<bd){ bd=d; best=i; } });
  return best;
}
function onPreviewTap(e){
  if(!G || G.side!=='def') return;
  const i = slotAt(e), used = towerSlots(G.P);
  if(i>=0 && used.includes(i)) selTower = selTower===i ? null : i;
  else if(i>=0 && selTower!==null) { moveTower(selTower, i); selTower = null; }
  else selTower = null;
  renderPlan();
}

export function initPlanUI(){
  document.querySelectorAll('.side-card').forEach(b=>b.addEventListener('click',()=>{ pickSide=b.dataset.side; setPressed('.side-card','side',pickSide); }));
  document.querySelectorAll('#diff button').forEach(b=>b.addEventListener('click',()=>{ pickDiff=b.dataset.d; setPressed('#diff button','d',pickDiff); }));
  $('#btn-start').addEventListener('click', ()=>newCampaign(pickSide, pickDiff));
  $('#btn-continue').addEventListener('click', continueCampaign);
  refreshContinue();
  $('#sites').addEventListener('click', e=>{
    const b = e.target.closest('button[data-w]'); if(!b || b.disabled) return;
    if(assignCrew(b.dataset.w, +b.dataset.dw)) renderPlan();
  });
  $('#catalog').addEventListener('click', e=>{
    const b = e.target.closest('button[data-buy],button[data-sell]'); if(!b || b.disabled) return;
    if(b.dataset.buy ? buyItem(b.dataset.buy) : undoItem(b.dataset.sell)) renderPlan();
  });
  $('#preview').addEventListener('click', onPreviewTap);
  $('#preview').addEventListener('pointermove', e=>{
    const movable = G && G.side==='def' && towerSlots(G.P).length && slotAt(e)>=0;
    $('#preview').style.cursor = movable ? 'pointer' : '';
  });
  $('#market').addEventListener('click', e=>{
    const b = e.target.closest('button'); if(!b || b.disabled) return;
    if(b.dataset.give){ tradeFrom = b.dataset.give; }
    else if(b.dataset.get){ tradeTo = b.dataset.get; }
    else if('trade' in b.dataset){ if(!trade(tradeFrom, tradeTo)) return; }
    else if('untrade' in b.dataset){ if(!undoTrade(tradeFrom, tradeTo)) return; }
    else return;
    renderPlan();
  });
  $('#layout').addEventListener('click', e=>{
    const b = e.target.closest('button[data-post],button[data-target]'); if(!b) return;
    const ok = 'post' in b.dataset ? setSpearPost(b.dataset.post||null) : setTarget(b.dataset.target||null);
    if(ok) renderPlan();
  });
  $('#btn-end').addEventListener('click', ()=>{ if(G.final) beginSiege(); else { endDay(); saveCampaign(); renderPlan(); } });
  $('#btn-quit').addEventListener('click', toMenu);
  window.addEventListener('resize', ()=>{ paintHero(); paintPreview(); });
  requestAnimationFrame(paintHero);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(()=>{ paintHero(); });
}
