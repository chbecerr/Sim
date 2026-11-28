// Drawing for the office scene: floor finishes, walls, furniture, chairs, skyline and facade.
import { G } from '../config.js';
import { shade, clamp, mix, rgb } from '../util.js';
import { P, OUT, poly, ell, rrect, line, box, tileTop, onLeft, onRight, onTop, text, drawPerson } from '../draw.js';
import { floor, inMap } from '../world.js';
import { MAP_W } from '../config.js';
import { S, rooms, DEPTS } from './layout.js';
import { O, FLOOR, COMPANY } from './sim.js';
import { W } from '../clock.js';

const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const floorAt = (x, y) => (inMap(x, y) ? floor[y * MAP_W + x] : 'void');

// ---------------------------------------------------------------- floor tiles
export function drawTile(ctx, x, y) {
  const f = floorAt(x, y);
  if (f === 'void') return;
  const h = hash(x, y);
  const T = (c) => tileTop(ctx, x, y, x + 1, y + 1, 0, c, null);
  const sub = (fn) => onTop(ctx, x, y, 0, fn);
  switch (f) {
    case 'slab': T('#8d939b'); break;
    case 'core': T('#4a4f58'); break;
    case 'carpet': {
      T(h < 0.5 ? '#7f8c9b' : '#7b8897');
      sub(() => { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, 0, 16, 16); ctx.fillRect(16, 16, 16, 16); ctx.strokeStyle = 'rgba(30,40,60,0.12)'; ctx.lineWidth = 0.6; ctx.strokeRect(0.3, 0.3, 31.4, 31.4); });
      break;
    }
    case 'carpetB': T(h < 0.5 ? '#56627a' : '#5a667e'); sub(() => { ctx.strokeStyle = 'rgba(255,255,255,0.06)'; for (let i = 4; i < 32; i += 6) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 32); ctx.stroke(); } }); break;
    case 'lobby': T(h < 0.5 ? '#e4dfd6' : '#dfdad0'); sub(() => { ctx.strokeStyle = 'rgba(120,110,95,0.25)'; ctx.lineWidth = 0.6; ctx.strokeRect(0.3, 0.3, 31.4, 31.4); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.moveTo(4 + h * 8, 2); ctx.lineTo(10 + h * 8, 2); ctx.lineTo(2 + h * 8, 30); ctx.lineTo(0 + h * 6, 30); ctx.fill(); }); break;
    case 'kitchen': T((x + y) & 1 ? '#ece6d8' : '#d8d0bf'); sub(() => { ctx.strokeStyle = 'rgba(90,80,60,0.2)'; ctx.lineWidth = 0.6; ctx.strokeRect(0.3, 0.3, 31.4, 31.4); }); break;
    case 'rug': {
      T('#c98f6b');
      sub(() => {
        ctx.fillStyle = 'rgba(255,240,220,0.18)';
        if ((x + y) % 2 === 0) { ctx.beginPath(); ctx.moveTo(16, 3); ctx.lineTo(29, 16); ctx.lineTo(16, 29); ctx.lineTo(3, 16); ctx.fill(); }
        if (x === 2 || y === 14 || x === 9 || y === 19) { ctx.fillStyle = 'rgba(90,40,20,0.25)'; ctx.fillRect(x === 2 ? 0 : x === 9 ? 28 : 0, y === 14 ? 0 : y === 19 ? 28 : 0, x === 2 || x === 9 ? 4 : 32, y === 14 || y === 19 ? 4 : 32); }
      });
      break;
    }
    case 'wood': T(h < 0.5 ? '#b98a5e' : '#b48559'); sub(() => { ctx.strokeStyle = 'rgba(90,50,20,0.25)'; ctx.lineWidth = 0.6; for (let i = 0; i < 32; i += 8) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(32, i); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(h * 30, 0); ctx.lineTo(h * 30, 8); ctx.stroke(); }); break;
    case 'server': T('#c7ccd3'); sub(() => { ctx.strokeStyle = 'rgba(60,70,80,0.3)'; ctx.lineWidth = 0.7; ctx.strokeRect(0.5, 0.5, 15, 15); ctx.strokeRect(16.5, 0.5, 15, 15); ctx.strokeRect(0.5, 16.5, 15, 15); ctx.strokeRect(16.5, 16.5, 15, 15); ctx.fillStyle = 'rgba(60,70,80,0.25)'; for (let i = 3; i < 32; i += 4) for (let j = 3; j < 16; j += 4) ctx.fillRect(i, j, 1, 1); }); break;
    default: T('#888');
  }
}

// ---------------------------------------------------------------- background: skyline, towers, facade
export const TOWERS = [
  { x0: -34, x1: -22, y0: -40, y1: -28, h: 520, col: '#7c8796' },
  { x0: -14, x1: -2, y0: -46, y1: -34, h: 780, col: '#8a95a8', spire: true },
  { x0: 6, x1: 16, y0: -38, y1: -28, h: 380, col: '#9b8f84' },
  { x0: 22, x1: 34, y0: -50, y1: -38, h: 980, col: '#6f8ea8', spire: true, glass: true },
  { x0: 40, x1: 50, y0: -34, y1: -24, h: 300, col: '#a1938a' },
  { x0: 54, x1: 66, y0: -26, y1: -14, h: 620, col: '#7b8aa0', glass: true },
  { x0: -46, x1: -36, y0: 4, y1: 16, h: 260, col: '#8f8577' },
  { x0: -44, x1: -34, y0: 22, y1: 34, h: 140, col: '#94a0ad' },
];
export const LOW = [
  { x0: 42, x1: 54, y0: 32, y1: 44, top: -240, col: '#8b7f75', heli: true },
  { x0: 14, x1: 26, y0: 40, y1: 50, top: -380, col: '#7e8a95' },
  { x0: -10, x1: 2, y0: 36, y1: 46, top: -300, col: '#9a8c80', garden: true },
  { x0: 50, x1: 60, y0: 4, y1: 14, top: -200, col: '#8795a4' },
];

export function nightTint(col, night) {
  const c = mix(hexRgb(col), [40, 48, 80], night * 0.65);
  return rgb(...c);
}
function hexRgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }

const lit = (seed, i, j, night) => night > 0.25 && hash(seed * 13 + i, j * 7 + seed) < 0.18 + 0.4 * night && hash(i + Math.floor(G.t / 53), j + seed) > 0.25;

