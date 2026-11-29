// Scene composition: camera, cached ground chunks, depth sorting, lighting, weather, overlays.
import { G, L, EXT, HW, HH, MAP_W, MAP_H } from './config.js';
import { clamp, rgb, rgba, vrnd, vrand, lerp } from './util.js';
import { P, OUT, ell, rrect, text, poly, line, drawPerson, personBounds, drawCart, drawDog, drawPigeon, drawCat, drawVehicle, vehicleBounds, box } from './draw.js';
import { drawTile, drawFixture, fixtureBounds, drawWall, WALLS, buildWalls, BUILDINGS, drawBuilding, BG, buildBackground, drawBG, drawProp, propBounds, windowLit } from './scenery.js';
import { fixtures, props } from './world.js';
import { W, ambient, skyColors, daylight } from './clock.js';
import { isOpen, lanes, kiosks, inv, ratio } from './store.js';
import { drawHeat } from './features.js';

export const cam = { x: 0, y: 0, zoom: 1, tx: 0, ty: 0, tzoom: 1 };
let canvas, ctx, dpr = 1, VW = 0, VH = 0;
let lightCanvas, lctx;
export const pickList = [];

export function initRender(cv, opts = {}) {
  canvas = cv;
  ctx = canvas.getContext('2d');
  lightCanvas = document.createElement('canvas');
  lctx = lightCanvas.getContext('2d');
  if (opts.walls) { WALLS.length = 0; opts.walls(WALLS); } else buildWalls();
  buildBackground();
  buildStatics();
  const c = P(18, 20);
  cam.x = cam.tx = c[0]; cam.y = cam.ty = c[1];
  resize();
  window.addEventListener('resize', resize);
}
export function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  VW = canvas.clientWidth; VH = canvas.clientHeight;
  canvas.width = Math.round(VW * dpr); canvas.height = Math.round(VH * dpr);
  lightCanvas.width = Math.ceil(VW / 2); lightCanvas.height = Math.ceil(VH / 2);
  if (!cam.fitted) { cam.zoom = cam.tzoom = clamp(Math.min(VW / 1500, VH / 820) * 1.25, 0.45, 1.6); cam.fitted = true; }
}
export const viewSize = () => [VW, VH];

export function screenToWorld(mx, my) {
  return [(mx - VW / 2) / cam.zoom + cam.x, (my - VH / 2) / cam.zoom + cam.y];
}
export function worldToTile(wx, wy) {
  // inverse of P at z=0
  const a = wx / HW, b = wy / HH; // a = x - y, b = x + y
  return [(a + b) / 2, (b - a) / 2];
}

// ---------------------------------------------------------------- ground chunks
const CH = 512;
const chunks = new Map();
let chunkRes = 0;
const GB = { sx0: (EXT.x0 - EXT.y1) * HW, sx1: (EXT.x1 - EXT.y0) * HW, sy0: (EXT.x0 + EXT.y0) * HH, sy1: (EXT.x1 + EXT.y1 + 2) * HH };
function chunkKey(i, j) { return i + ',' + j; }
function buildChunk(i, j, res) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(CH * res);
  const g = c.getContext('2d');
  const ox = GB.sx0 + i * CH, oy = GB.sy0 + j * CH;
  g.setTransform(res, 0, 0, res, -ox * res, -oy * res);
  let any = false;
  for (let y = EXT.y0; y < EXT.y1; y++) for (let x = EXT.x0; x < EXT.x1; x++) {
    const sx = (x - y) * HW, sy = (x + y) * HH;
    if (sx + HW < ox || sx - HW > ox + CH || sy + 2 * HH < oy || sy > oy + CH) continue;
    drawTile(g, x, y); any = true;
  }
  return any ? c : null;
}
export function invalidateGround() { chunks.clear(); }

function drawGround(view) {
  const res = clamp(Math.pow(2, Math.round(Math.log2(cam.zoom * dpr) * 2) / 2), 0.35, 2.5);
  if (res !== chunkRes) { chunks.clear(); chunkRes = res; }
  const i0 = Math.floor((view.x0 - GB.sx0) / CH), i1 = Math.floor((view.x1 - GB.sx0) / CH);
  const j0 = Math.floor((view.y0 - GB.sy0) / CH), j1 = Math.floor((view.y1 - GB.sy0) / CH);
  let built = 0;
  for (let j = Math.max(0, j0); j <= j1; j++) for (let i = Math.max(0, i0); i <= i1; i++) {
    const k = chunkKey(i, j);
    let c = chunks.get(k);
    if (c === undefined) {
      if (built > 3) continue;
      c = buildChunk(i, j, res); chunks.set(k, c); built++;
    }
    if (c) ctx.drawImage(c, GB.sx0 + i * CH, GB.sy0 + j * CH, CH, CH);
  }
}

