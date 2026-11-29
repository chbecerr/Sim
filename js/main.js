// Boot, main loop and input handling shared by every scene.
import { G } from './config.js';
import { clamp, clock, seedSim, newSeed } from './util.js';
import { F, loadSettings, act, stepOnce, replayTo, unb64, share, setDirector, directorOn, updateDirector, userInteracted, setHeatmap, showRecap } from './features.js';
import { toggleSound, setAmbient, sfx } from './sound.js';

const params = new URLSearchParams(location.search);
const SCENES = { grocery: './grocery.js', office: './office/scene.js', diner: './diner/scene.js' };
const sceneId = SCENES[params.get('scene')] ? params.get('scene') : 'grocery';

// seeded simulation so a link can rebuild the exact same day
const seed = params.has('seed') ? (+params.get('seed') | 0) : newSeed();
seedSim(seed);
const S = await import(SCENES[sceneId]);
const { cam, pickAt, clampCamera, render, updateHUD, syncToggles, pickRandom } = S;
F.S = S; F.scene = sceneId;

const canvas = document.getElementById('view');
if (window.innerWidth < 760) document.body.classList.add('nostats');
document.body.dataset.scene = sceneId;
for (const b of document.querySelectorAll('#scene button')) b.classList.toggle('on', b.dataset.scene === sceneId);

// start at the visitor's local time of day and today's date (or whatever the link says)
const now = new Date();
let startDate = now;
if (params.has('d')) { const [y, m, d] = params.get('d').split('-').map(Number); if (y) startDate = new Date(y, m - 1, d); }
let startMin = now.getHours() * 60 + now.getMinutes();
if (params.has('t')) { const [h, m] = params.get('t').split(':').map(Number); startMin = (h || 0) * 60 + (m || 0); }
let urlSettings = null;
try { if (params.has('set')) urlSettings = unb64(params.get('set')); } catch (e) { /* bad link */ }
loadSettings(S, sceneId, urlSettings);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
F.origin = { seed, date: iso(startDate), t: startMin, settings: { ...G.settings } };

S.init(canvas, startDate, startMin, {
  speed: (s) => { if (s === 'pause') G.paused = !G.paused; else { G.paused = false; G.speed = +s; } syncToggles(); },
  jump: (m) => act('jump', m),
  weather: (w) => act('wx', w),
});
if (params.has('speed')) G.speed = +params.get('speed') || 1;
if (params.has('wx')) act('wx', params.get('wx'));
if (params.has('zoom')) cam.zoom = cam.tzoom = +params.get('zoom');
if (params.has('look')) { const [x, y] = params.get('look').split(',').map(Number); const p = [(x - y) * 32, (x + y) * 16]; cam.x = cam.tx = p[0]; cam.y = cam.ty = p[1]; }
syncToggles();

// rebuild a shared day: replay recorded actions up to the shared moment
if (params.has('at')) {
  let acts = [];
  try { if (params.has('act')) acts = unb64(params.get('act')).map(([n, a, v]) => ({ n, a, v })); } catch (e) { /* bad link */ }
  F.actions = acts.slice();
  F.pending = acts.slice();
  const wasPaused = G.paused;
  G.paused = true;
  replayTo(+params.get('at') || 0, 0.05, () => { G.paused = wasPaused; history.replaceState(null, '', location.pathname + (sceneId !== 'grocery' ? '?scene=' + sceneId : '')); });
}

// keep panels clear of the (possibly wrapping) top bar and bottom toolbar
function layout() {
  const top = document.getElementById('topbar').getBoundingClientRect();
  const tb = document.getElementById('toolbar').getBoundingClientRect();
  const st = document.documentElement.style;
  st.setProperty('--top', Math.round(top.bottom + 10) + 'px');
  st.setProperty('--tbw', Math.round(tb.right) + 'px');
  document.body.classList.toggle('noticker', window.innerWidth - tb.right < 300);
  const tk = document.getElementById('ticker').getBoundingClientRect();
  const tkTop = tk.height ? tk.top : Infinity;
  st.setProperty('--tbh', Math.round(window.innerHeight - Math.min(tb.top, tkTop) - 12) + 'px');
}
layout();
const insp = document.getElementById('inspector');
new MutationObserver(() => document.body.classList.toggle('inspecting', !insp.classList.contains('hidden'))).observe(insp, { attributes: true, attributeFilter: ['class'] });
new ResizeObserver(layout).observe(document.getElementById('topbar'));
new ResizeObserver(layout).observe(document.getElementById('toolbar'));
new ResizeObserver(layout).observe(document.getElementById('ticker'));
window.addEventListener('resize', layout);

// switching scenes reloads the page, carrying over the clock and speed
document.getElementById('scene').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.dataset.scene === sceneId) return;
  const q = new URLSearchParams();
  if (b.dataset.scene !== 'grocery') q.set('scene', b.dataset.scene);
  q.set('t', clock(G.minute));
  if (G.speed !== 1) q.set('speed', G.speed);
  location.search = q.toString();
});

