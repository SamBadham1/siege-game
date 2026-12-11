// Synthesised sound effects (Web Audio): every sound is built from noise and
// oscillators, so there are no audio files. Browsers only allow sound after the
// player has clicked, tapped or pressed a key, so the AudioContext is created at
// the first such gesture and never before. Nothing here runs at import time, so
// the module also loads in Node (test/sound.test.js checks the sound names).

const LEVEL = 0.55;          // master volume
const MAX_VOICES = 14;       // sounds playing at once; more are dropped
const MIN_GAP = {impact:0.07, bigImpact:0.12, ram:0.09, oil:0.5}; // seconds between repeats of one sound
let ctx = null, master = null, muted = false, voices = 0;
const lastAt = {};
/** Counts for checking in the browser: __siege.sound.stats */
export const stats = { played:{}, dropped:0 };

// ---- building blocks: each takes the context, so the same code renders offline ----
const noiseBufs = new WeakMap();
function noiseBuf(ac){
  let b = noiseBufs.get(ac);
  if(!b){
    b = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate);
    const d = b.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    noiseBufs.set(ac, b);
  }
  return b;
}
/** A gain envelope into `out`: up to `peak` in `a` seconds, then down over `dec`. */
function env(ac, out, t, peak, a, dec){
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t+a);
  g.gain.exponentialRampToValueAtTime(0.0001, t+a+dec);
  g.connect(out); return g;
}
/** Filtered noise for `dur` seconds; the filter may sweep to `f1`. Returns the filter to connect on. */
function noise(ac, t, dur, type, f0, q=0.7, f1){
  const s = ac.createBufferSource(); s.buffer = noiseBuf(ac); s.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); if(f1) f.frequency.exponentialRampToValueAtTime(f1, t+dur);
  s.connect(f); s.start(t, Math.random()*1.5); s.stop(t+dur+0.05);
  return f;
}
/** An oscillator for `dur` seconds, its pitch sliding from f0 to f1. */
function tone(ac, t, dur, type, f0, f1){
  const o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if(f1) o.frequency.exponentialRampToValueAtTime(f1, t+dur);
  o.start(t); o.stop(t+dur+0.05);
  return o;
}
/** A brass-like note: two detuned saws through an opening low-pass filter. */
function horn(ac, out, t, f, dur, v){
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(2000, t+0.07); lp.frequency.exponentialRampToValueAtTime(700, t+dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t+0.05);
  g.gain.setValueAtTime(v, t+dur*0.55); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  lp.connect(g); g.connect(out);
  for(const d of [-7, 7]){ const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t+dur+0.05); }
}
function drum(ac, out, t, v){
  tone(ac, t, 0.45, 'sine', 95, 42).connect(env(ac, out, t, v, 0.004, 0.45));
  noise(ac, t, 0.2, 'lowpass', 400).connect(env(ac, out, t, v*0.4, 0.002, 0.18));
}
function rubble(ac, out, t, v, len){
  noise(ac, t, len, 'lowpass', 650, 0.7, 70).connect(env(ac, out, t, v, 0.02, len-0.05));
  tone(ac, t, 0.9, 'sine', 62, 24).connect(env(ac, out, t, v*0.9, 0.01, 0.9));
  for(let i=0;i<8;i++){ const ti = t+0.05+Math.random()*len*0.6; noise(ac, ti, 0.14, 'bandpass', 700+Math.random()*1600, 2).connect(env(ac, out, ti, v*(0.2+Math.random()*0.25), 0.003, 0.12)); }
}

