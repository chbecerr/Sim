// Office scene renderer.
import { G, HW, HH } from '../config.js';
import { clamp, rgb, rgba, vrnd, vrand, mix } from '../util.js';
import { P, OUT, ell, rrect, text, poly, line, drawPerson, personBounds, drawDog } from '../draw.js';
import { W, ambient, skyColors, daylight } from '../clock.js';
import { fixtures, walls, seats, rooms, zones, S, PLATE, roomAt, zoneAt } from './layout.js';
import { O } from './sim.js';
import { drawHeat } from '../features.js';
import { drawTile, drawWall, drawFixture, drawChair, drawTower, drawLow, drawFacade, drawGondola, TOWERS, LOW, deskOn } from './art.js';

export const cam = { x: 0, y: 0, zoom: 1, tx: 0, ty: 0, tzoom: 1 };
let canvas, ctx, dpr = 1, VW = 0, VH = 0, lightCanvas, lctx;
export const pickList = [];
export const prof = {};

export function initRender(cv) {
  canvas = cv; ctx = canvas.getContext('2d');
  lightCanvas = document.createElement('canvas'); lctx = lightCanvas.getContext('2d');
  buildStatics();
  const c = P(19, 15);
  cam.x = cam.tx = c[0]; cam.y = cam.ty = c[1] - 40;
  resize();
  window.addEventListener('resize', resize);
}
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  VW = canvas.clientWidth; VH = canvas.clientHeight;
  canvas.width = Math.round(VW * dpr); canvas.height = Math.round(VH * dpr);
  lightCanvas.width = Math.ceil(VW / 2); lightCanvas.height = Math.ceil(VH / 2);
  if (!cam.fitted) { cam.zoom = cam.tzoom = clamp(Math.min(VW / 2176, VH / 1200) * 1.25, 0.4, 1.6); cam.fitted = true; if (VW > 900) { cam.x -= 130 / cam.zoom; cam.tx = cam.x; } }
}
export function screenToWorld(mx, my) { return [(mx - VW / 2) / cam.zoom + cam.x, (my - VH / 2) / cam.zoom + cam.y]; }
export function worldToTile(wx, wy) { const a = wx / HW, b = wy / HH; return [(a + b) / 2, (b - a) / 2]; }
export function clampCamera() {
  const l = P(1, 29), r = P(39, 1), t = P(1, 1), b = P(39, 29);
  cam.tx = clamp(cam.tx, l[0] + 80, r[0] - 80);
  cam.ty = clamp(cam.ty, t[1] - 220, b[1] + 60);
}

// ---------------------------------------------------------------- floor chunks
const CH = 512;
const chunks = new Map();
let chunkRes = 0;
const GB = { sx0: (PLATE.x0 - PLATE.y1) * HW, sy0: (PLATE.x0 + PLATE.y0) * HH, sx1: (PLATE.x1 - PLATE.y0) * HW, sy1: (PLATE.x1 + PLATE.y1) * HH };
function buildChunk(i, j, res) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(CH * res);
  const g = c.getContext('2d');
  const ox = GB.sx0 + i * CH, oy = GB.sy0 + j * CH;
  g.setTransform(res, 0, 0, res, -ox * res, -oy * res);
  let any = false;
  for (let y = PLATE.y0; y < PLATE.y1; y++) for (let x = PLATE.x0; x < PLATE.x1; x++) {
    const sx = (x - y) * HW, sy = (x + y) * HH;
    if (sx + HW < ox || sx - HW > ox + CH || sy + 2 * HH < oy || sy > oy + CH) continue;
    drawTile(g, x, y); any = true;
  }
  return any ? c : null;
}
function drawGround(view) {
  const res = clamp(Math.pow(2, Math.round(Math.log2(cam.zoom * dpr) * 2) / 2), 0.35, 2.5);
  if (res !== chunkRes) { chunks.clear(); chunkRes = res; }
  const i0 = Math.max(0, Math.floor((view.x0 - GB.sx0) / CH)), i1 = Math.floor((Math.min(view.x1, GB.sx1) - GB.sx0) / CH);
  const j0 = Math.max(0, Math.floor((view.y0 - GB.sy0) / CH)), j1 = Math.floor((Math.min(view.y1, GB.sy1) - GB.sy0) / CH);
  let built = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = i + ',' + j;
    let c = chunks.get(k);
    if (c === undefined) { if (built > 3) continue; c = buildChunk(i, j, res); chunks.set(k, c); built++; }
    if (c) ctx.drawImage(c, GB.sx0 + i * CH, GB.sy0 + j * CH, CH, CH);
  }
}

