// Run a whole campaign and siege with both sides on AI, with no rendering.
// Used by the tests and the window.__siege debug hook.
import { DAYS, AI_PLANS } from '../core/config.js';
import { mulberry32, setRng, pick } from '../core/util.js';
import { setWD, WD } from '../core/state.js';
import { newSide, aiBuild, aiAssign, gather } from './campaign.js';
import { buildWorld, gateSeg } from './world.js';
import { step } from './sim.js';
import { STEP } from '../core/config.js';

export function simulate(seed, opts={}){
  setRng(mulberry32(seed));
  try {
    const D = newSide('def'), A = newSide('att');
    D.plan = opts.defPlan || pick(Object.keys(AI_PLANS.def)); A.plan = opts.attPlan || pick(Object.keys(AI_PLANS.att));
    const md = opts.defMult||1, ma = opts.attMult||1;
    for(let d=1; d<=DAYS; d++){ aiBuild(D,false); aiBuild(A,false); aiAssign(D); aiAssign(A); gather(D,md); gather(A,ma); }
    aiBuild(D,true); aiBuild(A,true);
    const w = buildWorld(D,A); w.headless = true; setWD(w);
    let n=0; while(!WD.over && n<20000){ step(STEP); n++; }
    return {winner:WD.winner, reason:WD.reason, t:Math.round(WD.t), def:D.plan, att:A.plan, lost:{att:WD.stats.att.lost+'/'+WD.stats.att.start, def:WD.stats.def.lost+'/'+WD.stats.def.start}, breaches:WD.works.breaches, gate:gateSeg().hp<=0};
  } finally {
    setWD(null); setRng(Math.random);
  }
}