// ---------------------------------------------------------------- static drawables
let statics = [];
function mk(b, draw, ent, extra = {}) {
  const d = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, h: b.h, draw, ent, ...extra };
  sbox(d);
  return d;
}
function sbox(d) {
  d.sx0 = (d.x0 - d.y1) * HW - 8; d.sx1 = (d.x1 - d.y0) * HW + 8;
  d.sy0 = (d.x0 + d.y0) * HH - d.h - 4; d.sy1 = (d.x1 + d.y1) * HH + 4;
}
const q = (v, n = 8) => Math.round(v * n);
function wallVer(w) {
  return (env) => {
    const c = G.cutaway ? 'c' : '';
    switch (w.kind) {
      case 'back': return c + (w.right ? '' : Math.floor(G.minute));
      case 'dock': return c + env.dockOpen;
      case 'inner': case 'west': case 'glassE': case 'awning': return c;
      case 'staffdoor': return c + env.staffDoorOpen;
      case 'door': return c + q(env.frontDoorOpen, 10) + isOpen();
      case 'glassF': return c + isOpen() + (G.festive ? Math.floor(G.rt * 2) % 4 : '');
    }
    return c;
  };
}
function fixVer(f) {
  const r = (k) => q(ratio(k));
  switch (f.type) {
    case 'shelf': return () => r(f.catE) + ':' + r(f.catW);
    case 'endcap': case 'island': case 'flowers': case 'deli': case 'bakery': return () => r(f.cat);
    case 'cooler': return (env) => r(f.cat) + (env.storeLight > 0.2);
    case 'producewall': return () => { const on = Math.sin(G.rt * 0.7) > 0.85; return r('veg') + (on ? 'm' + Math.floor(G.rt * 20) : ''); };
    case 'seasonal': return () => G.month;
    case 'checkout': return () => { const l = lanes[f.lane]; return (l.current ? Math.floor(G.rt * 6) : 'x') + ':' + !!(l.cashier && l.cashier.atStation && !l.closing); };
    case 'kiosk': return () => { const k = kiosks[(f.x0 - 20) / 2]; return (k.current ? 1 : 0) + ':' + (k.help ? Math.floor(G.rt * 4) % 2 : '-'); };
    case 'desk': return (env) => env.storeLight > 0.1;
    case 'coffee': return () => (Math.sin(G.rt * 2) > 0 ? Math.floor(G.rt * 10 % 6) : -1);
    case 'rack': return () => q(Object.values(inv).reduce((s, k) => s + k.back / k.backCap, 0) / Object.keys(inv).length, 20);
    case 'oven': return () => (G.ovenGlow || 0) > 0.05;
  }
  return () => 0;
}
const LIVE_PROPS = new Set(['tree', 'dumpster', 'acunit', 'tlight', 'fountain', 'playground']);
function propVer(p) {
  switch (p.type) {
    case 'lamp': case 'lampS': case 'lampP': return (env) => env.lampsOn + ':' + G.festive;
    case 'aframe': return () => G.festive;
    case 'cafetable': return (env) => (G.minute > 7 * 60 && G.minute < 21 * 60) + ':' + (env.wetAll < 0.3);
    case 'planter': case 'flowerbed': return () => G.month;
    case 'shelter': return (env) => env.night > 0.2;
    case 'kiosk': return () => !!G.kioskOpen;
  }
  return () => 0;
}
const bldVer = (env) => Math.floor(G.t / 47) + ':' + Math.floor(G.minute / 30) + ':' + (env.night > 0.2) + ':' + q(env.snow, 10);
function buildStatics() {
  statics = [];
  for (const w of WALLS) statics.push(mk(w, (c, env) => drawWall(c, w, env), w.kind === 'awning' ? { kind: 'info', title: 'FreshMart awning', text: 'Green-and-white striped awning over the automatic doors.' } : null, { ver: wallVer(w), tag: 'wall' }));
  for (const f of fixtures) statics.push(mk(fixtureBounds(f), (c, env) => drawFixture(c, f, env), { kind: 'fixture', f }, { ver: fixVer(f), tag: f.type }));
  for (const p of props) {
    if (p.type === 'mural') continue;
    statics.push(mk(propBounds(p), (c, env) => drawProp(c, p, env), ['shelter', 'kiosk', 'fountain', 'playground', 'tlight', 'busstopN', 'dogpost', 'aframe', 'dumpster'].includes(p.type) ? { kind: 'prop', p } : null, LIVE_PROPS.has(p.type) ? { tag: p.type } : { ver: propVer(p), tag: p.type }));
  }
  for (const b of BUILDINGS) statics.push(mk(b, (c, env) => drawBuilding(c, b, env), { kind: 'building', b }, { ver: bldVer, big: true, tag: 'building' }));
  bgDraw = BG.map((b) => mk({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, h: b.h }, (c, env) => drawBG(c, b, env), null, { ver: bldVer, big: true }));
}
let bgDraw = [];

// sprite cache for static objects: re-rendered only when zoom bucket or state changes
let spriteRes = 1;
const PAD = 12;
const NOCACHE = /nocache/.test(location.search);
function drawCached(d, env) {
  if (!d.ver || NOCACHE || !d.big) return d.draw(ctx, env);
  const ver = d.ver(env);
  let s = d.sprite;
  if (!s || s.res !== spriteRes || s.ver !== ver) {
    const x0 = d.sx0 - PAD, y0 = d.sy0 - PAD, w = d.sx1 - d.sx0 + PAD * 2, h = d.sy1 - d.sy0 + PAD * 2;
    if (!s) s = d.sprite = { c: document.createElement('canvas') };
    s.c.width = Math.ceil(w * spriteRes); s.c.height = Math.ceil(h * spriteRes);
    const g = s.c.getContext('2d');
    g.setTransform(spriteRes, 0, 0, spriteRes, -x0 * spriteRes, -y0 * spriteRes);
    d.draw(g, env);
    s.res = spriteRes; s.ver = ver; s.x0 = x0; s.y0 = y0; s.w = w; s.h = h;
  }
  ctx.drawImage(s.c, s.x0, s.y0, s.w, s.h);
}

// ---------------------------------------------------------------- per-frame
const env = { night: 0, storeLight: 1, lampsOn: false, snow: 0, wind: 0, temp: 10, wetAll: 0, dockOpen: false, frontDoorOpen: 0, staffDoorOpen: false, garbageLift: null };
let doorAnim = 0;
const rain = [], snow = [];
for (let i = 0; i < 420; i++) rain.push({ x: vrand(), y: vrand(), s: vrnd(0.7, 1.3) });
for (let i = 0; i < 300; i++) snow.push({ x: vrand(), y: vrand(), s: vrnd(0.5, 1.5), p: vrnd(0, 6) });
const splashes = [];