/** Every sound: (context, output node, start time, volume) → length in seconds. */
export const SOUNDS = {
  impact(ac, out, t, v){   // a catapult stone lands
    tone(ac, t, 0.3, 'sine', 115, 40).connect(env(ac, out, t, v*0.8, 0.004, 0.3));
    noise(ac, t, 0.35, 'lowpass', 1000, 0.7, 180).connect(env(ac, out, t, v*0.55, 0.004, 0.33));
    return 0.4;
  },
  bigImpact(ac, out, t, v){ // a trebuchet stone lands
    tone(ac, t, 0.55, 'sine', 85, 26).connect(env(ac, out, t, v, 0.005, 0.55));
    noise(ac, t, 0.7, 'lowpass', 800, 0.7, 110).connect(env(ac, out, t, v*0.75, 0.005, 0.65));
    return 0.75;
  },
  ram(ac, out, t, v){      // a ram strikes the gate or a wall
    tone(ac, t, 0.2, 'sine', 78, 38).connect(env(ac, out, t, v, 0.003, 0.2));
    tone(ac, t, 0.09, 'triangle', 230, 140).connect(env(ac, out, t, v*0.3, 0.002, 0.08));
    noise(ac, t, 0.12, 'bandpass', 520, 1.2).connect(env(ac, out, t, v*0.45, 0.002, 0.11));
    return 0.25;
  },
  breach(ac, out, t, v){   // a wall section comes down
    rubble(ac, out, t, v, 2.0);
    return 2.1;
  },
  collapse(ac, out, t, v){ // a tower falls
    rubble(ac, out, t, v, 2.4); rubble(ac, out, t+0.35, v*0.6, 1.6);
    return 2.5;
  },
  gate(ac, out, t, v){     // the gate splinters and falls
    noise(ac, t, 0.22, 'highpass', 1600).connect(env(ac, out, t, v*0.7, 0.001, 0.2));
    for(let i=0;i<5;i++){ const ti = t+0.03+i*0.07+Math.random()*0.04; noise(ac, ti, 0.08, 'bandpass', 1800+Math.random()*1200, 3).connect(env(ac, out, ti, v*0.35, 0.001, 0.07)); }
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(env(ac, out, t+0.05, v*0.25, 0.08, 0.8));
    tone(ac, t+0.05, 0.9, 'sawtooth', 150, 55).connect(lp);
    tone(ac, t+0.45, 0.7, 'sine', 70, 28).connect(env(ac, out, t+0.45, v, 0.005, 0.7));
    noise(ac, t+0.45, 1.4, 'lowpass', 600, 0.7, 80).connect(env(ac, out, t+0.45, v*0.7, 0.01, 1.35));
    return 2.0;
  },
  oil(ac, out, t, v){      // boiling oil poured from the gatehouse
    noise(ac, t, 0.3, 'lowpass', 1400, 0.7, 300).connect(env(ac, out, t, v*0.5, 0.01, 0.28));
    noise(ac, t+0.08, 1.5, 'highpass', 3500).connect(env(ac, out, t+0.08, v*0.3, 0.12, 1.35));
    return 1.6;
  },
  victory(ac, out, t, v){  // a rising horn call
    drum(ac, out, t, v*0.7);
    [[0, 261.6, 0.22], [0.2, 329.6, 0.22], [0.4, 392.0, 0.3], [0.68, 523.3, 1.4]].forEach(([d, f, len]) => horn(ac, out, t+d, f, len, v*0.22));
    drum(ac, out, t+0.68, v*0.8);
    return 2.2;
  },
  defeat(ac, out, t, v){   // a slow falling call over a muffled drum
    [[0, 220.0, 0.6], [0.55, 174.6, 0.6], [1.1, 146.8, 1.7]].forEach(([d, f, len]) => horn(ac, out, t+d, f, len, v*0.18));
    drum(ac, out, t, v*0.6); drum(ac, out, t+1.1, v*0.7);
    return 2.9;
  },
};

// ---- the live context ----
function unlock(){
  if(!ctx){
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = muted ? 0 : LEVEL; master.connect(comp);
  }
  if(ctx.state !== 'running') ctx.resume().catch(()=>{});
}
/** Listen for the first gesture. Later gestures resume the sound if the browser
 *  suspended it (a phone call, the app going to the background). */
export function initAudio(){
  for(const ev of ['pointerup', 'keydown']) window.addEventListener(ev, unlock, { capture:true });
}

export function setMuted(m){
  muted = !!m;
  if(master) master.gain.setTargetAtTime(muted ? 0 : LEVEL, ctx.currentTime, 0.02);
}
export const isMuted = () => muted;

/** Play a sound now. `pan` runs from -1 (left) to 1 (right). Returns whether it played. */
export function play(name, { pan = 0, vol = 1 } = {}){
  const fn = SOUNDS[name];
  if(!fn || muted || !ctx || ctx.state !== 'running') return false;
  const now = ctx.currentTime;
  if(now - (lastAt[name] ?? -1e9) < (MIN_GAP[name] || 0) || voices >= MAX_VOICES){ stats.dropped++; return false; }
  lastAt[name] = now;
  const out = ctx.createGain(); out.gain.value = vol;
  let tail = out;
  if(ctx.createStereoPanner){ const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(p); tail = p; }
  tail.connect(master);
  const len = fn(ctx, out, now + 0.01, 1);
  voices++; stats.played[name] = (stats.played[name] || 0) + 1;
  setTimeout(() => { voices--; tail.disconnect(); }, (len + 0.3) * 1000);
  return true;
}

/** For checks: the state of the live context ('none' before the first gesture). */
export const audioState = () => ctx ? ctx.state : 'none';

/** For checks: render one sound offline and measure it (no speakers needed). */
export async function measure(name){
  const sr = 22050, len = 3.2;
  const ac = new OfflineAudioContext(1, Math.ceil(sr*len), sr);
  const dur = SOUNDS[name](ac, ac.destination, 0.01, 1);
  const d = (await ac.startRendering()).getChannelData(0);
  let peak = 0, sum = 0; for(const x of d){ peak = Math.max(peak, Math.abs(x)); sum += x*x; }
  return { name, seconds: dur, peak: +peak.toFixed(3), rms: +Math.sqrt(sum/d.length).toFixed(4) };
}
