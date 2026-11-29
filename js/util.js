// Small helpers shared by every module.
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const rndi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function weighted(items, wf) {
  let total = 0;
  const ws = items.map((it) => { const w = Math.max(0, wf(it)); total += w; return w; });
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Poisson sample count for expected value lambda (small lambdas only)
export function poisson(lambda) {
  if (lambda <= 0) return 0;
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L && k < 50);
  return k - 1;
}

// ---- color helpers -------------------------------------------------------
const cache = new Map();
export function hexToRgb(hex) {
  let c = cache.get(hex);
  if (c) return c;
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  c = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  cache.set(hex, c);
  return c;
}
export const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
export const rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

const shadeCache = new Map();
// amt in [-1,1]: negative darkens, positive lightens
export function shade(hex, amt) {
  const key = hex + amt;
  let s = shadeCache.get(key);
  if (s) return s;
  const [r, g, b] = hexToRgb(hex);
  s = amt < 0
    ? rgb(r * (1 + amt), g * (1 + amt), b * (1 + amt))
    : rgb(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  shadeCache.set(key, s);
  return s;
}
export function mix(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export const money = (v) => '$' + v.toFixed(2);
export function clock(min) {
  min = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(min / 60), m = Math.floor(min % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
export function clock12(min) {
  min = ((min % 1440) + 1440) % 1440;
  let h = Math.floor(min / 60); const m = Math.floor(min % 60);
  const ap = h < 12 ? 'AM' : 'PM';
  h = h % 12; if (h === 0) h = 12;
  return h + ':' + String(m).padStart(2, '0') + ' ' + ap;
}
// is minute-of-day `m` inside a [start,end) window that may wrap midnight
export function inWindow(m, start, end) {
  return start <= end ? m >= start && m < end : m >= start || m < end;
}
let _id = 1;
export const uid = () => _id++;

// ---- randomness
// The simulation uses Math.random, which main.js replaces with a seeded generator so a
// shared link can rebuild the exact same day. Purely visual effects use vrand/vrnd so
// they never disturb the simulation's sequence.
const nativeRandom = Math.random.bind(Math);
export const vrand = () => nativeRandom();
export const vrnd = (a = 0, b = 1) => a + nativeRandom() * (b - a);
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedSim(seed) { Math.random = mulberry32(seed); }
export const newSeed = () => (nativeRandom() * 2 ** 31) | 0;