export function drawTower(ctx, t, night) {
  const z0 = -1800;
  const col = nightTint(t.col, night);
  const top = t.h;
  const L = [P(t.x0, t.y1, z0), P(t.x1, t.y1, z0), P(t.x1, t.y1, top), P(t.x0, t.y1, top)];
  const R = [P(t.x1, t.y0, z0), P(t.x1, t.y1, z0), P(t.x1, t.y1, top), P(t.x1, t.y0, top)];
  poly(ctx, L, col, null); poly(ctx, R, col, null);
  poly(ctx, R, 'rgba(0,0,0,0.22)', null);
  const tp = [P(t.x0, t.y0, top), P(t.x1, t.y0, top), P(t.x1, t.y1, top), P(t.x0, t.y1, top)];
  poly(ctx, tp, col, null); poly(ctx, tp, 'rgba(0,0,0,0.35)', null);
  // windows
  const rowsAbove = Math.floor((top + 600) / 34);
  onLeft(ctx, t.x0, t.y1, top, () => {
    const Wd = (t.x1 - t.x0) * 32;
    for (let r = 0; r < rowsAbove; r++) for (let i = 0; i * 12 + 8 < Wd; i++) {
      const on = lit(t.x0, i, r, night);
      ctx.fillStyle = on ? '#ffd98a' : t.glass ? `rgba(160,200,230,${0.35 - night * 0.2})` : 'rgba(30,40,60,0.35)';
      ctx.fillRect(4 + i * 12, 8 + r * 34, 7, 20);
    }
  });
  onRight(ctx, t.x1, t.y1, top, () => {
    const Wd = (t.y1 - t.y0) * 32;
    for (let r = 0; r < rowsAbove; r++) for (let i = 0; i * 12 + 8 < Wd; i++) {
      const on = lit(t.x1 + 50, i, r, night);
      ctx.fillStyle = on ? '#f2c878' : 'rgba(20,30,50,0.35)';
      ctx.fillRect(4 + i * 12, 8 + r * 34, 7, 20);
    }
  });
  if (t.spire) {
    const p = P((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, top);
    line(ctx, p[0], p[1], p[0], p[1] - 120, '#9aa', 3);
    if (Math.floor(G.rt * 1.2) % 2) ell(ctx, p[0], p[1] - 122, 3, 3, '#ff3030', null);
  }
}

export function drawLow(ctx, b, night) {
  const z0 = -1800, top = b.top;
  const col = nightTint(b.col, night);
  poly(ctx, [P(b.x0, b.y1, z0), P(b.x1, b.y1, z0), P(b.x1, b.y1, top), P(b.x0, b.y1, top)], col, null);
  poly(ctx, [P(b.x1, b.y0, z0), P(b.x1, b.y1, z0), P(b.x1, b.y1, top), P(b.x1, b.y0, top)], col, null);
  poly(ctx, [P(b.x1, b.y0, z0), P(b.x1, b.y1, z0), P(b.x1, b.y1, top), P(b.x1, b.y0, top)], 'rgba(0,0,0,0.2)', null);
  poly(ctx, [P(b.x0, b.y0, top), P(b.x1, b.y0, top), P(b.x1, b.y1, top), P(b.x0, b.y1, top)], nightTint('#6b6f78', night), OUT, 0.8);
  if (b.heli) {
    const c = P((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, top);
    ell(ctx, c[0], c[1], 70, 35, 'rgba(240,240,240,0.15)', '#f2c94c', 2);
    text(ctx, 'H', c[0], c[1], { size: 30, color: '#f2c94c', weight: 900 });
  }
  if (b.garden) for (let i = 0; i < 6; i++) { const c = P(b.x0 + 2 + (i % 3) * 3.5, b.y0 + 3 + Math.floor(i / 3) * 4, top); ell(ctx, c[0], c[1] - 8, 14, 11, nightTint('#4caf50', night), OUT, 0.6); }
  box(ctx, b.x0 + 2, b.y0 + 2, b.x0 + 4, b.y0 + 4, top, 20, nightTint('#9aa0a6', night), { lw: 0.6 });
}

// our own tower below the floor slab
export function drawFacade(ctx, night) {
  const depth = 1800;
  const glass = nightTint('#5f7d99', night);
  const band = nightTint('#c3c8ce', night);
  const faceL = [P(1, 29, -depth), P(39, 29, -depth), P(39, 29, -22), P(1, 29, -22)];
  const faceR = [P(39, 1, -depth), P(39, 29, -depth), P(39, 29, -22), P(39, 1, -22)];
  poly(ctx, faceL, glass, null);
  poly(ctx, faceR, glass, null);
  poly(ctx, faceR, 'rgba(0,0,0,0.2)', null);
  const floors = Math.floor(depth / 64);
  onLeft(ctx, 1, 29, -22, () => {
    const Wd = 38 * 32;
    ctx.fillStyle = band;
    for (let f = 0; f < floors; f++) ctx.fillRect(0, f * 64 + 46, Wd, 18);
    ctx.fillStyle = 'rgba(30,40,55,0.5)';
    for (let x = 0; x <= Wd; x += 32) ctx.fillRect(x, 0, 2, depth);
    for (let f = 0; f < floors; f++) for (let i = 0; i < 38; i++) if (lit(f, i, 3, night)) { ctx.fillStyle = '#ffdc96'; ctx.fillRect(i * 32 + 3, f * 64 + 4, 27, 40); }
  });
  onRight(ctx, 39, 29, -22, () => {
    const Wd = 28 * 32;
    ctx.fillStyle = band;
    for (let f = 0; f < floors; f++) ctx.fillRect(0, f * 64 + 46, Wd, 18);
    ctx.fillStyle = 'rgba(20,30,45,0.5)';
    for (let x = 0; x <= Wd; x += 32) ctx.fillRect(x, 0, 2, depth);
    for (let f = 0; f < floors; f++) for (let i = 0; i < 28; i++) if (lit(f + 90, i, 5, night)) { ctx.fillStyle = '#f2c878'; ctx.fillRect(i * 32 + 3, f * 64 + 4, 27, 40); }
  });
  // slab edge
  box(ctx, 1, 1, 39, 29, -22, 22, nightTint('#a8adb3', night), { top: 'rgba(0,0,0,0)', noTop: true });
}

// ---------------------------------------------------------------- walls
function glassPanel(ctx, w, h0, h1, frost = true) {
  const { x0, y0, x1, y1 } = w;
  box(ctx, x0, y0, x1, y1, h0, h1 - h0, 'rgba(190,220,240,0.16)', { right: 'rgba(170,205,230,0.22)', top: 'rgba(80,90,100,0.9)', stroke: 'rgba(60,80,100,0.55)' });
  if (frost) box(ctx, x0, y0, x1, y1, 30, 12, 'rgba(255,255,255,0.32)', { right: 'rgba(255,255,255,0.3)', noTop: true, stroke: null });
}
export function drawWall(ctx, w, env) {
  const cut = G.cutaway;
  switch (w.kind) {
    case 'curtainN': case 'curtainW': {
      const h = w.h;
      // glass with mullions every tile
      box(ctx, w.x0, w.y0, w.x1, w.y1, 0, 4, '#5b616b');
      box(ctx, w.x0, w.y0, w.x1, w.y1, 4, h - 12, 'rgba(170,205,235,0.12)', { right: 'rgba(160,195,230,0.16)', noTop: true, stroke: null });
      box(ctx, w.x0, w.y0, w.x1, w.y1, h - 8, 8, '#4a505a');
      if (w.axis === 'x') for (let x = Math.ceil(w.x0); x <= w.x1; x++) { const a = P(x, w.y1, 4), b = P(x, w.y1, h - 8); line(ctx, a[0], a[1], b[0], b[1], '#4a505a', 2); }
      else for (let y = Math.ceil(w.y0); y <= w.y1; y++) { const a = P(w.x1, y, 4), b = P(w.x1, y, h - 8); line(ctx, a[0], a[1], b[0], b[1], '#4a505a', 2); }
      // rain streaks on glass
      if (W.rain > 0.2) {
        ctx.strokeStyle = 'rgba(220,235,255,0.35)'; ctx.lineWidth = 0.7;
        for (let i = 0; i < 40; i++) { const u = hash(i, 5) * (w.axis === 'x' ? w.x1 - w.x0 : w.y1 - w.y0); const ph = (G.rt * 0.4 + hash(i, 9)) % 1; const zz = h - 10 - ph * (h - 20); const pt = w.axis === 'x' ? P(w.x0 + u, w.y1, zz) : P(w.x1, w.y0 + u, zz); ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pt[0], pt[1] + 4); ctx.stroke(); }
      }
      break;
    }
    case 'curtainS': case 'curtainE': {
      box(ctx, w.x0, w.y0, w.x1, w.y1, 0, 14, '#5b616b', { top: '#7a808a' });
      if (cut) break;
      box(ctx, w.x0, w.y0, w.x1, w.y1, 14, 46, 'rgba(170,205,235,0.10)', { right: 'rgba(160,195,230,0.12)', top: 'rgba(80,90,100,0.7)', stroke: 'rgba(60,80,100,0.35)' });
      break;
    }
    case 'core': {
      const h = cut ? 30 : w.h;
      box(ctx, w.x0, w.y0, w.x1, w.y1, 0, h, '#e8e4dc', { right: '#d2cdc2', top: '#3b3f47' });
      onLeft(ctx, w.x0, w.y1, h, () => {
        const Wd = (w.x1 - w.x0) * 32;
        ctx.fillStyle = '#d6d1c7'; ctx.fillRect(0, h - 6, Wd, 6);
        const ux = (x) => (x - w.x0) * 32;
        // restrooms
        for (const [x, sym] of [[S.restroom.M.x, '♂'], [S.restroom.F.x, '♀']]) {
          rrect(ctx, ux(x) - 11, h - 52, 22, 52, 1, '#8d6e63', OUT, 0.8);
          ell(ctx, ux(x) + 7, h - 26, 1.4, 1.4, '#ddd', null);
          if (!cut) { rrect(ctx, ux(x) - 7, h - 66, 14, 11, 2, '#455a64'); text(ctx, sym, ux(x), h - 60.5, { size: 8, color: '#fff' }); }
        }
        // elevators
        for (const e of S.elevators) {
          const cx = ux(e.x);
          rrect(ctx, cx - 15, h - 56, 30, 56, 1, '#9aa3ad', OUT, 0.8);
          const o = e.open * 12;
          ctx.fillStyle = e.open > 0.05 ? '#fff4d6' : '#bfc7cf';
          ctx.fillRect(cx - 13, h - 54, 26, 54);
          rrect(ctx, cx - 13 - o, h - 54, 13, 54, 0, '#c8d0d8', OUT, 0.6);
          rrect(ctx, cx + o, h - 54, 13, 54, 0, '#c8d0d8', OUT, 0.6);
          if (!cut) {
            rrect(ctx, cx - 10, h - 68, 20, 10, 2, '#1d232b');
            text(ctx, `${e.floor}${e.target != null && e.floor !== e.target ? (e.target > e.floor ? '▲' : '▼') : ''}`, cx, h - 62.8, { size: 6.5, color: e.floor === FLOOR ? '#7dffa1' : '#ffb347' });
          }
          ell(ctx, cx + 20, h - 26, 2, 2, e.calls.length ? '#ffd54f' : '#eee', OUT, 0.5);
        }
        // stairs exit
        const sx = ux(S.stairs.x);
        rrect(ctx, sx - 12, h - 54, 24, 54, 1, '#78909c', OUT, 0.8);
        if (!cut) { rrect(ctx, sx - 10, h - 66, 20, 9, 1.5, '#1b5e20'); text(ctx, 'EXIT', sx, h - 61.4, { size: 5.5, color: '#9effa8' }); }
        // logo
        if (!cut) {
          rrect(ctx, ux(14.3), 4, ux(20.8) - ux(14.3), 13, 3, '#1e2a3d');
          text(ctx, `☁ ${COMPANY.toUpperCase()}`, (ux(14.3) + ux(20.8)) / 2, 10.8, { size: 8.5, color: '#ffffff', weight: 900 });
          text(ctx, `FLOOR ${FLOOR}`, ux(9), 10, { size: 5.5, color: '#6b7380' });
        }
      });
      break;
    }
    case 'glass': glassPanel(ctx, w, 0, cut ? 18 : w.h, !cut); break;
    case 'solid': box(ctx, w.x0, w.y0, w.x1, w.y1, 0, cut ? 18 : w.h, '#eceae4', { right: '#d9d5cc', top: '#9aa0a6' }); break;
    case 'door': {
      const open = env.doorOpen(w);
      box(ctx, w.x0 - (w.axis === 'y' ? 0.02 : 0), w.y0, w.x1, w.y1, (cut ? 18 : w.h) - 4, 4, '#4a505a', { lw: 0.6 });
      if (!open && !cut) box(ctx, w.x0, w.y0, w.x1, w.y1, 0, w.h - 6, w.glass ? 'rgba(190,220,240,0.22)' : '#c9b79c', { right: w.glass ? 'rgba(170,205,230,0.28)' : '#b8a68b', noTop: true, stroke: 'rgba(60,80,100,0.6)' });
      break;
    }
  }
}

// ---------------------------------------------------------------- chairs
export function drawChair(ctx, s) {
  const [sx, sy] = P(s.x, s.y);
  if (s.kind === 'stool') {
    ell(ctx, sx, sy, 5, 2.4, 'rgba(0,0,0,0.2)', null);
    line(ctx, sx, sy, sx, sy - 16, '#555', 1.6);
    ell(ctx, sx, sy - 17, 6, 3, s.color);
    return;
  }
  if (s.kind === 'sofa' || s.kind === 'beanbag') return;
  const bx = -s.fx * 0.2, by = -s.fy * 0.2;
  const back = P(s.x + bx, s.y + by, 0);
  const behind = (s.fx + s.fy) > 0; // backrest sits further from camera
  ell(ctx, sx, sy - 0.5, 8, 3, 'rgba(20,20,30,0.25)', null);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; line(ctx, sx, sy - 1, sx + Math.cos(a) * 7, sy - 1 + Math.sin(a) * 3, '#2b2b33', 1.4); }
  const backrest = () => { rrect(ctx, back[0] - 6.5, back[1] - 26, 13, 14, 3, s.color); line(ctx, back[0], back[1] - 12, sx, sy - 9, '#333', 1.4); };
  if (behind) backrest();
  line(ctx, sx, sy - 1, sx, sy - 8, '#555', 1.8);
  ell(ctx, sx, sy - 9, 7, 3.4, s.color);
  if (!behind) backrest();
}