function computeEnv(dtReal) {
  const d = daylight();
  env.night = 1 - d;
  env.lampsOn = d < 0.55 || W.fog > 0.5 || W.cloud > 0.9 && d < 0.8;
  const staffIn = G.agents.some((a) => a.staff && a.indoor && a.uniform);
  env.storeLight = isOpen() || (staffIn && (G.minute > 4 * 60 || G.minute < 2 * 60)) ? 1 : staffIn ? 0.75 : 0.15;
  if (G.hooks.buildingLit) env.storeLight = G.hooks.buildingLit();
  if (G.outage) env.storeLight = 0.05;
  env.snow = W.snowCover; env.wind = W.wind; env.temp = W.temp; env.wetAll = W.wet;
  // doors
  let near = false, staffNear = false, dockNear = false;
  for (const a of G.agents) {
    if (Math.abs(a.y - 22.5) < 1.5 && a.x > 15.3 && a.x < 19.7) near = true;
    if (Math.abs(a.y - 8.5) < 1.2 && a.x > 20.2 && a.x < 23.8) staffNear = true;
    if (Math.abs(a.y - 4.5) < 1.4 && a.x > 24.4 && a.x < 28.6) dockNear = true;
  }
  doorAnim = clamp(doorAnim + (near ? 1 : -1) * dtReal * 3, 0, 1);
  env.frontDoorOpen = doorAnim;
  env.staffDoorOpen = staffNear;
  env.dockOpen = dockNear || G.vehicles.some((v) => v.lane === 'alley' && v.unloading && v.state === 'dwell');
  const g = G.vehicles.find((v) => v.kind === 'garbage' && v.hold);
  env.garbageLift = g ? { x: g.x - g.len / 2, v: Math.sin(Math.min(1, (g.liftT % 0.8) / 0.8) * Math.PI) } : null;
  G.ovenGlow = Math.max(0, (G.ovenGlow || 0) - dtReal * 0.2);
}

function overlaps(a, b) { return a.sx0 < b.sx1 && b.sx0 < a.sx1 && a.sy0 < b.sy1 && b.sy0 < a.sy1; }
function behind(a, b) {
  const ax = a.x1 <= b.x0 + 1e-4, bx = b.x1 <= a.x0 + 1e-4, ay = a.y1 <= b.y0 + 1e-4, by = b.y1 <= a.y0 + 1e-4;
  const aB = ax || ay, bB = bx || by;
  if (aB && !bB) return true;
  if (bB && !aB) return false;
  return (a.x0 + a.x1 + a.y0 + a.y1) < (b.x0 + b.x1 + b.y0 + b.y1);
}
function topoSort(list) {
  const n = list.length;
  for (let i = 0; i < n; i++) { list[i]._pre = []; list[i]._v = 0; }
  for (let i = 0; i < n; i++) {
    const a = list[i];
    for (let j = i + 1; j < n; j++) {
      const b = list[j];
      if (!overlaps(a, b)) continue;
      if (behind(a, b)) b._pre.push(a); else a._pre.push(b);
    }
  }
  list.sort((a, b) => (a.x0 + a.x1 + a.y0 + a.y1) - (b.x0 + b.x1 + b.y0 + b.y1));
  const out = [];
  const visit = (d) => {
    if (d._v) return; d._v = 1;
    for (const p of d._pre) visit(p);
    out.push(d);
  };
  for (const d of list) visit(d);
  return out;
}

function dyn(b, draw, ent) {
  const d = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, h: b.h, draw, ent };
  sbox(d);
  return d;
}

export const prof = {};
const T = (k, t0) => { prof[k] = (prof[k] || 0) * 0.95 + (performance.now() - t0) * 0.05; return performance.now(); };
export function render(dtReal) {
  let t0 = performance.now();
  computeEnv(dtReal);
  // camera easing
  cam.zoom += (cam.tzoom - cam.zoom) * Math.min(1, dtReal * 10);
  if (G.follow && G.selected) {
    const s = G.selected;
    const p = P(s.x, s.y, 20);
    cam.tx = p[0]; cam.ty = p[1];
  }
  cam.x += (cam.tx - cam.x) * Math.min(1, dtReal * 8);
  cam.y += (cam.ty - cam.y) * Math.min(1, dtReal * 8);

  const sky = skyColors();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const grd = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grd.addColorStop(0, rgb(...sky.top)); grd.addColorStop(1, rgb(...sky.bot));
  ctx.fillStyle = grd; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (env.night > 0.5 && W.cloud < 0.6) {
    ctx.fillStyle = `rgba(255,255,255,${(env.night - 0.5) * 1.4})`;
    for (let i = 0; i < 90; i++) { const x = (i * 9301 % 997) / 997 * canvas.width, y = (i * 4919 % 613) / 613 * canvas.height * 0.6; ctx.fillRect(x, y, 1.5 * dpr, 1.5 * dpr); }
  }
  drawSkyLife(sky.d);
  const z = cam.zoom * dpr;
  ctx.setTransform(z, 0, 0, z, canvas.width / 2 - cam.x * z, canvas.height / 2 - cam.y * z);
  const view = { x0: cam.x - VW / 2 / cam.zoom, x1: cam.x + VW / 2 / cam.zoom, y0: cam.y - VH / 2 / cam.zoom, y1: cam.y + VH / 2 / cam.zoom };

  // background skyline row
  spriteRes = clamp(Math.pow(2, Math.round(Math.log2(cam.zoom * dpr) * 2) / 2), 0.35, 2.5);
  for (const b of bgDraw) { if (b.sx1 < view.x0 || b.sx0 > view.x1 || b.sy1 < view.y0) continue; drawCached(b, env); }
  t0 = T('bg', t0);
  drawGround(view);
  drawGroundFx();
  drawHeat(ctx, P);
  t0 = T('ground', t0);

  // assemble drawables
  const list = [];
  const vis = (d) => d.sx1 > view.x0 && d.sx0 < view.x1 && d.sy1 > view.y0 && d.sy0 < view.y1;
  for (const s of statics) if (vis(s)) list.push(s);
  for (const a of G.agents) {
    if (a.dead || a.hidden) continue;
    let d;
    if (a.kind === 'dog') d = dyn({ x0: a.x - 0.18, x1: a.x + 0.18, y0: a.y - 0.12, y1: a.y + 0.12, h: 24 }, (c) => drawDog(c, a), a);
    else d = dyn(personBounds(a), (c) => drawPerson(c, a), a);
    if (vis(d)) list.push(d);
    if (a.cartRef) {
      const fx = a.fx, fy = a.fy, n = Math.hypot(fx, fy) || 1;
      const cx = a.x + fx / n * 0.5, cy = a.y + fy / n * 0.5;
      a.cartPos = [cx, cy];
      const cd = dyn({ x0: cx - 0.28, x1: cx + 0.28, y0: cy - 0.28, y1: cy + 0.28, h: 26 }, (c) => drawCart(c, cx, cy, fx, fy, a.cartRef.items), a);
      if (vis(cd)) list.push(cd);
    }
    if (a.pushCart) {
      const cx = a.x + (a.fx > 0 ? 0.7 : -0.7), cy = a.y;
      list.push(dyn({ x0: cx - 0.4, x1: cx + 0.4, y0: cy - 0.3, y1: cy + 0.3, h: 60 }, (c) => drawHotdogCart(c, cx, cy), null));
    }
  }
  if (G.hotdogCart) { const h = G.hotdogCart; list.push(dyn({ x0: h.x - 0.4, x1: h.x + 0.4, y0: h.y - 0.3, y1: h.y + 0.3, h: 60 }, (c) => drawHotdogCart(c, h.x, h.y), { kind: 'info', title: 'Big Lou\'s Hot Dogs', text: 'All-beef franks, $3. Mustard is free. Open late morning until mid-afternoon.' })); }
  for (const v of G.vehicles) {
    const d = dyn(vehicleBounds(v), (c) => drawVehicle(c, v, env.night > 0.4 || W.fog > 0.5), v);
    if (vis(d)) list.push(d);
  }
  for (const c of G.critters || []) {
    if (c.hidden) continue;
    const d = dyn({ x0: c.x - 0.1, x1: c.x + 0.1, y0: c.y - 0.1, y1: c.y + 0.1, h: 16 + (c.z || 0) }, (cc) => (c.kind === 'cat' ? drawCat(cc, c) : drawPigeon(cc, c)), c);
    if (vis(d)) list.push(d);
  }
  for (const pl of G.pallets) list.push(dyn({ x0: pl.x - 0.35, x1: pl.x + 0.35, y0: pl.y - 0.3, y1: pl.y + 0.3, h: 26 }, (c) => drawPallet(c, pl), null));
  for (const s of G.signs) if (G.t < s.until) list.push(dyn({ x0: s.x - 0.1, x1: s.x + 0.1, y0: s.y - 0.1, y1: s.y + 0.1, h: 24 }, (c) => drawWetSign(c, s), { kind: 'info', title: 'Wet floor sign', text: 'Caution! Freshly mopped.' }));

  t0 = T('collect', t0);
  const sorted = topoSort(list);
  t0 = T('sort', t0);
  prof.n = list.length;
  pickList.length = 0;
  for (const d of sorted) {
    drawCached(d, env);
    if (d.ent) pickList.push(d);
  }

  t0 = T('draw', t0);
  drawLeaves(dtReal);
  drawLighting();
  t0 = T('light', t0);
  drawWeather(view, dtReal);
  drawOverlays(view);
  t0 = T('over', t0);
}

