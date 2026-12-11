// Game rules and balance. Values are unchanged from the original single-file game.
// Field coordinates are 2D (x east, y south) on a 1200 x 800 map; the 3D view maps them onto the ground plane.

export const DAYS = 6, CREWS = 5, SIEGE_SECS = 240, CAPTURE_SECS = 10;
export const RES = ['wood','stone','iron','gold','men'];
export const RES_LABEL = {wood:'Wood',stone:'Stone',iron:'Iron',gold:'Gold',men:'Men'};
export const SITES = [
  {id:'forest', name:'Forest',   res:'wood',  yield:10, note:'Fell and haul timber'},
  {id:'quarry', name:'Quarry',   res:'stone', yield:8,  note:'Cut and dress stone'},
  {id:'mine',   name:'Iron mine',res:'iron',  yield:5,  note:'Dig ore and smelt iron'},
  {id:'market', name:'Market',   res:'gold',  yield:8,  note:'Trade, tax and plunder'},
  {id:'village',name:'Villages', res:'men',   yield:2,  note:'Raise levies to fight'},
];
export const SIDE_BONUS = {def:{quarry:1.5}, att:{forest:1.5, village:1.5}};
export const DIFF = {easy:{ai:0.75,label:'Easy'}, normal:{ai:1,label:'Normal'}, hard:{ai:1.3,label:'Hard'}};

// Economy (Step 4): hire more crews and upgrade sites. Starting values; the balance pass tunes them.
export const MAX_CREWS = 8, UPGRADE_MULT = 1.5;
const ECONOMY = [
  {id:'crew',    grp:'Economy', name:'Hire a crew', desc:'One more work crew, up to eight. A crew hired today can work tonight.', cost:[{gold:25,men:2},{gold:40,men:3},{gold:60,men:4}], max:MAX_CREWS-CREWS, eco:true},
  {id:'sawmill', grp:'Economy', name:'Sawmill',      desc:'+50% wood from every forest crew.',  cost:{stone:15,iron:10}, max:1, eco:true, site:'forest'},
  {id:'dquarry', grp:'Economy', name:'Deep quarry',  desc:'+50% stone from every quarry crew.', cost:{wood:25,iron:10},  max:1, eco:true, site:'quarry'},
  {id:'shaft',   grp:'Economy', name:'Mine shaft',   desc:'+50% iron from every mine crew.',    cost:{wood:30,stone:15}, max:1, eco:true, site:'mine'},
  {id:'tpost',   grp:'Economy', name:'Trading post', desc:'+50% gold from every market crew.',  cost:{wood:20,stone:20}, max:1, eco:true, site:'market'},
  {id:'muster',  grp:'Economy', name:'Muster hall',  desc:'+50% men from every village crew.',  cost:{wood:20,gold:20},  max:1, eco:true, site:'village'},
];
/** Site id -> the upgrade item that raises its yield. */
export const SITE_UPGRADE = Object.fromEntries(ECONOMY.filter(i=>i.site).map(i=>[i.site, i.id]));
/** Resources the market exchange deals in (men cannot be traded). */
export const TRADE_RES = ['wood','stone','iron','gold'];