// ---------------------------------------------------------------- drawables
let statics = [];
function sbox(d) {
  d.sx0 = (d.x0 - d.y1) * HW - 8; d.sx1 = (d.x1 - d.y0) * HW + 8;
  d.sy0 = (d.x0 + d.y0) * HH - d.h - 4; d.sy1 = (d.x1 + d.y1) * HH + 4;
  return d;
}
const mk = (b, draw, ent, extra = {}) => sbox({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, h: b.h, draw, ent, ...extra });
function buildStatics() {
  statics = [];
  for (const w of walls) statics.push(mk({ ...w, h: w.h + 6 }, (c, env) => drawWall(c, w, env), w.kind === 'core' ? { kind: 'core' } : null));
  for (const f of fixtures) {
    let h = f.h;
    if (f.type === 'pod') h = 50;
    if (f.type === 'booth') h = 80;
    const b = f.type === 'tvwall' && f.face === 's' ? { x0: f.x0, x1: f.x1, y0: f.y0 + 0.55, y1: f.y0 + 0.75, h: 60 } : { x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, h };
    statics.push(mk(b, (c, env) => drawFixture(c, f, env), { kind: 'fixture', f }));
  }
  for (const s of seats) {
    if (s.kind === 'sofa' || s.kind === 'beanbag') continue;
    statics.push(mk({ x0: s.x - 0.22, x1: s.x + 0.22, y0: s.y - 0.22, y1: s.y + 0.22, h: 30 }, (c) => { if (!s.occupant || s.occupant.dead || s.occupant.hidden) drawChair(c, s); }, null));
  }
}

const env = {
  night: 0,
  doorOpen: (w) => G.agents.some((a) => !a.hidden && a.x > w.x0 - 0.9 && a.x < w.x1 + 0.9 && a.y > w.y0 - 0.9 && a.y < w.y1 + 0.9),
  roomActive: (f) => {
    const r = roomAt(f.x0 + 0.5, f.y0 + 0.9) || roomAt(f.x0 + 0.5, f.y0 + 1.2);
    if (!r) return null;
    const m = G.minute;
    return r.bookings.find((b) => m >= b.start && m < b.end && b.present.size > 0) || null;
  },
  tvOn: false, allHands: false, pingpong: false,
};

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
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = list[i], b = list[j];
    if (!overlaps(a, b)) continue;
    if (behind(a, b)) b._pre.push(a); else a._pre.push(b);
  }
  list.sort((a, b) => (a.x0 + a.x1 + a.y0 + a.y1) - (b.x0 + b.x1 + b.y0 + b.y1));
  const out = [];
  const visit = (d) => { if (d._v) return; d._v = 1; for (const p of d._pre) visit(p); out.push(d); };
  for (const d of list) visit(d);
  return out;
}

// ---------------------------------------------------------------- frame
const rain = [], snow = [], clouds = [];
for (let i = 0; i < 420; i++) rain.push({ x: vrand(), y: vrand(), s: vrnd(0.7, 1.3) });
for (let i = 0; i < 300; i++) snow.push({ x: vrand(), y: vrand(), s: vrnd(0.5, 1.5), p: vrnd(0, 6) });
for (let i = 0; i < 9; i++) clouds.push({ x: vrand() * 1.4 - 0.2, y: vrnd(0.05, 0.55), s: vrnd(0.6, 1.5), v: vrnd(0.004, 0.01) });