function drawSkyLife(day) {
  const Wc = canvas.width, Hc = canvas.height, t = G.rt;
  if (day > 0.4 && W.rain < 0.3) {
    // a lazy flock crossing the sky
    const ph = (t * 0.018) % 1.4 - 0.2;
    const bx = ph * Wc, by = Hc * 0.12 + Math.sin(t * 0.3) * 20 * dpr;
    ctx.strokeStyle = 'rgba(40,40,60,0.55)'; ctx.lineWidth = 1.4 * dpr;
    for (let i = 0; i < 7; i++) {
      const ox = bx - Math.abs(i - 3) * 14 * dpr, oy = by + (i - 3) * 9 * dpr;
      const f = Math.sin(t * 8 + i) * 3 * dpr;
      ctx.beginPath(); ctx.moveTo(ox - 5 * dpr, oy - f); ctx.quadraticCurveTo(ox, oy - 3 * dpr, ox, oy); ctx.quadraticCurveTo(ox, oy - 3 * dpr, ox + 5 * dpr, oy - f); ctx.stroke();
    }
  } else if (day < 0.3) {
    // night flight blinking across
    const ph = (t * 0.012) % 1.3 - 0.15;
    const px = (1 - ph) * Wc, py = Hc * 0.08 + ph * Hc * 0.06;
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(px, py, 2 * dpr, 2 * dpr);
    if (Math.floor(t * 1.5) % 2) { ctx.fillStyle = '#ff4040'; ctx.fillRect(px - 6 * dpr, py, 2 * dpr, 2 * dpr); }
  }
}

