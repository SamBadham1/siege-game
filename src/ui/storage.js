// localStorage, or a stand-in that remembers nothing when the browser blocks it
// (some privacy modes throw on access). Used for the save and for remembered settings.
const NO_STORE = { getItem: () => null, setItem(){ throw new Error('no storage'); }, removeItem(){} };

export function storage(){
  try { return window.localStorage || NO_STORE; } catch { return NO_STORE; }
}

/** A remembered setting, or null. */
export function getPref(key){ try { return storage().getItem(key); } catch { return null; } }
/** Remember a setting. Returns false if the browser would not store it. */
export function setPref(key, value){ try { storage().setItem(key, String(value)); return true; } catch { return false; } }