export function render(dtReal) {
  const night = 1 - daylight();
  env.night = night;
  const m = G.minute;
  env.allHands = O.bookings.some((b) => b.kind === 'allhands' && m >= b.start && m < b.end);
  env.tvOn = env.allHands || G.agents.some((a) => a.seat && a.seat.kind === 'sofa' && !a.hidden);
  env.pingpong = O.pingpong[0]?.atTable && O.pingpong[1]?.atTable;

  cam.zoom += (cam.tzoom - cam.zoom) * Math.min(1, dtReal * 10);
  if (G.follow && G.selected && G.selected.x !== undefined) { const p = P(G.selected.x, G.selected.y, 20); cam.tx = p[0]; cam.ty = p[1]; }
  cam.x += (cam.tx - cam.x) * Math.min(1, dtReal * 8);
  cam.y += (cam.ty - cam.y) * Math.min(1, dtReal * 8);

  // sky
  const sky = skyColors();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const grd = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grd.addColorStop(0, rgb(...sky.top)); grd.addColorStop(1, rgb(...sky.bot));
  ctx.fillStyle = grd; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (night > 0.5 && W.cloud < 0.7) { ctx.fillStyle = `rgba(255,255,255,${(night - 0.5) * 1.4})`; for (let i = 0; i < 110; i++) ctx.fillRect((i * 9301 % 997) / 997 * canvas.width, (i * 4919 % 613) / 613 * canvas.height * 0.55, 1.5 * dpr, 1.5 * dpr); }
  drawSkyline(night);
  drawClouds(dtReal, sky.d);
  const z = cam.zoom * dpr;
  ctx.setTransform(z, 0, 0, z, canvas.width / 2 - cam.x * z, canvas.height / 2 - cam.y * z);
  const view = { x0: cam.x - VW / 2 / cam.zoom, x1: cam.x + VW / 2 / cam.zoom, y0: cam.y - VH / 2 / cam.zoom, y1: cam.y + VH / 2 / cam.zoom };

  for (const t of TOWERS) drawTower(ctx, t, night);
  drawFacade(ctx, night);
  for (const b of LOW) drawLow(ctx, b, night);
  drawGround(view);
  drawHeat(ctx, P);
  // selection ring
  const s = G.selected;
  if (s && s.x !== undefined && s.cls === 'person' && !s.hidden) { const [sx, sy] = P(s.x, s.y); const pulse = 1 + Math.sin(G.rt * 5) * 0.08; ell(ctx, sx, sy, 15 * pulse, 7 * pulse, 'rgba(255,214,0,0.25)', '#ffd600', 2); }
  if (s && s.kind === 'room') { const r = s.r; poly(ctx, [P(r.x0, r.y0), P(r.x1, r.y0), P(r.x1, r.y1), P(r.x0, r.y1)], 'rgba(255,214,0,0.12)', '#ffd600', 2); }

  const list = [];
  const vis = (d) => d.sx1 > view.x0 && d.sx0 < view.x1 && d.sy1 > view.y0 && d.sy0 < view.y1;
  for (const st of statics) if (vis(st)) list.push(st);
  for (const a of G.agents) {
    if (a.dead || a.hidden) continue;
    const d = a.kind === 'dog'
      ? sbox({ x0: a.x - 0.18, x1: a.x + 0.18, y0: a.y - 0.12, y1: a.y + 0.12, h: 24, draw: (c) => drawDog(c, a), ent: a })
      : sbox({ ...personBounds(a), draw: (c) => drawPerson(c, a), ent: a });
    if (vis(d)) list.push(d);
  }
  const wsh = O.events.washers;
  if (wsh && m >= wsh.t0 && m < wsh.t1 && night < 0.5) {
    const wx = 3 + ((m - wsh.t0) / (wsh.t1 - wsh.t0)) * 34;
    list.push(sbox({ x0: wx - 1.3, x1: wx + 1.3, y0: 0.3, y1: 0.9, h: 90, draw: (c) => drawGondola(c, wx, 0.6), ent: { kind: 'info', title: 'Window washers', text: 'A gondola crew squeegeeing the 24th-floor glass. They have the best view in the city.' } }));
  }
  const sorted = topoSort(list);
  pickList.length = 0;
  for (const d of sorted) { d.draw(ctx, env); if (d.ent) pickList.push(d); }

  drawLighting(night);
  drawWeather(dtReal);
  drawOverlays(view);
}