// ---------------------------------------------------------------- furniture
function screenContent(ctx, kind, w, h, t, on) {
  if (!on) { ctx.fillStyle = '#1a1e26'; ctx.fillRect(0, 0, w, h); return; }
  switch (kind) {
    case 'code': ctx.fillStyle = '#1e2433'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { ctx.fillStyle = ['#7ee787', '#79c0ff', '#ff7b72', '#d2a8ff', '#ffa657'][(i + t) % 5]; ctx.fillRect(2 + (i % 2) * 3, 2 + i * 2.2, (w - 6) * (0.3 + hash(i, t) * 0.6), 1.2); } break;
    case 'design': ctx.fillStyle = '#f5f5f7'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#ec4899'; ctx.fillRect(2, 2, w * 0.35, h * 0.4); ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.5, h * 0.28, 0, 7); ctx.fill(); break;
    case 'charts': ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { ctx.fillStyle = '#14b8a6'; const bh = (0.3 + hash(i, t) * 0.6) * (h - 3); ctx.fillRect(2 + i * (w - 4) / 5, h - 1 - bh, (w - 4) / 5 - 1, bh); } break;
    case 'crm': case 'sheets': ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = kind === 'sheets' ? '#34a853' : '#e5e7eb'; ctx.lineWidth = 0.5; for (let i = 0; i < h; i += 2.5) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke(); } if (kind === 'crm') { ctx.fillStyle = '#ef4444'; ctx.fillRect(0, 0, w, 2); } break;
    default: ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#c7cbd1'; for (let i = 0; i < 4; i++) ctx.fillRect(2, 2 + i * 2.5, w * (0.4 + hash(i, t) * 0.5), 1);
  }
}

