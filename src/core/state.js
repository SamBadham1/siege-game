// Mutable game-wide state shared between modules (ES live bindings).
/** Campaign: side, difficulty, day, player (P) and AI (A) stores. */
export let G = null;
export function setG(v){ G = v; }
/** The siege world currently being fought (null outside a siege). */
export let WD = null;
export function setWD(v){ WD = v; }
/** Short-lived order markers on the ground ({x, y, life, c}); drawn by the 3D view. */
export const marks = [];
