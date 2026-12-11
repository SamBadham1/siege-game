// Run a whole campaign and siege with both sides on AI, with no rendering.
// Used by the tests and the window.__siege debug hook.
import { DAYS, AI_PLANS, DIFF } from '../core/config.js';
import { mulberry32, setRng, pick } from '../core/util.js';
import { setWD, WD } from '../core/state.js';
import { newSide, aiBuild, aiAssign, gather, aiHeadStart } from './campaign.js';
import { buildWorld, gateSeg } from './world.js';
import { step } from './sim.js';
import { STEP } from '../core/config.js';

export function simulate(seed, opts={}){
  setRng(mulberry32(seed));
  try {
    const D = newSide('def'), A = newSide('att');
    D.plan = opts.defPlan || pick(Object.keys(AI_PLANS.def)); A.plan = opts.attPlan || pick(Object.keys(AI_PLANS.att));
    let md = opts.defMult||1, ma = opts.attMult||1;
    // opts.diff = {ai:'att'|'def', level}: treat one side as the AI opponent of a player game
    // at that difficulty, as startCampaign/endDay do (gathering multiplier, Hard head start).
    if(opts.diff){
      const m = DIFF[opts.diff.level].ai, S = opts.diff.ai==='att' ? A : D;
      if(opts.diff.ai==='att') ma *= m; else md *= m;
      aiHeadStart(S, opts.diff.level);
    }
    for(let d=1; d<=DAYS; d++){ aiBuild(D,false); aiBuild(A,false); aiAssign(D); aiAssign(A); gather(D,md); gather(A,ma); }
    aiBuild(D,true); aiBuild(A,true);
    const w = buildWorld(D,A); w.headless = true; setWD(w);
    let n=0; while(!WD.over && n<20000){ step(STEP); n++; }
    return {winner:WD.winner, reason:WD.reason, t:Math.round(WD.t), def:D.plan, att:A.plan, lost:{att:WD.stats.att.lost+'/'+WD.stats.att.start, def:WD.stats.def.lost+'/'+WD.stats.def.start}, breaches:WD.works.breaches, gate:gateSeg().hp<=0};
  } finally {
    setWD(null); setRng(Math.random);
  }
}
