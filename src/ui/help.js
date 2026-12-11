// The "How to play" panel: a modal <dialog> opened by the Help button on every
// screen. It opens on its own on the first visit only; closing it is remembered.
import { $ } from '../core/util.js';
import { getPref, setPref } from './storage.js';

export const HELP_SEEN_KEY = 'harrowmere.helpSeen';
const dlg = $('#help');

/** Is the panel open? (The siege ignores its keyboard shortcuts while it is.) */
export const helpOpen = () => dlg.open;

/** Open the panel at the section for this screen: 'start', 'plan' or 'siege'. */
export function openHelp(section = 'start'){
  if(!dlg.open) dlg.showModal();
  const body = $('#help-body'), target = $(`#help-${section}`);
  body.scrollTop = target && section !== 'start' ? target.offsetTop : 0; // #help-body is position:relative
}

export function initHelp(){
  document.querySelectorAll('button[data-help]').forEach(b => b.addEventListener('click', () => openHelp(b.dataset.help)));
  $('#help-close').addEventListener('click', () => dlg.close());
  // a click or tap on the dimmed backdrop (the dialog element itself, outside its card) closes it
  dlg.addEventListener('click', e => { if(e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => setPref(HELP_SEEN_KEY, '1'));
  if(!getPref(HELP_SEEN_KEY)) openHelp('start');
}