// screen-space skyline far away (parallax)
function drawSkyline(night) {
  const Wc = canvas.width, Hc = canvas.height;
  const layers = [[0.12, 0.62, '#9fb0c4', 0.55, 7], [0.25, 0.7, '#8596ac', 0.75, 11]];
  for (const [par, base, col, alpha, seed] of layers) {
    const off = -cam.x * par * dpr * cam.zoom * 0.3;
    const c = mix([parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16)], [25, 30, 55], night * 0.8);
    ctx.fillStyle = rgba(c[0], c[1], c[2], alpha);
    let x = ((off % (60 * dpr)) - 60 * dpr);
    let i = 0;
    const by = Hc * base - cam.y * par * 0.15 * dpr;
    while (x < Wc) {
      const w = (24 + ((i * 7919 + seed * 13) % 50)) * dpr;
      const h = (40 + ((i * 104729 + seed * 31) % 170)) * dpr;
      ctx.fillRect(x, by - h, w - 2 * dpr, h + Hc);
      if (night > 0.3) {
        ctx.fillStyle = `rgba(255,214,140,${0.55 * night})`;
        for (let k = 0; k < h / (9 * dpr); k++) for (let q = 0; q < w / (7 * dpr) - 1; q++) if (((i * 31 + k * 17 + q * 7 + seed) % 11) < 2) ctx.fillRect(x + 3 * dpr + q * 7 * dpr, by - h + 5 * dpr + k * 9 * dpr, 2.5 * dpr, 3.5 * dpr);
        ctx.fillStyle = rgba(c[0], c[1], c[2], alpha);
      }
      x += w; i++;
    }
  }
}
function drawClouds(dt, day) {
  const Wc = canvas.width, Hc = canvas.height;
  const n = Math.round(2 + W.cloud * 7);
  for (let i = 0; i < n; i++) {
    const c = clouds[i];
    if (!G.paused) c.x += dt * c.v * (0.5 + W.wind);
    if (c.x > 1.3) c.x = -0.3;
    const x = c.x * Wc, y = c.y * Hc * 0.6, s = c.s * dpr * 60;
    const shade0 = 255 * (0.35 + 0.65 * day) * (1 - W.rain * 0.3);
    ctx.fillStyle = rgba(shade0, shade0, shade0 + 5, 0.55);
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(x + (k - 2) * s * 0.55, y + Math.sin(k * 2) * s * 0.12, s * 0.6, s * 0.32, 0, 0, 7); ctx.fill(); }
  }
}