// falling autumn leaves and manhole steam
const leaves = [];
const MANHOLES = [[7.5, 27.6], [29.5, 28.4], [42.5, 27.6], [14.5, 2.6]];
function drawLeaves(dt) {
  const autumn = G.month >= 8 && G.month <= 10;
  const trees = props.filter((p) => p.type === 'tree');
  if (autumn && leaves.length < 40 && vrand() < 0.3) {
    const tr = trees[Math.floor(vrand() * trees.length)];
    leaves.push({ x: tr.x + vrnd(-0.5, 0.5), y: tr.y + vrnd(-0.5, 0.5), z: vrnd(40, 70), r: vrnd(0, 6), c: ['#d9822b', '#e0a33a', '#b8452a', '#c9a227'][Math.floor(vrand() * 4)], life: 0 });
  }
  const sp = G.paused ? 0 : 1;
  for (let i = leaves.length - 1; i >= 0; i--) {
    const l = leaves[i];
    if (l.z > 0) { l.z -= dt * 14 * sp; l.x += dt * (0.25 + W.wind * 0.6) * sp; l.y += Math.sin(G.rt * 2 + l.r) * dt * 0.2 * sp; l.r += dt * 4 * sp; }
    else { l.life += dt * sp; if (l.life > 6) { leaves.splice(i, 1); continue; } }
    const [sx, sy] = P(l.x, l.y, Math.max(0, l.z));
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(l.r); ctx.globalAlpha = l.z > 0 ? 1 : Math.max(0, 1 - l.life / 6);
    ell(ctx, 0, 0, 2.4, 1.2, l.c, null); ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (W.temp < 9) {
    for (const [x, y] of MANHOLES) {
      for (let k = 0; k < 4; k++) {
        const ph = (G.rt * 0.35 + k / 4) % 1;
        const [sx, sy] = P(x + ph * 0.3 * W.wind, y, ph * 50);
        ell(ctx, sx, sy, 6 + ph * 12, 4 + ph * 8, `rgba(235,240,248,${0.28 * (1 - ph) * (1 - W.temp / 10)})`, null);
      }
    }
  }
}

function drawHotdogCart(c, x, y) {
  box(c, x - 0.35, y - 0.22, x + 0.35, y + 0.22, 6, 22, '#eceff1');
  for (const wx of [x - 0.25, x + 0.25]) { const p = P(wx, y + 0.22, 5); ell(c, p[0], p[1], 5, 5, '#333'); }
  const top = P(x, y, 28);
  line(c, top[0], top[1], top[0], top[1] - 22, '#666', 1.4);
  poly(c, [[top[0] - 24, top[1] - 18], [top[0], top[1] - 32], [top[0] + 24, top[1] - 18]], '#e53935');
  poly(c, [[top[0] - 12, top[1] - 25], [top[0], top[1] - 32], [top[0] + 12, top[1] - 25]], '#ffeb3b', null);
  const s = P(x - 0.35, y + 0.22, 22);
  text(c, '🌭 HOT DOGS $3', s[0] + 22, s[1] + 2, { size: 4.5, color: '#c62828' });
}
function drawPallet(c, pl) {
  box(c, pl.x - 0.32, pl.y - 0.28, pl.x + 0.32, pl.y + 0.28, 0, 4, '#b98e57', { lw: 0.6 });
  box(c, pl.x - 0.28, pl.y - 0.24, pl.x + 0.28, pl.y + 0.24, 4, 16, '#d4a76a', { lw: 0.7 });
  const p = P(pl.x - 0.28, pl.y + 0.24, 14);
  rrect(c, p[0] + 2, p[1] - 2, 8, 4, 0.5, pl.color, null);
}
function drawWetSign(c, s) {
  const [sx, sy] = P(s.x, s.y);
  poly(c, [[sx - 6, sy], [sx - 2, sy - 20], [sx + 2, sy - 20], [sx + 6, sy]], '#ffd600');
  text(c, '⚠', sx, sy - 11, { size: 6, color: '#333' });
}

function drawGroundFx() {
  // wetness tint on outdoor ground
  if (W.wet > 0.02) {
    ctx.fillStyle = `rgba(20,30,60,${W.wet * 0.18})`;
    outdoorPath(); ctx.fill('evenodd');
    // puddles
    for (const [x, y, r] of PUDDLES) {
      const [sx, sy] = P(x, y);
      ell(ctx, sx, sy, r * 26 * W.wet, r * 12 * W.wet, `rgba(150,175,210,${0.45 * W.wet})`, null);
      if (W.rain > 0.2 && vrand() < 0.3) { const a = vrand() * 6; ell(ctx, sx + Math.cos(a) * r * 10, sy + Math.sin(a) * r * 4, 3, 1.5, null, 'rgba(230,240,255,0.6)', 0.6); }
    }
  }
  if (W.snowCover > 0.02) {
    ctx.fillStyle = `rgba(248,250,255,${W.snowCover * 0.85})`;
    outdoorPath(true); ctx.fill('evenodd');
    ctx.fillStyle = `rgba(240,244,252,${W.snowCover * 0.4})`;
    roadPath(); ctx.fill();
  }
  for (const [x, y] of MANHOLES) { const [sx, sy] = P(x, y); ell(ctx, sx, sy, 9, 4.5, '#33343b', '#26272d', 1); ell(ctx, sx, sy, 6, 3, null, '#45464e', 0.8); }
  // spills and mop marks
  for (const s of G.spills) { const [sx, sy] = P(s.x, s.y); ell(ctx, sx, sy, 12, 5.5, s.color, 'rgba(0,0,0,0.25)', 0.8); ell(ctx, sx - 3, sy - 1, 3, 1.2, 'rgba(255,255,255,0.5)', null); }
  for (let i = G.wetMarks.length - 1; i >= 0; i--) {
    const m = G.wetMarks[i]; const age = G.t - m.t;
    if (age > 8) { G.wetMarks.splice(i, 1); continue; }
    const [sx, sy] = P(m.x, m.y);
    ell(ctx, sx, sy, m.r * 36, m.r * 16, `rgba(170,210,240,${0.35 * (1 - age / 8)})`, null);
  }
  // selection ring
  const s = G.selected;
  if (s && s.x !== undefined && (s.cls === 'person' || s.cls === 'critter')) {
    const [sx, sy] = P(s.x, s.y);
    const pulse = 1 + Math.sin(G.rt * 5) * 0.08;
    ell(ctx, sx, sy, 15 * pulse, 7 * pulse, 'rgba(255,214,0,0.25)', '#ffd600', 2);
  }
  if (s && s.cls === 'vehicle') {
    const b = vehicleBounds(s);
    poly(ctx, [P(b.x0 - 0.15, b.y0 - 0.15), P(b.x1 + 0.15, b.y0 - 0.15), P(b.x1 + 0.15, b.y1 + 0.15), P(b.x0 - 0.15, b.y1 + 0.15)], 'rgba(255,214,0,0.2)', '#ffd600', 2);
  }
  // queue hint for selected lane fixture
}
const PUDDLES = [[5, 24.4, 1], [13, 25.2, 0.7], [29, 24.1, 0.9], [8, 31.5, 1.1], [37, 31, 0.8], [3, 26.6, 1.2], [31, 29.4, 1], [18, 2.2, 1.2], [9, 2.7, 0.8], [26, 35.5, 1], [15, 40.4, 1.3], [40, 34.5, 0.9], [44, 26.5, 1]];
function outdoorPath(roofsToo) {
  ctx.beginPath();
  const R = (x0, y0, x1, y1) => { const a = P(x0, y0), b = P(x1, y0), c = P(x1, y1), d = P(x0, y1); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath(); };
  R(EXT.x0, 23, EXT.x1, 26); R(EXT.x0, 30, EXT.x1, 33); R(EXT.x0, 33, EXT.x1, EXT.y1); R(EXT.x0, 1, EXT.x1, 4); R(0, 4, 4, 23); R(33, 4, 35, 23);
  if (!roofsToo) R(EXT.x0, 26, EXT.x1, 30);
}
function roadPath() { ctx.beginPath(); const a = P(EXT.x0, 26), b = P(EXT.x1, 26), c = P(EXT.x1, 30), d = P(EXT.x0, 30); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath(); }

// ---------------------------------------------------------------- lighting
function glow(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col[0], col[1], col[2], a));
  g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