export const CATALOG = {
  def: [
    {id:'wall',  grp:'Works', name:'Upgrade walls', desc:'Timber palisade, then stone curtain, then reinforced curtain. Each tier roughly doubles wall strength.', cost:[{stone:60,wood:20},{stone:90,iron:25}], max:2},
    {id:'tower', grp:'Works', name:'Tower', desc:'Stone tower manned by bowmen. Shoots anything in range.', cost:{stone:40,wood:15}, max:6},
    {id:'gate',  grp:'Works', name:'Reinforce gate', desc:'Iron bands and a second door. +300 gate strength.', cost:{wood:20,iron:15}, max:3},
    {id:'moat',  grp:'Works', name:'Moat', desc:'Flooded ditch around the walls. Troops wade at half speed, engines crawl.', cost:{gold:40,wood:10}, max:1},
    {id:'oil',   grp:'Works', name:'Boiling oil', desc:'Cauldron above the gate. Scalds everything at the gate, three pours each.', cost:{iron:15,gold:15}, max:3},
    {id:'archer',grp:'Garrison', name:'Archer', desc:'Shoots from the wall walk with extra range and half damage taken from arrows.', cost:{men:1,wood:6,gold:4}, max:40, unit:true},
    {id:'spear', grp:'Garrison', name:'Spearman', desc:'Holds breaches. Triple damage against siege engines.', cost:{men:1,wood:4,iron:4}, max:40, unit:true},
    {id:'maa',   grp:'Garrison', name:'Man-at-arms', desc:'Armoured veteran. Slow but very hard to kill.', cost:{men:1,iron:10,gold:8}, max:40, unit:true},
    ...ECONOMY,
  ],
  att: [
    {id:'ram',     grp:'Siege engines', name:'Battering ram', desc:'Roofed ram for the gate. Arrows barely scratch it.', cost:{wood:50,iron:10}, max:3},
    {id:'stower',  grp:'Siege engines', name:'Siege tower', desc:'Rolls up to a wall so your troops can climb over it.', cost:{wood:70,iron:10}, max:3},
    {id:'catapult',grp:'Siege engines', name:'Catapult', desc:'Hurls stones at walls and towers from beyond bowshot.', cost:{wood:40,stone:10,iron:10}, max:4},
    {id:'treb',    grp:'Siege engines', name:'Trebuchet', desc:'Longest range and heaviest blows. Slow to move and reload.', cost:{wood:70,iron:20,gold:20}, max:2},
    {id:'mantlet', grp:'Siege engines', name:'Mantlets', desc:'Wheeled wooden shields. Each cuts arrow damage to your troops by 10%.', cost:{wood:20}, max:4},
    {id:'inf',     grp:'Army', name:'Infantry', desc:'Sword and shield. The bulk of any assault.', cost:{men:1,iron:6,gold:2}, max:60, unit:true},
    {id:'archer',  grp:'Army', name:'Archer', desc:'Picks defenders off the walls.', cost:{men:1,wood:6,gold:4}, max:40, unit:true},
    {id:'sapper',  grp:'Army', name:'Sapper', desc:'Digs under walls. A poor fighter, but tears stone apart.', cost:{men:1,iron:4,gold:6}, max:20, unit:true},
    ...ECONOMY,
  ],
};
export const START = {
  def:{res:{wood:40,stone:40,iron:28,gold:35,men:10}, owned:{spear:8,archer:8,maa:2}},
  att:{res:{wood:40,stone:10,iron:30,gold:30,men:10}, owned:{inf:13,archer:5}},
};
// Each plan: first military wish, then a crew and the upgrade that feeds the plan, a second crew later.
export const AI_PLANS = {
  def:{
    walls:   ['wall','crew','dquarry','tower','tower','gate','crew','archer','tower','spear','wall','oil','maa','archer','moat','tower','gate'],
    towers:  ['tower','crew','dquarry','tower','gate','crew','tower','oil','archer','tower','spear','wall','archer','tower','maa','moat','gate'],
    garrison:['archer','crew','shaft','spear','gate','crew','archer','maa','tower','spear','oil','archer','maa','wall','moat','spear','tower'],
  },
  att:{
    bombard: ['catapult','crew','sawmill','inf','treb','crew','catapult','archer','mantlet','ram','inf','catapult','sapper','inf','archer'],
    assault: ['ram','crew','muster','inf','inf','inf','crew','mantlet','archer','inf','inf','mantlet','inf','stower','inf','catapult'],
    swarm:   ['inf','crew','muster','archer','ram','crew','inf','sapper','inf','mantlet','archer','inf','stower','inf','catapult'],
  },
};
export const AI_FILLER = {def:['archer','spear','maa','archer','spear'], att:['inf','archer','inf','sapper','inf']};

export const UNITS = {
  inf:     {name:'Infantry', hp:70,  dmg:9,  range:12,  cd:1.0, speed:34, wall:3,  r:6},
  archer:  {name:'Archer',   hp:35,  dmg:6,  range:185, cd:1.7, speed:32, wall:0,  r:5.5, ranged:true},
  sapper:  {name:'Sapper',   hp:45,  dmg:4,  range:12,  cd:1.2, speed:30, wall:16, r:6},
  spear:   {name:'Spearman', hp:80,  dmg:10,  range:15,  cd:1.1, speed:30, wall:0,  r:6, vsEngine:3},
  maa:     {name:'Man-at-arms', hp:120, dmg:14, range:13, cd:1.1, speed:27, wall:0, r:7, armor:0.35},
  ram:     {name:'Battering ram', hp:520, dmg:0, range:16, cd:2.6, speed:14, gateDmg:50, wall:18, r:13, engine:true, arrowResist:0.85},
  stower:  {name:'Siege tower', hp:750, dmg:0, range:0, cd:1, speed:12, r:15, engine:true, arrowResist:0.65},
  catapult:{name:'Catapult', hp:220, dmg:12, sdmg:50,  range:320, cd:6, speed:13, r:11, engine:true, arrowResist:0.3, splash:34, artillery:true},
  treb:    {name:'Trebuchet',hp:260, dmg:18, sdmg:110, range:440, minRange:120, cd:9, speed:9, r:14, engine:true, arrowResist:0.3, splash:40, artillery:true},
};
export const PLURAL = {tower:'Towers', gate:'Gate reinforcements', oil:'Oil cauldrons', moat:'Moat', mantlet:'Mantlets', inf:'Infantry', archer:'Archers', sapper:'Sappers', spear:'Spearmen', maa:'Men-at-arms', ram:'Rams', stower:'Siege towers', catapult:'Catapults', treb:'Trebuchets'};

export const W = 1200, H = 800, WX = 760, NY = 170, SY = 630, CLIFF = 1180;
export const KEEP = {x:1060, y:400, r:62};
export const GATE_C = 400;
export const TOWER_SLOTS = [{x:WX,y:352},{x:WX,y:448},{x:WX,y:NY},{x:WX,y:SY},{x:975,y:NY},{x:975,y:SY}];
export const TOWER_RANGE = 230, TOWER_DMG = 10, TOWER_CD = 1.5, TOWER_HP = 480;
export const TIER_MULT = [1, 2.1, 3.4], TIER_NAME = ['Timber palisade','Stone curtain','Reinforced curtain'];
export const COL = {att:'#b5402f', def:'#3a6896', attDk:'#5e1a12', defDk:'#16314d', light:'#f3ead2'};
export const STEP = 1/30; // fixed simulation step (seconds)
