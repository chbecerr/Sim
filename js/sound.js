// Procedural ambient sound with WebAudio — no audio files.
// Scenes report ambient levels each frame and fire short effects through G.hooks.sfx.
import { G } from './config.js';
import { vrand } from './util.js';

let ac = null, master = null, noiseBuf = null;
const layers = {};
let on = false;
const last = {};
let vs = 1; // per-effect volume scale

function makeNoise() {
  const len = ac.sampleRate * 2;
  const b = ac.createBuffer(1, len, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = vrand() * 2 - 1;
  return b;
}
function layer(name, type, freq, q = 0.7) {
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.value = 0;
  src.connect(f); f.connect(g); g.connect(master);
  src.start(0, vrand() * 2);
  layers[name] = { g, f };
}

export function soundOn() { return on; }
export function toggleSound() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
    noiseBuf = makeNoise();
    layer('traffic', 'lowpass', 380, 0.5);
    layer('hvac', 'lowpass', 160, 0.4);
    layer('chatter', 'bandpass', 1000, 1.4);
    layer('rain', 'highpass', 1800, 0.3);
    layer('sizzle', 'highpass', 3500, 0.6);
    layer('wind', 'bandpass', 500, 0.3);
  }
  on = !on;
  if (on) ac.resume(); else ac.suspend();
  return on;
}

// lv: {traffic, chatter, rain, sizzle, hvac, wind} each 0..1
export function setAmbient(lv) {
  if (!on || !ac) return;
  const t = ac.currentTime;
  const fast = G.paused ? 0 : 1;
  for (const k in layers) {
    let v = (lv[k] || 0) * fast;
    if (k === 'chatter') v *= 0.55 + 0.45 * Math.sin(t * 1.7 + Math.sin(t * 0.6) * 2);
    if (k === 'sizzle') v *= 0.6 + 0.4 * (vrand() > 0.5 ? 1 : 0.3);
    const peak = { traffic: 0.35, hvac: 0.25, chatter: 0.16, rain: 0.22, sizzle: 0.05, wind: 0.12 }[k];
    layers[k].g.gain.setTargetAtTime(v * peak, t, 0.25);
  }
}

function tone(freq, dur, type = 'sine', vol = 0.15, delay = 0, slide = 0) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  vol *= vs;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function burst(dur, freq, type = 'bandpass', vol = 0.2, delay = 0) {
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ac.createGain(); g.gain.setValueAtTime(Math.max(0.0002, vol * vs), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, vrand()); s.stop(t + dur + 0.05);
}

const SFX = {
  beep: () => tone(1850, 0.07, 'square', 0.04),
  ding: () => { tone(1320, 0.9, 'sine', 0.12); tone(2640, 0.6, 'sine', 0.04); },
  chime: () => { tone(880, 0.35, 'sine', 0.08); tone(660, 0.5, 'sine', 0.08, 0.18); },
  honk: () => { tone(330, 0.22, 'sawtooth', 0.05); tone(415, 0.22, 'sawtooth', 0.04); },
  register: () => { burst(0.08, 4000, 'highpass', 0.12); tone(2100, 0.5, 'sine', 0.07, 0.06); },
  elevator: () => { tone(1046, 0.6, 'sine', 0.08); },
  bird: () => { const f = 2400 + vrand() * 1600; tone(f, 0.09, 'sine', 0.035, 0, 1.4); tone(f * 1.1, 0.07, 'sine', 0.03, 0.12, 0.8); },
  thunder: () => { burst(2.5, 120, 'lowpass', 0.6); burst(1.2, 300, 'lowpass', 0.3, 0.2); },
  phone: () => { for (let i = 0; i < 2; i++) { tone(800, 0.12, 'sine', 0.05, i * 0.25); tone(1000, 0.12, 'sine', 0.04, i * 0.25 + 0.06); } },
  cheer: () => { burst(1.2, 1400, 'bandpass', 0.18); burst(0.9, 2200, 'bandpass', 0.1, 0.1); },
  sizzle: () => burst(0.6, 5000, 'highpass', 0.06),
  coffee: () => burst(1.4, 2500, 'bandpass', 0.05),
  alarm: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 950 : 750, 0.25, 'square', 0.05, i * 0.27); },
  pop: () => tone(520, 0.06, 'triangle', 0.08, 0, 1.6),
  siren: () => { tone(700, 0.5, 'sawtooth', 0.03, 0, 1.5); tone(1050, 0.5, 'sawtooth', 0.03, 0.5, 0.67); },
  camera: () => { burst(0.05, 6000, 'highpass', 0.15); burst(0.05, 6000, 'highpass', 0.1, 0.12); },
};
// play an effect; `near` (0..1) lets scenes fade distant sounds
export function sfx(name, near = 1) {
  if (!on || !ac || G.paused || near <= 0.05) return;
  const now = performance.now();
  const gap = name === 'beep' ? 140 : name === 'bird' ? 900 : 350;
  if (last[name] && now - last[name] < gap * Math.max(1, G.speed / 3)) return;
  last[name] = now;
  const f = SFX[name];
  if (!f) return;
  vs = Math.min(1, near);
  f();
  vs = 1;
}
