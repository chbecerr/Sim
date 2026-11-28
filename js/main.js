// Boot, main loop and input handling.
import { G } from './config.js';
import { clamp } from './util.js';
import { buildWorld } from './world.js';
import { initSim, advance, jumpTo, setWeather } from './sim.js';
import { initRender, render, cam, pickAt, clampCamera } from './render.js';
import { initUI, updateHUD, syncToggles, pickRandom } from './ui.js';

const canvas = document.getElementById('view');
if (window.innerWidth < 760) document.body.classList.add('nostats');
buildWorld();
initRender(canvas);

// start at the visitor's local time of day, today's date
const now = new Date();
const params = new URLSearchParams(location.search);
let startMin = now.getHours() * 60 + now.getMinutes();
if (params.has('t')) { const [h, m] = params.get('t').split(':').map(Number); startMin = (h || 0) * 60 + (m || 0); }
initSim(now, startMin);
if (params.has('speed')) G.speed = +params.get('speed') || 1;
if (params.has('wx')) { setWeather(params.get('wx')); advance(30); }
if (params.has('zoom')) cam.zoom = cam.tzoom = +params.get('zoom');
if (params.has('at')) { const [x, y] = params.get('at').split(',').map(Number); const p = [(x - y) * 32, (x + y) * 16]; cam.x = cam.tx = p[0]; cam.y = cam.ty = p[1]; }

initUI({
  speed: (s) => { if (s === 'pause') G.paused = !G.paused; else { G.paused = false; G.speed = +s; } syncToggles(); },
  jump: (m) => jumpTo(m),
  weather: (w) => setWeather(w),
});

G.rt = 0;
let last = performance.now();
let fpsAcc = 0, fpsN = 0;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  G.rt += dt;
  if (!G.paused) {
    // 1x = one sim minute per real second
    const simDt = dt * G.speed;
    const t0 = performance.now();
    advance(simDt);
    const cost = performance.now() - t0;
    fpsAcc += cost; fpsN++;
  }
  render(dt);
  updateHUD(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- input
let drag = null, moved = false;
const pointers = new Map();
let pinch = null;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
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
    default: return;
  }
  clampCamera();
  syncToggles();
});

// expose for debugging in the console
import { prof } from './render.js';
window.SIM = { G, cam, prof, perf: () => (fpsN ? fpsAcc / fpsN : 0) };
