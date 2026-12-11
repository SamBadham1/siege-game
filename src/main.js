// Entry point: fonts, styles, UI wiring and the debug hook.
import '@fontsource/im-fell-english-sc/latin-400.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-800.css';
import './styles.css';
import { setG } from './core/state.js';
import { simulate } from './game/headless.js';
import { initPlanUI } from './ui/plan.js';
import { initSiegeUI, beginSiege, demo } from './ui/siege.js';
import { initHelp } from './ui/help.js';
import { renderStats, R } from './render3d/index.js';

initPlanUI();
initSiegeUI();
initHelp();

// Console helpers for testing: __siege.demo('def'), __siege.simulate(42), __siege.stats()
window.__siege = {
  simulate,
  demo(side='att'){ setG(demo(side)); beginSiege(); },
  stats: renderStats,
  get R(){ return R; },
};