// ---------------------------------------------------------------- lighting
function plateHex(zz = 110) {
  return [P(PLATE.x0 + 1, PLATE.y0 + 1, zz), P(PLATE.x1 - 1, PLATE.y0 + 1, zz), P(PLATE.x1 - 1, PLATE.y0 + 1, 0), P(PLATE.x1 - 1, PLATE.y1 - 1, 0), P(PLATE.x0 + 1, PLATE.y1 - 1, 0), P(PLATE.x0 + 1, PLATE.y1 - 1, zz)];
}
function glow(c, x, y, r, col, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col[0], col[1], col[2], a)); g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}
function drawLighting(night) {
  const amb = ambient();
  const lw = lightCanvas.width, lh = lightCanvas.height;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = '#ffffff'; lctx.fillRect(0, 0, lw, lh);
  const z = cam.zoom * 0.5;
  lctx.setTransform(z, 0, 0, z, lw / 2 - cam.x * z, lh / 2 - cam.y * z);
  // interior baseline: daylight through the glass, deep blue at night
  const dayIn = mix([70, 80, 125], [255, 255, 255], Math.min(1, (1 - night) * 1.1));
  const base = mix(dayIn, amb, 0.3);
  const poly2 = (pts, col) => { lctx.fillStyle = col; lctx.beginPath(); lctx.moveTo(...pts[0]); for (const p of pts.slice(1)) lctx.lineTo(...p); lctx.closePath(); lctx.fill(); };
  poly2(plateHex(), rgb(...base));
  // lit zones
  const lit = [255, 250, 240];
  for (const zn of zones) {
    if (zn.level < 0.02) continue;
    const c = mix(base, lit, zn.level * (zn.id === 'server' ? 0.6 : 0.97));
    poly2([P(zn.x0, zn.y0, 95), P(zn.x1, zn.y0, 95), P(zn.x1, zn.y0, 0), P(zn.x1, zn.y1, 0), P(zn.x0, zn.y1, 0), P(zn.x0, zn.y1, 95)], rgb(...c));
  }
  lctx.globalCompositeOperation = 'lighter';
  const add = (x, y, zz, r, col, a) => { const [sx, sy] = P(x, y, zz); glow(lctx, sx, sy, r, col, a); };
  const k = Math.max(0.15, night);
  // monitors in use
  for (const s of seats) if (s.desk && deskOn(s)) add(s.desk.x + 0.5, s.desk.y + 0.5, 34, 30, [150, 190, 255], 0.5 * k);
  // exit signs, elevator lights, server LEDs, kitchen appliances
  add(S.stairs.x, 7.0, 64, 22, [80, 255, 120], 0.6 * k);
  for (const e of S.elevators) { add(e.x, 7.0, 64, 14, [255, 190, 90], 0.5 * k); if (e.open > 0.1) add(e.x, 7.6, 20, 60, [255, 240, 200], 0.8 * e.open); }
  add(4.5, 3.5, 40, 70, O.incident ? [255, 40, 40] : [80, 255, 160], (O.incident ? 0.7 : 0.35) * k);
  add(2.6, 9.5, 40, 20, [255, 90, 90], 0.4 * k);
  if (env.tvOn) add(2.5, 16.5, 30, 50, [120, 180, 255], 0.6 * k);
  add(2.6, 19.5, 40, 30, [200, 80, 255], 0.5 * k);
  for (const f of fixtures) if (f.type === 'tvwall' && env.roomActive(f)) add((f.x0 + f.x1) / 2, f.y0 + (f.face === 's' ? 1.2 : 1), 36, 50, [200, 220, 255], 0.5 * k);
  for (const r of ['execA', 'execB', 'execC']) { const ro = rooms[r]; if (ro.own.occupant) add(ro.own.x - 0.6, 3.6, 34, 30, [255, 220, 140], 0.7 * k); }
  // guard's flashlight
  for (const a of G.agents) if (a.flash && !a.hidden) {
    const [sx, sy] = P(a.x, a.y, 0), [tx, ty] = P(a.x + a.fx * 3.2, a.y + a.fy * 3.2, 0);
    const g = lctx.createLinearGradient(sx, sy, tx, ty);
    g.addColorStop(0, 'rgba(255,250,220,0.9)'); g.addColorStop(1, 'rgba(255,250,220,0)');
    lctx.fillStyle = g;
    const px = -(ty - sy) * 0.35, py = (tx - sx) * 0.35;
    lctx.beginPath(); lctx.moveTo(sx, sy - 10); lctx.lineTo(tx + px, ty + py); lctx.lineTo(tx - px, ty - py); lctx.closePath(); lctx.fill();
  }
  if (W.flash > 0) { lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.fillStyle = `rgba(255,255,255,${W.flash})`; lctx.fillRect(0, 0, lw, lh); }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(lightCanvas, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  if (W.flash > 0) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,255,255,${W.flash * 0.35})`; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore(); }
}

// ---------------------------------------------------------------- weather outside the glass
function drawWeather(dt) {
  const Wd = canvas.width, Hd = canvas.height;
  if (W.rain < 0.03 && W.snow < 0.03 && W.fog < 0.03) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const z = cam.zoom * dpr;
  const tp = (p) => [Wd / 2 + (p[0] - cam.x) * z, Hd / 2 + (p[1] - cam.y) * z];
  ctx.beginPath(); ctx.rect(0, 0, Wd, Hd);
  const pts = plateHex(112).map(tp);
  ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.closePath();
  ctx.clip('evenodd');
  if (W.fog > 0.03) { const g = ctx.createLinearGradient(0, 0, 0, Hd); g.addColorStop(0, `rgba(215,220,230,${W.fog * 0.7})`); g.addColorStop(1, `rgba(200,205,215,${W.fog * 0.5})`); ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Hd); }
  const sp = G.paused ? 0 : 1;
  if (W.rain > 0.03) {
    const n = Math.floor(rain.length * W.rain);
    ctx.strokeStyle = `rgba(200,215,240,${0.35 + W.rain * 0.25})`; ctx.lineWidth = dpr;
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const r = rain[i]; r.y += dt * 1.6 * r.s * sp; if (r.y > 1) { r.y -= 1; r.x = vrand(); } const x = r.x * Wd, y = r.y * Hd; ctx.moveTo(x, y); ctx.lineTo(x - W.wind * 4 * dpr, y + 14 * dpr * r.s); }
    ctx.stroke();
  }
  if (W.snow > 0.03) {
    const n = Math.floor(snow.length * W.snow);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < n; i++) { const s = snow[i]; s.y += dt * 0.12 * s.s * sp; s.p += dt * 2; if (s.y > 1) { s.y -= 1; s.x = vrand(); } ctx.beginPath(); ctx.arc(((s.x + Math.sin(s.p) * 0.01) % 1) * Wd, s.y * Hd, (1 + s.s) * dpr, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays
function bubble(x, y, icon, s) {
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
    const sit = a.anim && a.anim.startsWith('sit');
    const [sx, sy] = P(a.x, a.y, a.kind === 'dog' ? 24 : (sit ? 44 : 50) * (a.look.scale || 1));
    if (sx < view.x0 || sx > view.x1 || sy < view.y0 || sy > view.y1) continue;
    if (a.bubble) bubble(sx, sy, a.bubble.icon, sc * 0.9);
    if ((G.showLabels && a.kind !== 'dog') || a === G.selected) {
      const nm = a.name.split(' ')[0];
      const yy = sy - (a.bubble ? 20 * sc : 2);
      ctx.save(); ctx.translate(sx, yy); ctx.scale(sc, sc);
      ctx.font = '800 8px Nunito, system-ui, sans-serif';
      const w = ctx.measureText(nm).width + 10;
      const col = a === G.selected ? '#ffd600' : a.kind === 'visitor' ? '#ffffffd0' : a.kind === 'crew' ? '#5c6b73' : (a.rec && a.rec.dept ? '#3b6fd8' : '#1e2a3d');
      rrect(ctx, -w / 2, -12, w, 11, 5, col, OUT, 0.8);
      text(ctx, nm, 0, -6.3, { size: 8, color: a === G.selected || a.kind === 'visitor' ? '#2a2230' : '#fff' });
      ctx.restore();
    }
  }
  // room labels with live status
  for (const r of Object.values(rooms)) {
    if (r.kind !== 'meeting') continue;
    const b = r.bookings.find((x) => G.minute >= x.start && G.minute < x.end);
    const [sx, sy] = P(r.x1 - 0.2, r.y1 - 0.1, 76);
    ctx.save(); ctx.translate(sx, sy); ctx.scale(sc * 0.9, sc * 0.9);
    rrect(ctx, -38, -8, 76, 13, 4, b ? '#c0392b' : '#2e9e5b', OUT, 0.8);
    text(ctx, b ? 'IN USE · ' + (b.end - G.minute | 0) + 'm left' : r.name.split('“')[1]?.replace('”', '') + ' · free', 0, -1.4, { size: 6, color: '#fff' });
    ctx.restore();
  }
}

// ---------------------------------------------------------------- picking
export function pickAt(mx, my) {
  const [wx, wy] = screenToWorld(mx, my);
  let fallback = null;
  for (let i = pickList.length - 1; i >= 0; i--) {
    const d = pickList[i], e = d.ent;
    if (e.cls === 'person') {
      const s = e.look?.scale || 1;
      const [sx, sy] = P(e.x, e.y);
      const hh = e.kind === 'dog' ? 20 : 46 * s;
      if (wx > sx - 11 && wx < sx + 11 && wy > sy - hh && wy < sy + 5) return e;
    } else if (!fallback && e.kind !== 'core') {
      const [tx, ty] = worldToTile(wx, wy), [tx2, ty2] = worldToTile(wx, wy + Math.min(d.h, 60));
      const inside = (x, y) => x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1;
      if (inside(tx, ty) || inside(tx2, ty2) || inside((tx + tx2) / 2, (ty + ty2) / 2)) fallback = e;
    } else if (!fallback && e.kind === 'core') {
      const [tx, ty] = worldToTile(wx, wy + 40);
      if (tx >= d.x0 && tx <= d.x1 && ty >= d.y0 - 0.5 && ty <= d.y1 + 1.5) {
        const el = S.elevators.find((q) => Math.abs(tx - q.x) < 1);
        fallback = el ? { kind: 'elevator', e: el } : { kind: 'info', title: 'Building core', text: 'Elevators, restrooms and the fire stairs. The elevator displays show which floor each car is on.' };
      }
    }
  }
  if (fallback?.kind === 'fixture' && fallback.f.type !== 'pod') {
    const r = roomAt(fallback.f.x0 + 0.5, fallback.f.y0 + 0.5);
    if (r && (fallback.f.type === 'mtable' || fallback.f.type === 'tvwall' || fallback.f.type === 'roundtable')) return { kind: 'room', r };
  }
  if (fallback) return fallback;
  const [tx, ty] = worldToTile(wx, wy);
  const r = roomAt(tx, ty);
  if (r) return { kind: 'room', r };
  const zn = zoneAt(tx, ty);
  if (zn) return { kind: 'zone', z: zn };
  if (tx < 1 || ty < 1 || tx > 39 || ty > 29) return { kind: 'info', title: 'The city', text: 'Downtown, seen from the 24th floor. Towers light up after dark, there is a helipad on the building across the street, and on cloudy days the clouds drift right past the windows.' };
  return null;
}