function drawLighting() {
  const amb = ambient();
  if (amb[0] > 250 && amb[1] > 250 && amb[2] > 250) return;
  const lw = lightCanvas.width, lh = lightCanvas.height;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = rgb(...amb); lctx.fillRect(0, 0, lw, lh);
  const z = cam.zoom * 0.5;
  lctx.setTransform(z, 0, 0, z, lw / 2 - cam.x * z, lh / 2 - cam.y * z);
  lctx.globalCompositeOperation = 'lighter';
  const k = env.night; // stronger contrast at night
  const add = (x, y, zz, r, col, a) => { const [sx, sy] = P(x, y, zz); glow(lctx, sx, sy, r, col, a); };
  // store interior lights
  const sl = env.storeLight;
  if (sl > 0.05) {
    const a = 0.55 * sl * (0.4 + k * 0.6);
    lctx.globalCompositeOperation = 'source-over';
    const ic = [lerp(amb[0], 255, sl * 0.97), lerp(amb[1], 248, sl * 0.97), lerp(amb[2], 236, sl * 0.97)];
    lctx.fillStyle = rgb(...ic);
    const S = G.building || L.store;
    lctx.beginPath();
    const pts = [P(S.x0 + 1, S.y0 + 1, 90), P(S.x1, S.y0 + 1, 90), P(S.x1, S.y0 + 1, 0), P(S.x1, S.y1, 0), P(S.x0 + 1, S.y1, 0), P(S.x0 + 1, S.y1, 90)];
    lctx.moveTo(...pts[0]); for (const p of pts.slice(1)) lctx.lineTo(...p); lctx.closePath();
    lctx.fill();
    lctx.globalCompositeOperation = 'lighter';
    for (let x = S.x0 + 3; x < S.x1; x += 5) for (let y = S.y0 + 2; y < S.y1; y += 4) add(x, y, 10, 70, [255, 240, 210], a * 0.25);
    // spill out the front windows onto the sidewalk
    for (let x = S.x0 + 2; x < S.x1; x += 3) add(x, S.y1 + 1.4, 0, 60, [255, 230, 180], a * 0.55);
  }
  if (k > 0.05) {
    if (env.lampsOn) {
      for (const p of props) {
        if (p.type === 'lamp' || p.type === 'lampS') { const off = p.side > 0 ? 0.4 : -0.4; add(p.x - 0.0, p.y + off * 0.3, 0, 95, [255, 220, 150], 0.85 * k); add(p.x, p.y, 100, 26, [255, 235, 180], 0.8 * k); }
        if (p.type === 'lampP') { add(p.x, p.y, 0, 70, [255, 225, 160], 0.7 * k); add(p.x, p.y, 66, 18, [255, 240, 200], 0.8 * k); }
        if (p.type === 'shelter') add(p.x, p.y, 30, 50, [220, 235, 255], 0.6 * k);
        if (p.type === 'tlight') add(p.x, p.y, 80, 14, [255, 120, 120], 0.6 * k);
        if (p.type === 'cafetable' && G.minute < 21 * 60) add(p.x, p.y, 20, 22, [255, 200, 120], 0.25 * k);
      }
    }
    // building windows
    for (const b of BUILDINGS) {
      const fh = (b.h - 50) / (b.floors - 1);
      const W1 = (b.x1 - b.x0) * 32;
      for (let fl = 0; fl < b.floors - 1; fl++) for (let i = 0; i * 26 + 14 < W1; i++) {
        if (!windowLit(b.x0 * 3, i, fl)) continue;
        const u = (10 + i * 26) / 32;
        const [wx, wy] = P(b.x0 + u, b.y1, b.h - 8 - fl * fh);
        lctx.fillStyle = rgba(255, 200, 120, 0.9 * k);
        lctx.beginPath(); lctx.moveTo(wx - 2, wy - 2); lctx.lineTo(wx + 16, wy + 7); lctx.lineTo(wx + 16, wy + 9 + fh * 0.55); lctx.lineTo(wx - 2, wy + fh * 0.55); lctx.closePath(); lctx.fill();
      }
      // ground floor shop glow
      for (let u = 1; u < b.x1 - b.x0; u += 2.5) add(b.x0 + u, b.y1 + 0.5, 20, 50, [255, 210, 140], 0.6 * k);
    }
    for (const b of BG) {
      const W1 = (b.x1 - b.x0) * 32;
      for (let r = 0; r * 22 + 30 < b.h; r++) for (let i = 0; i * 18 + 12 < W1; i++) {
        if (!windowLit(b.seed + 100, i, r)) continue;
        const [wx, wy] = P(b.x0 + (6 + i * 18) / 32, b.y1, b.h - 10 - r * 22);
        lctx.fillStyle = rgba(255, 200, 120, 0.85 * k);
        lctx.beginPath(); lctx.moveTo(wx, wy); lctx.lineTo(wx + 9, wy + 4.5); lctx.lineTo(wx + 9, wy + 17.5); lctx.lineTo(wx, wy + 13); lctx.closePath(); lctx.fill();
      }
    }
    // vehicles: headlights
    for (const v of G.vehicles) {
      if (v.state === 'parked') continue;
      const fx = v.x + v.dir * (v.len / 2 + 1.4);
      add(fx, v.y, 0, 70, [255, 245, 210], 0.55 * k);
      add(v.x + v.dir * v.len / 2, v.y, 8, 18, [255, 250, 230], 0.9 * k);
      add(v.x - v.dir * v.len / 2, v.y, 8, 14, [255, 60, 60], 0.6 * k);
      if (v.siren) add(v.x, v.y, 34, 60, Math.floor(G.rt * 6) % 2 ? [255, 40, 40] : [40, 90, 255], 0.7);
    }
    // loading dock flood light and alley lamp
    add(26.5, 3.0, 0, 85, [255, 220, 160], 0.8 * k); add(26.5, 4.0, 60, 16, [255, 235, 190], 0.9 * k);
    add(10, 2.5, 0, 60, [200, 220, 255], 0.35 * k);
    // apartment door / café sign / pharmacy cross
    add(39.6, 23.2, 30, 40, [255, 190, 100], 0.6 * k);
    add(52, 23.2, 44, 40, [120, 190, 255], 0.6 * k);
    if (!G.building && isOpen()) add(24, 22.6, 40, 30, [255, 80, 160], 0.6 * k);
    G.hooks.extraLights?.(add, k);
    add(20, 23.4, 70, 40, [120, 255, 170], 0.35 * k);
  }
  // store interior accents (cooler glow, oven, kiosks) visible day & night
  if (sl > 0.05 && !G.building) {
    for (let x = 7.5; x < 32; x += 2) if (x < 21 || x > 23) add(x, 10.2, 30, 26, [200, 230, 255], 0.35 * (0.3 + k));
    for (const kk of [20.5, 22.5, 24.5]) add(kk, 19.6, 34, 14, [120, 220, 255], 0.5 * (0.3 + k));
    add(5.3, 9.8, 0, 1, [0, 0, 0], 0);
  }
  if (G.ovenGlow > 0.05) add(5.5, 19.6, 20, 40, [255, 140, 40], 0.8 * G.ovenGlow);
  if (G.outage) { for (const [x, y] of [[17, 21.5], [30, 4.8], [5.2, 8]]) add(x, y, 60, 40, [255, 60, 60], 0.7); }
  if (G.agents.some((a) => a.playing)) add(25.5, 31.0, 20, 40, [255, 210, 140], 0.25 * k);
  if (W.flash > 0) { lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.fillStyle = `rgba(255,255,255,${W.flash})`; lctx.fillRect(0, 0, lw, lh); }

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(lightCanvas, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  // bloom for bright bulbs
  if (k > 0.15) {
    const z2 = cam.zoom * dpr;
    ctx.save();
    ctx.setTransform(z2, 0, 0, z2, canvas.width / 2 - cam.x * z2, canvas.height / 2 - cam.y * z2);
    ctx.globalCompositeOperation = 'screen';
    const b = (x, y, zz, r, col, a) => { const [sx, sy] = P(x, y, zz); glow(ctx, sx, sy, r, col, a); };
    if (env.lampsOn) for (const p of props) {
      if (p.type === 'lamp' || p.type === 'lampS') { const arm = p.side > 0 ? 1 : -1; const [sx, sy] = P(p.x, p.y); glow(ctx, sx + arm * -9, sy - 96 + 4 + arm * 4.5 + 1, 16, [255, 220, 150], 0.5 * k); }
      if (p.type === 'lampP') b(p.x, p.y, 66, 12, [255, 230, 170], 0.5 * k);
    }
    for (const v of G.vehicles) if (v.state !== 'parked' && v.dir > 0) b(v.x + v.len / 2, v.y, 8, 10, [255, 250, 220], 0.5 * k);
    if (!G.building && isOpen()) b(24.2, 22.55, 44, 14, [255, 80, 160], 0.45 * k);
    G.hooks.extraBloom?.(b, k);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- weather
function storeClip() {
  // exclude the open-top store so rain doesn't fall inside
  const S = G.building || L.store;
  const pts = [P(S.x0, S.y0, 82), P(S.x1 + 1, S.y0, 82), P(S.x1 + 1, S.y0, 0), P(S.x1 + 1, S.y1 + 1, 0), P(S.x0, S.y1 + 1, 0), P(S.x0, S.y1 + 1, 82)];
  const z = cam.zoom * dpr;
  ctx.beginPath();
  ctx.rect(0, 0, canvas.width, canvas.height);
  const tp = (p) => [canvas.width / 2 + (p[0] - cam.x) * z, canvas.height / 2 + (p[1] - cam.y) * z];
  ctx.moveTo(...tp(pts[0])); for (const p of pts.slice(1)) ctx.lineTo(...tp(p)); ctx.closePath();
  ctx.clip('evenodd');
}
function drawWeather(view, dt) {
  const Wd = canvas.width, Hd = canvas.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (W.fog > 0.03) {
    const g = ctx.createLinearGradient(0, 0, 0, Hd);
    g.addColorStop(0, `rgba(210,215,225,${W.fog * 0.55})`); g.addColorStop(1, `rgba(200,205,215,${W.fog * 0.25})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Hd);
  }
  const sp = G.paused ? 0 : Math.min(G.speed, 6);
  if (W.rain > 0.03 || W.snow > 0.03) storeClip();
  if (W.rain > 0.03) {
    const n = Math.floor(rain.length * W.rain);
    ctx.strokeStyle = `rgba(200,215,240,${0.35 + W.rain * 0.25})`; ctx.lineWidth = 1 * dpr;
    ctx.beginPath();
    const len = 14 * dpr, wind = W.wind * 4 * dpr;
    for (let i = 0; i < n; i++) {
      const r = rain[i];
      r.y += dt * 1.6 * r.s * (sp ? 1 : 0); r.x += dt * 0.05 * W.wind * (sp ? 1 : 0);
      if (r.y > 1) { r.y -= 1; r.x = vrand(); }
      if (r.x > 1) r.x -= 1;
      const x = r.x * Wd, y = r.y * Hd;
      ctx.moveTo(x, y); ctx.lineTo(x - wind, y + len * r.s);
    }
    ctx.stroke();
  }
  if (W.snow > 0.03) {
    const n = Math.floor(snow.length * W.snow);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < n; i++) {
      const s = snow[i];
      s.y += dt * 0.12 * s.s * (sp ? 1 : 0); s.p += dt * 2;
      if (s.y > 1) { s.y -= 1; s.x = vrand(); }
      const x = (s.x + Math.sin(s.p) * 0.01 + W.wind * 0.02 * s.y) * Wd, y = s.y * Hd;
      ctx.beginPath(); ctx.arc(x % Wd, y, (1 + s.s) * dpr * Math.max(0.6, cam.zoom * 0.8), 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays
function bubble(x, y, icon, scale = 1) {
  const s = scale;
  rrect(ctx, x - 9 * s, y - 18 * s, 18 * s, 15 * s, 6 * s, 'rgba(255,255,255,0.95)', OUT, 1);
  poly(ctx, [[x - 3 * s, y - 3.5 * s], [x + 2 * s, y - 3.5 * s], [x - 1 * s, y + 1 * s]], 'rgba(255,255,255,0.95)', null);
  text(ctx, icon, x, y - 10.5 * s, { size: 10 * s });
}
function drawOverlays(view) {
  const z = cam.zoom * dpr;
  ctx.setTransform(z, 0, 0, z, canvas.width / 2 - cam.x * z, canvas.height / 2 - cam.y * z);
  const sc = clamp(1 / cam.zoom, 0.8, 1.8);
  for (const a of G.agents) {
    if (a.dead || a.hidden) continue;
    const s = a.look?.scale || 1;
    const [sx, sy] = P(a.x, a.y, (a.kind === 'dog' ? 26 : 50 * s));
    if (sx < view.x0 || sx > view.x1 || sy < view.y0 || sy > view.y1) continue;
    if (a.bubble) bubble(sx, sy, a.bubble.icon, sc * 0.9);
    if ((G.showLabels && (a.staff || a === G.selected)) || a === G.selected) {
      const nm = a.name.split(' ')[0];
      const yy = sy - (a.bubble ? 20 * sc : 2);
      ctx.save(); ctx.translate(sx, yy); ctx.scale(sc, sc);
      ctx.font = '800 8px Nunito, system-ui, sans-serif';
      const w = ctx.measureText(nm).width + 10;
      rrect(ctx, -w / 2, -12, w, 11, 5, a.staff ? '#2e9e5b' : a === G.selected ? '#ffd600' : '#ffffffd0', OUT, 0.8);
      text(ctx, nm, 0, -6.3, { size: 8, color: a.staff ? '#fff' : '#2a2230' });
      ctx.restore();
    }
    if (a.playing && Math.floor(G.rt * 2 + a.id) % 3 === 0) text(ctx, '♪', sx + 8 + Math.sin(G.rt * 3) * 4, sy - (G.rt * 20 % 18), { size: 9, color: '#ffd54f', stroke: OUT, lw: 2 });
  }
  for (const v of G.vehicles) {
    if (v.honk > 0) { const [sx, sy] = P(v.x, v.y, v.h + 14); text(ctx, 'HONK!', sx, sy, { size: 8 * sc, color: '#ffeb3b', stroke: OUT, lw: 3 }); }
    if (v === G.selected) { const [sx, sy] = P(v.x, v.y, v.h + 10); text(ctx, v.kind === 'bus' ? `Route ${v.route}` : v.plate, sx, sy, { size: 8 * sc, color: '#ffd600', stroke: OUT, lw: 3 }); }
  }
  // beeps
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += 1 / 60;
    if (f.t > 0.6) { G.fx.splice(i, 1); continue; }
    const [sx, sy] = P(f.x, f.y, 34 + f.t * 30);
    ctx.globalAlpha = 1 - f.t / 0.6;
    text(ctx, f.txt, sx, sy, { size: 6 * sc, color: '#7fff9f', stroke: OUT, lw: 2 });
    ctx.globalAlpha = 1;
  }
  // lane queue numbers above lane lights
  for (const l of lanes) if (l.queue.length > 2) { const [sx, sy] = P(l.serve.x - 1, 18.2, 80); text(ctx, `${l.queue.length} in line`, sx, sy, { size: 6 * sc, color: '#fff', stroke: OUT, lw: 2.5 }); }
}

G.hooks.beep = (x, y) => { G.hooks.sfx?.('beep', x, y); if (G.fx.length < 30 && cam.zoom > 0.6) G.fx.push({ x, y, t: 0, txt: 'beep' }); };

export function pickAt(mx, my) {
  const [wx, wy] = screenToWorld(mx, my);
  // prefer people/vehicles over static objects, searching top-most first
  let fallback = null;
  for (let i = pickList.length - 1; i >= 0; i--) {
    const d = pickList[i];
    const e = d.ent;
    if (e.cls === 'person' || e.cls === 'critter') {
      const s = e.look?.scale || 1;
      const [sx, sy] = P(e.x, e.y);
      const hh = e.kind === 'dog' ? 20 : e.cls === 'critter' ? 12 : 46 * s;
      if (wx > sx - 11 && wx < sx + 11 && wy > sy - hh && wy < sy + 5) return e;
    } else if (e.cls === 'vehicle') {
      if (wx > d.sx0 + 6 && wx < d.sx1 - 6 && wy > d.sy0 + 4 && wy < d.sy1 - 4) {
        // refine using footprint rhombus extruded
        const [tx, ty] = worldToTile(wx, wy + 15);
        if (tx > d.x0 - 0.6 && tx < d.x1 + 0.6 && ty > d.y0 - 1.2 && ty < d.y1 + 0.6) return e;
      }
    } else if (!fallback) {
      const [tx, ty] = worldToTile(wx, wy);
      const [tx2, ty2] = worldToTile(wx, wy + Math.min(d.h, 60));
      const inside = (x, y) => x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1;
      if (inside(tx, ty) || inside(tx2, ty2) || inside((tx + tx2) / 2, (ty + ty2) / 2)) fallback = e;
    }
  }
  if (fallback) return fallback;
  // ground info
  const [tx, ty] = worldToTile(wx, wy);
  if (ty >= 26 && ty < 30 && tx > -10 && tx < 58) return { kind: 'info', title: 'Halvorsen Avenue', text: 'A busy two-way city street with parking lanes, bus stops for routes 7 and 12, and a signalised crosswalk in front of FreshMart.' };
  if (ty >= 33 && tx > -10 && tx < 58) return { kind: 'info', title: 'Linden Square Park', text: 'Pocket park with a fountain, playground, benches and a jogging loop. Pigeons included free of charge.' };
  if (ty >= 1 && ty < 4) return { kind: 'info', title: 'Service alley', text: 'Delivery trucks unload at FreshMart\'s loading dock here. Dumpsters are emptied early each morning. A stray cat named Smudge lives here.' };
  return null;
}

export function clampCamera() {
  const a = P(0, 0), b = P(MAP_W, MAP_H), lft = P(0, MAP_H), rgt = P(MAP_W, 0);
  cam.tx = clamp(cam.tx, lft[0] + 100, rgt[0] - 100);
  cam.ty = clamp(cam.ty, a[1] - 150, b[1] - 50);
}
export { lerp };
