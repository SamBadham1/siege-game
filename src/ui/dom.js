// Screen switching and small DOM helpers shared by the UI modules.
import { $ } from '../core/util.js';

export const screens = {start:$('#scr-start'), plan:$('#scr-plan'), siege:$('#scr-siege'), end:$('#scr-end')};
/** Show one screen. The end card is shown over the battlefield. */
export function show(name){
  for(const k in screens) screens[k].hidden = (k!==name && !(name==='end' && k==='siege'));
  if(name==='end') screens.end.hidden = false;
}
export function setPressed(sel, attr, val){ document.querySelectorAll(sel).forEach(b=>b.setAttribute('aria-pressed', String(b.dataset[attr]===val))); }

let toastTimer = 0;
/** A short message: over the battlefield during a siege, otherwise at the top of the page. */
export function toast(msg, ms=2600){
  const el = screens.siege.hidden ? $('#notice') : $('#toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove('on'), ms);
}
export function hideToast(){ clearTimeout(toastTimer); for(const id of ['#toast','#notice']) $(id).classList.remove('on'); }