function monitor(ctx, cx, cy, facingSouth, content, on, t) {
  // stand
  const b = P(cx, cy, 22);
  line(ctx, b[0], b[1], b[0], b[1] - 7, '#666', 1.6);
  ell(ctx, b[0], b[1], 3.5, 1.5, '#555', null);
  const x0 = cx - 0.3, x1 = cx + 0.3, y0 = cy - 0.03, y1 = cy + 0.03;
  box(ctx, x0, y0, x1, y1, 28, 13, '#2b2f36', { lw: 0.7 });
  if (facingSouth) onLeft(ctx, x0 + 0.03, y1, 40, () => screenContent(ctx, content, (x1 - x0 - 0.06) * 32, 11, t, on));
}

export function deskOn(seat) { return seat.occupant && !seat.occupant.dead && seat.occupant.working; }

export function drawFixture(ctx, f, env) {
  const { x0, y0, x1, y1 } = f;
  const t = G.rt;
  switch (f.type) {
    case 'pod': {
      const dept = DEPTS[f.dept];
      // desks
      for (const d of f.desks) {
        const dy0 = d.y + (d.side === 'n' ? 0.05 : 0), dy1 = d.y + (d.side === 'n' ? 1 : 0.95);
        box(ctx, d.x + 0.04, dy0, d.x + 0.96, dy1, 20, 2.5, '#f2efe9', { right: '#d9d4ca', top: '#f7f5f0', lw: 0.7 });
        for (const [lx, ly] of [[d.x + 0.08, dy1 - 0.06], [d.x + 0.92, dy1 - 0.06]]) { const a = P(lx, ly, 0), b = P(lx, ly, 20); line(ctx, a[0], a[1], b[0], b[1], '#8a8f98', 1.6); }
      }
      // divider
      box(ctx, x0 + 0.05, y0 + 0.97, x1 - 0.05, y0 + 1.03, 22.5, 16, 'rgba(230,236,242,0.85)', { right: 'rgba(210,218,226,0.9)', top: dept.color, lw: 0.7 });
      onLeft(ctx, x0 + 0.05, y0 + 1.03, 38.5, () => { ctx.fillStyle = dept.color; ctx.fillRect(0, 0, (x1 - x0 - 0.1) * 32, 2); });
      // desk props
      for (const d of f.desks) {
        const on = deskOn(d.seat);
        const cx = d.x + 0.5;
        const nearSeat = d.side === 'n' ? d.y + 0.25 : d.y + 0.75;
        const farY = d.side === 'n' ? d.y + 0.82 : d.y + 0.2;
        // keyboard & mouse
        tileTop(ctx, cx - 0.22, nearSeat - 0.06, cx + 0.18, nearSeat + 0.06, 22.6, '#3a3f48', null);
        const ms = P(cx + 0.3, nearSeat, 22.6); ell(ctx, ms[0], ms[1], 1.6, 1, '#555', null);
        monitor(ctx, cx, farY, d.side === 's', dept.screen, on, Math.floor(t * 0.7 + d.id));
        if (d.items.mug) { const m = P(d.x + 0.82, nearSeat, 22.5); rrect(ctx, m[0] - 1.8, m[1] - 4.5, 3.6, 4.5, 1, d.items.mug, OUT, 0.5); }
        if (d.items.plant) { const m = P(d.x + 0.14, farY, 22.5); rrect(ctx, m[0] - 2, m[1] - 4, 4, 4, 1, '#e0e0e0', OUT, 0.4); ell(ctx, m[0], m[1] - 6, 3.4, 2.8, '#43a047', OUT, 0.4); }
        if (d.items.papers) tileTop(ctx, d.x + 0.62, nearSeat - 0.1, d.x + 0.86, nearSeat + 0.08, 23, '#ffffff', OUT, 0.4);
        if (d.items.photo) { const m = P(d.x + 0.8, farY, 22.5); rrect(ctx, m[0] - 1.8, m[1] - 4, 3.6, 3.2, 0.4, '#8d6e63', null); }
        if (d.items.duck) { const m = P(d.x + 0.12, nearSeat, 22.6); ell(ctx, m[0], m[1] - 2, 2, 1.6, '#ffd600', OUT, 0.4); ell(ctx, m[0] + 1.2, m[1] - 3.8, 1.1, 1.1, '#ffd600', OUT, 0.4); }
        if (d.items.lamp) { const m = P(d.x + 0.15, farY + 0.05, 22.5); line(ctx, m[0], m[1], m[0] + 2, m[1] - 9, '#333', 1); ell(ctx, m[0] + 3, m[1] - 9.5, 2.6, 1.4, '#333', null); }
        if (d.owner && !d.seat.occupant && d.owner.agent && d.owner.agent.away === undefined && false) {}
      }
      // dept sign
      const sp = P(x0 + 1.5, y0 + 1, 44);
      rrect(ctx, sp[0] - 22, sp[1] - 6, 44, 9, 3, dept.color);
      text(ctx, dept.short.toUpperCase(), sp[0], sp[1] - 1.5, { size: 5, color: '#fff' });
      break;
    }
    case 'execdesk': {
      box(ctx, x0 + 0.05, y0 + 0.1, x1 - 0.05, y1 - 0.1, 0, 22, '#6d4c41', { top: '#8d6e63' });
      monitor(ctx, (x0 + x1) / 2 + 0.2, y1 - 0.2, false, 'docs', true, 0);
      const l = P(x0 + 0.25, y1 - 0.3, 22); line(ctx, l[0], l[1], l[0] + 2, l[1] - 12, '#333', 1.2); ell(ctx, l[0] + 3, l[1] - 13, 4, 2, '#fff3c4', OUT, 0.5);
      const pp = P(x0 + 0.6, y0 + 0.4, 22.5); rrect(ctx, pp[0] - 3, pp[1] - 1.5, 6, 3, 0.4, '#fff', OUT, 0.4);
      break;
    }
    case 'bookshelf': {
      box(ctx, x0 + 0.15, y0 + 0.1, x1 - 0.1, y1 - 0.1, 0, f.h, '#795548');
      onLeft(ctx, x0 + 0.15, y1 - 0.1, f.h, () => { const Wd = (x1 - x0 - 0.25) * 32; for (let r = 0; r < 4; r++) { ctx.fillStyle = '#5d4037'; ctx.fillRect(0, r * 15 + 13, Wd, 2); for (let i = 0; i < Wd / 3.2; i++) { ctx.fillStyle = ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a', '#eceff1'][(i * 7 + r) % 6]; ctx.fillRect(1 + i * 3.2, r * 15 + 3 + (i % 3), 2.6, 10 - (i % 3)); } } });
      break;
    }
    case 'plant': {
      const [sx, sy] = P(x0 + 0.5, y0 + 0.5);
      const dry = f.water < 0.25;
      ell(ctx, sx, sy, 10, 4.5, 'rgba(0,0,0,0.2)', null);
      rrect(ctx, sx - 7, sy - 14, 14, 14, [2, 2, 5, 5], f.variant === 1 ? '#eceff1' : '#37474f');
      const g = dry ? ['#9e9d24', '#afb42b'] : ['#2e7d32', '#43a047'];
      const droop = dry ? 6 : 0;
      if (f.variant === 0) { line(ctx, sx, sy - 14, sx, sy - f.h + 10, '#6d4c41', 2); for (let i = 0; i < 9; i++) { const a = i * 2.3; ell(ctx, sx + Math.cos(a) * (6 + i % 3 * 3), sy - f.h + 14 + i * 3.5 + droop, 6, 4.5, g[i % 2], OUT, 0.5); } }
      else if (f.variant === 1) { for (let i = 0; i < 7; i++) { const dx = (i - 3) * 2.6; poly(ctx, [[sx + dx - 2, sy - 13], [sx + dx * 1.6, sy - f.h + 12 + Math.abs(i - 3) * 6 + droop], [sx + dx + 2, sy - 13]], g[i % 2], OUT, 0.5); } }
      else { for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.5; ell(ctx, sx + Math.cos(a) * 12, sy - 26 + Math.sin(a) * 10 + droop, 9, 6, g[i % 2], OUT, 0.5); } }
      break;
    }
    case 'reception': {
      box(ctx, x0, y0 + 0.1, x1, y1 - 0.05, 0, 30, '#ffffff', { right: '#e2e2e2', top: '#3b6fd8' });
      onLeft(ctx, x0, y1 - 0.05, 30, () => { const Wd = (x1 - x0) * 32; ctx.fillStyle = '#1e2a3d'; ctx.fillRect(0, 4, Wd, 4); text(ctx, 'RECEPTION', Wd / 2, 18, { size: 7, color: '#1e2a3d' }); });
      monitor(ctx, x0 + 1.5, y0 + 0.35, false, 'docs', true, 0);
      const bell = P(x0 + 0.5, y0 + 0.3, 30); ell(ctx, bell[0], bell[1] - 2, 2.5, 2, '#d4af37', OUT, 0.5);
      for (let i = 0; i < Math.min(O.parcels, 6); i++) box(ctx, x1 - 0.5 + (i % 2) * 0.2, y0 + 0.2, x1 - 0.15 + (i % 2) * 0.2, y0 + 0.5, 30 + Math.floor(i / 2) * 6, 6, '#c8a06a', { lw: 0.5 });
      for (let i = 0; i < Math.min(O.lunchBags.length, 4); i++) { const p = P(x0 + 2.2 + i * 0.15, y0 + 0.3, 30); rrect(ctx, p[0] - 3, p[1] - 7, 6, 7, 1, '#d7b98e', OUT, 0.5); }
      const pl = P(x0 + 0.2, y0 + 0.3, 30); ell(ctx, pl[0], pl[1] - 5, 4, 4, '#66bb6a', OUT, 0.5);
      break;
    }
    case 'sofa': {
      const c = f.color;
      box(ctx, x0 + 0.05, y0 + 0.1, x1 - 0.05, y1 - 0.1, 0, 12, c);
      if (f.dir === 'n') box(ctx, x0 + 0.05, y1 - 0.32, x1 - 0.05, y1 - 0.1, 12, 12, shade(c, -0.1));
      else box(ctx, x1 - 0.32, y0 + 0.05, x1 - 0.1, y1 - 0.05, 12, 12, shade(c, -0.1));
      for (let i = 0; i < (f.dir === 'n' ? x1 - x0 : y1 - y0); i++) { const p = f.dir === 'n' ? P(x0 + i + 0.5, y0 + 0.45, 12.5) : P(x0 + 0.45, y0 + i + 0.5, 12.5); ell(ctx, p[0], p[1], 9, 4, shade(c, 0.12), OUT, 0.5); }
      break;
    }
    case 'ctable': box(ctx, x0 + 0.15, y0 + 0.15, x1 - 0.15, y1 - 0.15, 8, 4, '#a1887f'); { const p = P(x0 + 0.5, y0 + 0.5, 12); rrect(ctx, p[0] - 4, p[1] - 2, 7, 3, 0.4, '#e57373', OUT, 0.4); } break;
    case 'tv': {
      box(ctx, x0 + 0.05, y0 + 0.2, x0 + 0.45, y1 - 0.2, 0, 14, '#4e342e');
      box(ctx, x0 + 0.05, y0 + 0.4, x0 + 0.13, y1 - 0.4, 20, 30, '#111');
      const on = env.tvOn;
      onRight(ctx, x0 + 0.13, y1 - 0.4, 50, () => {
        const Wd = (y1 - y0 - 0.8) * 32;
        if (!on) { ctx.fillStyle = '#1a1e26'; ctx.fillRect(1, 1, Wd - 2, 28); return; }
        ctx.fillStyle = env.allHands ? '#1e2a3d' : '#2e7d32'; ctx.fillRect(1, 1, Wd - 2, 28);
        if (env.allHands) { text(ctx, 'ALL-HANDS', Wd / 2, 9, { size: 6, color: '#fff' }); text(ctx, '📈 Q4 is looking great', Wd / 2, 19, { size: 5, color: '#9ecbff' }); }
        else { ctx.fillStyle = '#fff'; ctx.fillRect(Wd / 2 - 0.5, 1, 1, 28); ell(ctx, Wd * (0.3 + 0.4 * ((Math.sin(t) + 1) / 2)), 15, 1.6, 1.6, '#fff', null); }
      });
      break;
    }
    case 'tvwall': {
      const meeting = env.roomActive(f);
      if (f.face === 'e') {
        box(ctx, x0 + 0.02, y0 + 0.1, x0 + 0.1, y1 - 0.1, 22, 32, '#111');
        onRight(ctx, x0 + 0.1, y1 - 0.1, 54, () => { const Wd = (y1 - y0 - 0.2) * 32; slide(ctx, Wd, 30, meeting, f); });
      } else {
        const yy = y0 + 0.62;
        box(ctx, x0 + 0.1, yy, x1 - 0.1, yy + 0.08, 22, 32, '#111');
        onLeft(ctx, x0 + 0.1, yy + 0.08, 54, () => { const Wd = (x1 - x0 - 0.2) * 32; slide(ctx, Wd, 30, meeting, f); });
      }
      break;
    }
    case 'pingpong': {
      box(ctx, x0 + 0.05, y0 + 0.15, x1 - 0.05, y1 - 0.15, 18, 3, '#1b7f4b', { top: '#1f8f55' });
      onTop(ctx, x0 + 0.05, y0 + 0.15, 21, () => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.strokeRect(1, 1, (x1 - x0 - 0.1) * 32 - 2, (y1 - y0 - 0.3) * 32 - 2); ctx.beginPath(); ctx.moveTo(1, 11); ctx.lineTo(62, 11); ctx.stroke(); });
      box(ctx, (x0 + x1) / 2 - 0.02, y0 + 0.1, (x0 + x1) / 2 + 0.02, y1 - 0.1, 21, 4, '#eeeeee', { lw: 0.5 });
      for (const [lx, ly] of [[x0 + 0.15, y1 - 0.2], [x1 - 0.15, y1 - 0.2]]) { const a = P(lx, ly, 0), b = P(lx, ly, 18); line(ctx, a[0], a[1], b[0], b[1], '#333', 1.6); }
      if (env.pingpong) { const ph = (Math.sin(t * 5) + 1) / 2; const bp = P(x0 + 0.2 + ph * (x1 - x0 - 0.4), y0 + 0.5, 26 + Math.abs(Math.sin(t * 10)) * 8); ell(ctx, bp[0], bp[1], 1.4, 1.4, '#fff', OUT, 0.4); }
      break;
    }
    case 'arcade': {
      box(ctx, x0 + 0.15, y0 + 0.15, x1 - 0.15, y1 - 0.15, 0, 58, '#6a1b9a');
      onRight(ctx, x1 - 0.15, y1 - 0.15, 52, () => { ctx.fillStyle = '#000'; ctx.fillRect(3, 6, 15, 12); ctx.fillStyle = ['#00e5ff', '#ff4081', '#ffea00'][Math.floor(t * 2) % 3]; ctx.fillRect(5 + Math.floor(t * 3) % 10, 10, 3, 3); text(ctx, 'ARCADE', 10.5, 2.5, { size: 3.6, color: '#ffea00' }); });
      break;
    }
    case 'beanbag': { const [sx, sy] = P(x0 + 0.5, y0 + 0.5); ell(ctx, sx, sy - 5, 12, 8, f.color); ell(ctx, sx - 3, sy - 9, 5, 3, shade(f.color, 0.2), null); break; }
    case 'fridge': {
      box(ctx, x0 + 0.08, y0 + 0.08, x1 - 0.12, y1 - 0.08, 0, 76, '#e9edf0', { right: '#cfd6dc' });
      onRight(ctx, x1 - 0.12, y1 - 0.08, 76, () => { ctx.strokeStyle = '#9aa5b1'; ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(26, 26); ctx.stroke(); ctx.fillStyle = '#9aa5b1'; ctx.fillRect(4, 30, 2, 14); ctx.fillRect(4, 8, 2, 10); ctx.fillStyle = '#ffd54f'; ctx.fillRect(12, 34, 5, 5); ctx.fillStyle = '#ef9a9a'; ctx.fillRect(16, 44, 6, 4); });
      break;
    }
    case 'counter': case 'coffee': case 'microwave': {
      box(ctx, x0 + 0.05, y0, x1 - 0.1, y1, 0, 28, '#5d6d7e', { top: '#dcd7cd', right: '#4f5d6b' });
      const c = P(x0 + 0.45, y0 + 0.5, 28);
      if (f.type === 'coffee') {
        box(ctx, x0 + 0.15, y0 + 0.2, x0 + 0.65, y1 - 0.2, 28, 22, '#222', { right: '#333' });
        onRight(ctx, x0 + 0.65, y1 - 0.2, 50, () => { ctx.fillStyle = '#ccc'; ctx.fillRect(4, 10, 8, 3); ell(ctx, 14, 4, 1.4, 1.4, O.coffee.busy ? '#ff5252' : O.coffee.beans < 0.05 ? '#ffb300' : '#69f0ae', null); });
        if (O.coffee.busy) for (let i = 0; i < 3; i++) { const s = P(x0 + 0.5, y0 + 0.5, 54 + ((t * 10 + i * 4) % 12)); ell(ctx, s[0], s[1], 2, 2, 'rgba(255,255,255,0.5)', null); }
        for (let i = 0; i < 3; i++) { const p = P(x0 + 0.3, y0 + 0.9 - i * 0.04, 28 + i * 3); rrect(ctx, p[0] - 2, p[1] - 3, 4, 3, 0.6, '#fff', OUT, 0.4); }
      } else if (f.type === 'microwave') {
        for (let k = 0; k < 2; k++) {
          const yy = y0 + 0.05 + k * 0.48;
          box(ctx, x0 + 0.15, yy, x0 + 0.62, yy + 0.42, 28, 12, '#eceff1', { lw: 0.6 });
          onRight(ctx, x0 + 0.62, yy + 0.42, 39, () => { ctx.fillStyle = O.micro.busy[k] ? '#ffd27a' : '#37474f'; ctx.fillRect(2, 2, 8, 7); });
        }
      } else if (f.item === 'sink') { tileTop(ctx, x0 + 0.2, y0 + 0.2, x0 + 0.7, y1 - 0.2, 28.2, '#9aa5b1', OUT, 0.5); line(ctx, c[0] - 6, c[1] - 1, c[0] - 6, c[1] - 9, '#bbb', 1.4); }
      else if (f.item === 'fruit') { ell(ctx, c[0], c[1] - 2, 7, 3, '#8d6e63'); for (let i = 0; i < 5; i++) ell(ctx, c[0] - 4 + i * 2, c[1] - 4 - (i % 2) * 2, 2, 2, ['#e53935', '#fdd835', '#ff9800', '#7cb342', '#e53935'][i], null); }
      else if (f.item === 'snacks') { for (let i = 0; i < 3; i++) box(ctx, x0 + 0.15, y0 + 0.1 + i * 0.28, x0 + 0.6, y0 + 0.34 + i * 0.28, 28, 8, ['#f9a825', '#e53935', '#43a047'][i], { lw: 0.5 }); }
      else if (f.item === 'dish') { for (let i = 0; i < 4; i++) { const p = P(x0 + 0.4, y0 + 0.3 + i * 0.12, 28); ell(ctx, p[0], p[1] - 4, 1.2, 4, '#fff', OUT, 0.4); } }
      break;
    }
    case 'watercooler': {
      box(ctx, x0 + 0.25, y0 + 0.25, x1 - 0.25, y1 - 0.25, 0, 28, '#eceff1');
      const p = P(x0 + 0.5, y0 + 0.5, 28);
      rrect(ctx, p[0] - 5, p[1] - 17, 10, 17, 4, 'rgba(100,180,255,0.6)', OUT, 0.8);
      if (Math.sin(t * 1.3) > 0.9) ell(ctx, p[0], p[1] - 6 - (t * 20 % 10), 1, 1, '#fff', null);
      break;
    }
    case 'bar': box(ctx, x0 + 0.05, y0 + 0.2, x1 - 0.05, y1 - 0.25, 0, 30, '#8d6e63', { top: '#efebe9' }); break;
    case 'table': {
      box(ctx, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, 18, 3, f.color);
      for (const [lx, ly] of [[x0 + 0.2, y1 - 0.2], [x1 - 0.2, y1 - 0.2]]) { const a = P(lx, ly, 0), b = P(lx, ly, 18); line(ctx, a[0], a[1], b[0], b[1], '#777', 1.6); }
      const bd = O.events.birthday;
      if (bd && bd.served && G.minute < bd.t + 60) { const c = P(x0 + 1, y0 + 1, 21); rrect(ctx, c[0] - 8, c[1] - 9, 16, 9, 2, '#f8bbd0', OUT, 0.6); rrect(ctx, c[0] - 8, c[1] - 9, 16, 3, 2, '#fff', null); for (let i = 0; i < 4; i++) { line(ctx, c[0] - 5 + i * 3.3, c[1] - 9, c[0] - 5 + i * 3.3, c[1] - 13, '#64b5f6', 1); ell(ctx, c[0] - 5 + i * 3.3, c[1] - 14.5, 1, 1.4, '#ffca28', null); } }
      const pz = O.events.pizza;
      if (pz && pz.served && G.minute < pz.t + 60) for (let i = 0; i < 3; i++) { const c = P(x0 + 0.4 + i * 0.6, y0 + 0.6, 21 + i * 2); box(ctx, x0 + 0.2 + i * 0.55, y0 + 0.3, x0 + 0.65 + i * 0.55, y0 + 0.75, 21 + i * 0.5, 3, '#f5deb3', { lw: 0.5 }); void c; }
      break;
    }
    case 'bins': for (let i = 0; i < 3; i++) box(ctx, x0 + 0.1 + i * 0.27, y0 + 0.3, x0 + 0.33 + i * 0.27, y1 - 0.2, 0, 22, ['#1565c0', '#2e7d32', '#455a64'][i], { lw: 0.6 }); break;
    case 'bin': { const [sx, sy] = P(x0 + 0.5, y0 + 0.75); rrect(ctx, sx - 3.5, sy - 10, 7, 10, 1.5, '#78909c'); if (f.fill > 0.6) ell(ctx, sx, sy - 10, 3, 1.5, '#eee', null); break; }
    case 'rack': {
      for (let i = 0; i < x1 - x0; i++) {
        box(ctx, x0 + i + 0.05, y0 + 0.1, x0 + i + 0.95, y1 - 0.1, 0, 78, '#1d2128', { right: '#15181d', top: '#2b3038' });
        onLeft(ctx, x0 + i + 0.05, y1 - 0.1, 76, () => {
          for (let r = 0; r < 12; r++) { ctx.fillStyle = '#2b3038'; ctx.fillRect(2, 3 + r * 6, 25, 4); for (let k = 0; k < 3; k++) { const on = hash(i * 50 + r, k + Math.floor(t * (2 + k))) > 0.45; ctx.fillStyle = O.incident && k === 0 ? (Math.floor(t * 4) % 2 ? '#ff1744' : '#550000') : on ? (k === 2 ? '#40c4ff' : '#69f0ae') : '#1a3a2a'; ctx.fillRect(20 + k * 2.3, 4 + r * 6, 1.4, 1.4); } }
        });
      }
      break;
    }
    case 'crac': box(ctx, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, 0, 70, '#eceff1'); onLeft(ctx, x0 + 0.1, y1 - 0.1, 70, () => { for (let i = 8; i < 60; i += 5) { ctx.fillStyle = '#b0bec5'; ctx.fillRect(3, i, 20, 2); } }); break;
    case 'mtable': {
      box(ctx, x0 + 0.05, y0 + 0.08, x1 - 0.05, y1 - 0.08, 18, 3, f.color, { top: shade(f.color, 0.12) });
      for (const [lx, ly] of [[x0 + 0.3, y1 - 0.2], [x1 - 0.3, y1 - 0.2]]) { const a = P(lx, ly, 0), b = P(lx, ly, 18); line(ctx, a[0], a[1], b[0], b[1], '#555', 2.4); }
      if (env.roomActive(f)) for (let i = 0; i < (x1 - x0); i++) for (const yy of [y0 + 0.25, y1 - 0.25]) { const p = P(x0 + i + 0.5, yy, 21); rrect(ctx, p[0] - 4, p[1] - 2, 8, 3.5, 0.5, i % 2 ? '#cfd8dc' : '#ffffff', OUT, 0.4); }
      const w = P(x0 + 0.5, (y0 + y1) / 2, 21); rrect(ctx, w[0] - 1.5, w[1] - 6, 3, 6, 1, 'rgba(120,200,255,0.8)', OUT, 0.4);
      break;
    }
    case 'roundtable': { const [sx, sy] = P(x0 + 0.5, y0 + 0.5); line(ctx, sx, sy, sx, sy - 18, '#555', 2); ell(ctx, sx, sy - 19, 11, 5.5, '#eceff1'); break; }
    case 'booth': {
      const b = S.booths.find((q) => q.fix === f);
      box(ctx, x0 + 0.08, y0 + 0.08, x1 - 0.08, y1 - 0.08, 0, 76, '#4e6e5d', { right: '#3f5a4c', top: '#2f3e36', noLeft: true });
      // front glass with door
      box(ctx, x0 + 0.08, y1 - 0.14, x1 - 0.08, y1 - 0.08, 0, 70, 'rgba(190,230,210,0.25)', { right: 'rgba(170,210,190,0.3)', top: '#2f3e36', stroke: 'rgba(40,60,50,0.7)' });
      if (b?.occupant) { const p = P(b.inside.x, b.inside.y + 0.2, 0); ell(ctx, p[0], p[1] - 34, 5, 5.5, 'rgba(40,40,50,0.55)', null); rrect(ctx, p[0] - 6, p[1] - 28, 12, 18, 4, 'rgba(40,40,50,0.5)', null); }
      const lp = P(x0 + 1, y1 - 0.1, 74); rrect(ctx, lp[0] - 8, lp[1] - 3, 16, 5, 1.5, b?.occupant ? '#ff5252' : '#69f0ae'); text(ctx, b?.occupant ? 'IN USE' : 'FREE', lp[0], lp[1] - 0.5, { size: 3.4, color: '#102' });
      break;
    }
    case 'printer': {
      box(ctx, x0 + 0.1, y0 + 0.15, x0 + 1.0, y1 - 0.1, 0, 34, '#eceff1', { top: '#cfd8dc' });
      box(ctx, x0 + 1.05, y0 + 0.15, x1 - 0.1, y1 - 0.1, 0, 30, '#90a4ae');
      const d = P(x0 + 0.3, y1 - 0.1, 31); rrect(ctx, d[0], d[1] - 3, 7, 4, 1, O.printer.jammed ? (Math.floor(t * 4) % 2 ? '#ff1744' : '#600') : '#4fc3f7');
      if (O.printer.printing > 0) { const p = P(x0 + 0.6, y1 - 0.12, 22 - ((t * 20) % 6)); rrect(ctx, p[0] - 3, p[1] - 2, 6, 3, 0.5, '#fff', OUT, 0.4); }
      if (O.printer.jammed) text(ctx, '⚠', P(x0 + 0.5, y0 + 0.5, 50)[0], P(x0 + 0.5, y0 + 0.5, 50)[1], { size: 9, color: '#ff5252', stroke: OUT, lw: 2 });
      break;
    }
    case 'cabinet': box(ctx, x0 + 0.1, y0 + 0.2, x1 - 0.1, y1 - 0.1, 0, f.h, '#b0bec5'); onLeft(ctx, x0 + 0.1, y1 - 0.1, f.h, () => { ctx.fillStyle = '#78909c'; for (let i = 6; i < f.h; i += 12) ctx.fillRect(10, i, 7, 1.5); }); break;
    case 'lockers': box(ctx, x0 + 0.05, y0 + 0.3, x1 - 0.05, y1 - 0.1, 0, 30, '#90a4ae'); onLeft(ctx, x0 + 0.05, y1 - 0.1, 30, () => { for (let i = 0; i < 6; i++) { ctx.strokeStyle = '#607d8b'; ctx.strokeRect(i * 10.5 + 0.5, 1, 10, 28); } }); break;
    case 'whiteboard': {
      const yy = y0 + 0.4;
      for (const lx of [x0 + 0.3, x1 - 0.3]) { const a = P(lx, yy + 0.05, 0), b = P(lx, yy + 0.05, 20); line(ctx, a[0], a[1], b[0], b[1], '#666', 1.6); }
      box(ctx, x0 + 0.1, yy, x1 - 0.1, yy + 0.06, 20, 38, '#fafafa', { top: '#9e9e9e' });
      onLeft(ctx, x0 + 0.1, yy + 0.06, 58, () => {
        const Wd = (x1 - x0 - 0.2) * 32;
        ctx.strokeStyle = '#1e88e5'; ctx.lineWidth = 1; ctx.strokeRect(10, 6, 24, 10); ctx.strokeRect(44, 6, 24, 10);
        ctx.beginPath(); ctx.moveTo(34, 11); ctx.lineTo(44, 11); ctx.stroke();
        ctx.strokeStyle = '#e53935'; ctx.beginPath(); ctx.moveTo(10, 26); ctx.bezierCurveTo(30, 18, 50, 34, 70, 22); ctx.stroke();
        for (let i = 0; i < 6; i++) { ctx.fillStyle = ['#fff176', '#f48fb1', '#80deea', '#a5d6a7'][i % 4]; ctx.fillRect(Wd - 40 + (i % 3) * 11, 6 + Math.floor(i / 3) * 11, 9, 9); }
        text(ctx, 'SPRINT 42', 22, 30, { size: 4.5, color: '#333' });
      });
      break;
    }
  }
}

function slide(ctx, Wd, H, on, f) {
  if (!on) { ctx.fillStyle = '#1a1e26'; ctx.fillRect(0, 0, Wd, H); return; }
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, Wd, H);
  ctx.fillStyle = '#3b6fd8'; ctx.fillRect(0, 0, Wd, 5);
  text(ctx, (on.title || '').slice(0, 22), Wd / 2, 10, { size: 4, color: '#1e2a3d' });
  for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#3b82f6', '#14b8a6', '#f59e0b', '#ef4444'][i]; const bh = 4 + hash(i, f.x0) * 10; ctx.fillRect(6 + i * (Wd - 12) / 4, H - 3 - bh, (Wd - 12) / 4 - 3, bh); }
}

export function drawGondola(ctx, x, y) {
  const z = 34;
  const top = P(x, y, 400);
  for (const dx of [-1, 1]) { const a = P(x + dx, y, z + 26); line(ctx, a[0], a[1], P(x + dx, y, 600)[0], P(x + dx, y, 600)[1], '#444', 1); }
  box(ctx, x - 1.3, y - 0.25, x + 1.3, y + 0.25, z, 4, '#9aa0a6');
  for (let i = 0; i < 2; i++) {
    const wx = x - 0.6 + i * 1.2;
    ctx.save(); ctx.translate(0, -z - 4);
    drawPerson(ctx, { x: wx, y, fx: 1, fy: 1, look: WASHER, anim: 'mop', moving: false, walkPhase: 0, mood: 75, carry: null, indoor: true });
    ctx.restore();
  }
  box(ctx, x - 1.3, y + 0.2, x + 1.3, y + 0.25, z + 4, 18, 'rgba(200,200,200,0.4)', { stroke: '#555', lw: 0.6 });
  void top;
}
const WASHER = { skin: '#c98b61', hair: '#2b1d16', hairStyle: 'short', hat: 'cap', hatColor: '#f9a825', shirt: '#f57c00', pants: '#37474f', shoes: '#222', scale: 1, wide: 1, age: 40 };
