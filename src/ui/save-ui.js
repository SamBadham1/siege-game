// The browser side of saving: localStorage, the campaign id, and when to save.
// The save format and its checks live in src/game/save.js.
import { G } from '../core/state.js';
import { readSave, writeSave, clearSave } from '../game/save.js';
import { toast } from './dom.js';

function store(){ try { return window.localStorage; } catch { return null; } } // blocked in some privacy modes
const NO_STORE = { getItem: () => null, setItem(){ throw new Error('no storage'); }, removeItem(){} };
const storage = () => store() || NO_STORE;

let warned = false;
/** Save the current campaign (called at the start of every planning day). */
export function saveCampaign(){
  if(!G) return;
  if(!G.id) G.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  if(!writeSave(storage(), G) && !warned){ warned = true; toast('This browser would not save your campaign, so it cannot be continued later.', 4000); }
}

/** The saved campaign, or null. A broken save is deleted, with a toast saying so. */
export function loadCampaign(){
  const r = readSave(storage());
  if(r && r.error){ toast('Your saved campaign could not be loaded, so it was discarded.', 4000); return null; }
  return r ? r.g : null;
}

/** The siege is over: forget the save of this campaign (but never another tab's newer one). */
export function finishCampaign(){
  if(!G || !G.id) return; // demo sieges are never saved
  const r = readSave(storage());
  if(r && r.g && r.g.id === G.id) clearSave(storage());
}