// toolbar extras
const $ = (id) => document.getElementById(id);
$('tgDirector').addEventListener('click', () => setDirector(!directorOn()));
$('tgHeat').addEventListener('click', () => setHeatmap(!G.heatmap));
$('tgSound').addEventListener('click', () => { const on = toggleSound(); $('tgSound').classList.toggle('on', on); $('tgSound').textContent = on ? '🔊' : '🔇'; });
$('tgShare').addEventListener('click', () => share());
$('tgRecap').addEventListener('click', () => { const d = S.recapNow?.(); if (d) showRecap({ ...d, manual: true, kicker: 'So far today' }); });

// sound effects fade with distance from the middle of the screen
G.hooks.sfx = (name, x, y) => {
  let near = 1;
  if (x !== undefined) {
    const sx = (x - y) * 32, sy = (x + y) * 16;
    const d = Math.hypot(sx - cam.x, sy - cam.y) * cam.zoom;
    near = clamp(1.2 - d / 700, 0, 1) * clamp(cam.zoom, 0.4, 1);
  }
  sfx(name, near);
};

G.rt = 0;
const STEP = 0.05;
let last = performance.now();
let acc = 0;
let fpsAcc = 0, fpsN = 0;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  G.rt += dt;
  if (!G.paused && !F.replaying) {
    // fixed simulation steps (1x = one sim minute per real second) keep runs reproducible
    acc += dt * G.speed;
    let n = Math.floor(acc / STEP);
    acc -= n * STEP;
    if (n > 200) { n = 200; acc = 0; }
    const t0 = performance.now();
    for (let i = 0; i < n; i++) stepOnce(STEP);
    fpsAcc += performance.now() - t0; fpsN++;
  }
  updateDirector();
  render(dt);
  updateHUD(t);
  setAmbient(S.soundLevels?.() || {});
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- input
let drag = null, moved = false;
const pointers = new Map();
let pinch = null;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  userInteracted();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.tzoom };
    drag = null;
  } else {
    drag = { x: e.clientX, y: e.clientY, cx: cam.tx, cy: cam.ty };
    moved = false;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    cam.tzoom = clamp(pinch.z * d / pinch.d, 0.35, 3.2);
    moved = true;
    return;
  }
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
    if (moved) {
      if (G.follow) { G.follow = false; syncToggles(); }
      cam.tx = drag.cx - dx / cam.zoom; cam.ty = drag.cy - dy / cam.zoom;
      clampCamera();
      cam.x = cam.tx; cam.y = cam.ty;
    }
  } else {
    const r = canvas.getBoundingClientRect();
    const hit = pickAt(e.clientX - r.left, e.clientY - r.top);
    canvas.style.cursor = hit && (hit.cls || hit.kind === 'fixture') ? 'pointer' : 'grab';
  }
});
const up = (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (drag && !moved) {
    const r = canvas.getBoundingClientRect();
    const hit = pickAt(e.clientX - r.left, e.clientY - r.top);
    G.selected = hit;
    G.follow = false;
    syncToggles();
  }
  drag = null;
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  userInteracted();
  const f = Math.exp(-e.deltaY * 0.0015);
  const r = canvas.getBoundingClientRect();
  const mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
  const nz = clamp(cam.tzoom * f, 0.35, 3.2);
  // zoom around cursor
  cam.tx += mx / cam.tzoom - mx / nz; cam.ty += my / cam.tzoom - my / nz;
  cam.tzoom = nz;
  clampCamera();
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  const pan = 60 / cam.zoom;
  switch (e.key) {
    case ' ': G.paused = !G.paused; e.preventDefault(); break;
    case '1': G.speed = 1; G.paused = false; break;
    case '2': G.speed = 3; G.paused = false; break;
    case '3': G.speed = 10; G.paused = false; break;
    case '4': G.speed = 30; G.paused = false; break;
    case '5': G.speed = 60; G.paused = false; break;
    case 'ArrowLeft': case 'a': cam.tx -= pan; break;
    case 'ArrowRight': case 'd': cam.tx += pan; break;
    case 'ArrowUp': case 'w': cam.ty -= pan; break;
    case 'ArrowDown': case 's': cam.ty += pan; break;
    case '+': case '=': cam.tzoom = clamp(cam.tzoom * 1.2, 0.35, 3.2); break;
    case '-': case '_': cam.tzoom = clamp(cam.tzoom / 1.2, 0.35, 3.2); break;
    case 'Escape': G.selected = null; G.follow = false; break;
    case 'f': if (G.selected) G.follow = !G.follow; break;
    case 'l': G.showLabels = !G.showLabels; break;
    case 'c': G.cutaway = !G.cutaway; break;
    case 'r': pickRandom(); break;
    case 'h': setHeatmap(!G.heatmap); break;
    case 'v': setDirector(!directorOn()); break;
    default: return;
  }
  clampCamera();
  syncToggles();
});

// expose for debugging in the console
window.SIM = { G, cam, prof: S.prof, scene: sceneId, perf: () => (fpsN ? fpsAcc / fpsN : 0) };
