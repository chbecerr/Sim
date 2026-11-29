// Ground tiles, store fixtures, walls, buildings and outdoor props.
import { G, L } from './config.js';
import { CATS } from './data.js';
import { shade } from './util.js';
import { P, OUT, poly, ell, rrect, line, box, tileTop, onLeft, onRight, onTop, text } from './draw.js';
import { floorAt } from './world.js';
import { inv, ratio, lanes, kiosks, isOpen } from './store.js';
import { carLight, pedLight } from './traffic.js';
import { season } from './clock.js';

const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

// ---------------------------------------------------------------- ground
export function drawTile(ctx, x, y) {
  const f = floorAt(x, y);
  if (f === 'none') return;
  const h = hash(x, y);
  const T = (c, s = null) => tileTop(ctx, x, y, x + 1, y + 1, 0, c, s, 0.6);
  const sub = (fn) => onTop(ctx, x, y, 0, fn); // 32x32 local square
  switch (f) {
    case 'sidewalk': {
      T(h < 0.5 ? '#c9c6c0' : '#c4c1bb');
      sub(() => {
        ctx.strokeStyle = 'rgba(90,85,80,0.25)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(16, 32); ctx.moveTo(0, 16); ctx.lineTo(32, 16); ctx.stroke();
        if (h > 0.93) { ctx.fillStyle = 'rgba(60,55,50,0.15)'; ctx.beginPath(); ctx.arc(8 + h * 10, 20, 3, 0, 7); ctx.fill(); }
        if (y === L.walkN[1] || y === L.walkS[0]) { ctx.fillStyle = '#a9a59d'; ctx.fillRect(0, y === L.walkN[1] ? 28 : 0, 32, 4); }
      });
      break;
    }
    case 'road0': case 'road1': case 'road2': case 'road3': {
      const lane = +f[4];
      T(lane === 0 || lane === 3 ? (h < 0.5 ? '#4b4c55' : '#4e4f58') : (h < 0.5 ? '#45464f' : '#484952'));
      sub(() => {
        if (h > 0.85) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(10 + h * 12, 14, 6, 3, 0.4, 0, 7); ctx.fill(); }
        if (lane === 1) { // double yellow at bottom edge of lane 1 (centre)
          ctx.fillStyle = '#e8c34a'; ctx.fillRect(0, 29.4, 32, 1.2); ctx.fillRect(0, 31.2, 32, 1.2);
        }
        if (lane === 0 || lane === 2) { if ((x & 1) === 0) { ctx.fillStyle = 'rgba(240,240,240,0.7)'; ctx.fillRect(4, 31, 18, 1); } }
        if (lane === 0) { // parking lane T marks
          const px = [2.6, 5.3, 8.0, 10.7, 13.4, 16.1, 27.0, 29.7, 32.4, 35.1, 44.0, 46.7];
          for (const p of px) for (const e of [p - 1.35]) if (e >= x && e < x + 1) { ctx.fillStyle = 'rgba(240,240,240,0.7)'; ctx.fillRect((e - x) * 32, 0, 1.2, 10); }
          if (x >= 37 && x <= 41) { ctx.fillStyle = 'rgba(240,210,60,0.8)'; ctx.fillRect(0, 1, 32, 1.4); if (x === 39) text(ctx, 'BUS', 16, 16, { size: 9, color: 'rgba(240,210,60,0.85)' }); }
          if (x >= 23 && x <= 25) { ctx.fillStyle = 'rgba(240,210,60,0.75)'; for (let i = 0; i < 4; i++) ctx.fillRect(i * 8, 4 + (i % 2) * 0, 4, 24); }
        }
        if (lane === 3) {
          if (x >= 6 && x <= 12) { ctx.fillStyle = 'rgba(240,210,60,0.8)'; ctx.fillRect(0, 30, 32, 1.4); if (x === 9) text(ctx, 'BUS', 16, 16, { size: 9, color: 'rgba(240,210,60,0.85)' }); }
          const px = [2.4, 15.6, 25.2, 27.9, 30.6, 33.3, 36.0, 38.7, 41.4, 44.1];
          for (const p of px) { const e = p - 1.35; if (e >= x && e < x + 1) { ctx.fillStyle = 'rgba(240,240,240,0.7)'; ctx.fillRect((e - x) * 32, 22, 1.2, 10); } }
        }
        // stop lines
        if (lane === 1 && x === 22) { ctx.fillStyle = 'rgba(245,245,245,0.85)'; ctx.fillRect(10, 0, 3, 32); }
        if (lane === 2 && x === 19) { ctx.fillStyle = 'rgba(245,245,245,0.85)'; ctx.fillRect(20, 0, 3, 32); }
        if (h > 0.97 && lane > 0 && lane < 3) { ctx.fillStyle = '#3a3b42'; ctx.beginPath(); ctx.arc(16, 16, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#2b2c33'; ctx.lineWidth = 1; ctx.stroke(); }
      });
      break;
    }
    case 'crosswalk':
      T('#47484f');
      sub(() => { ctx.fillStyle = 'rgba(245,245,245,0.9)'; for (let i = 0; i < 4; i++) ctx.fillRect(3, 2 + i * 8, 26, 4.5); });
      break;
    case 'alley':
      T(h < 0.5 ? '#3f3d45' : '#433f48');
      sub(() => {
        if (h > 0.7) { ctx.strokeStyle = 'rgba(20,18,25,0.5)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(4, 8 + h * 10); ctx.lineTo(14, 14); ctx.lineTo(26, 10 + h * 8); ctx.stroke(); }
        if (h < 0.08) { ctx.fillStyle = 'rgba(10,10,20,0.3)'; ctx.beginPath(); ctx.ellipse(16, 16, 9, 5, 0.3, 0, 7); ctx.fill(); }
        if (y === 2 && x % 8 === 4) { ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(16, 16, 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#555'; ctx.stroke(); }
      });
      break;
    case 'plaza':
      T('#b5735a');
      sub(() => { ctx.strokeStyle = 'rgba(80,40,30,0.35)'; ctx.lineWidth = 0.7; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, i * 8); ctx.lineTo(32, i * 8); ctx.stroke(); for (let j = 0; j < 3; j++) { const xx = j * 12 + (i % 2) * 6; ctx.beginPath(); ctx.moveTo(xx, i * 8); ctx.lineTo(xx, i * 8 + 8); ctx.stroke(); } } });
      break;
    case 'passage': T('#8e8a84'); break;
    case 'lot': T(h < 0.5 ? '#77736d' : '#7b7771'); sub(() => { ctx.strokeStyle = 'rgba(40,40,40,0.15)'; ctx.strokeRect(0.5, 0.5, 31, 31); }); break;
    case 'tile': case 'wall': case 'door': case 'mat': {
      const odd = (x + y) & 1;
      if (f === 'mat') { T('#3b4a5a'); sub(() => { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; for (let i = 3; i < 32; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 32); ctx.stroke(); } }); break; }
      T(odd ? '#f1ece2' : '#e6dfd2');
      sub(() => { ctx.fillStyle = odd ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.25)'; ctx.fillRect(1, 1, 14, 14); ctx.fillRect(17, 17, 14, 14); ctx.strokeStyle = 'rgba(120,110,95,0.25)'; ctx.lineWidth = 0.6; ctx.strokeRect(0.3, 0.3, 31.4, 31.4); });
      break;
    }
    case 'wood':
      T(h < 0.5 ? '#c99a63' : '#c4955e');
      sub(() => { ctx.strokeStyle = 'rgba(100,60,30,0.3)'; ctx.lineWidth = 0.7; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * 8, 0); ctx.lineTo(i * 8, 32); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(0, h * 32); ctx.lineTo(8, h * 32); ctx.stroke(); });
      break;
    case 'backroom': case 'dock': case 'staffdoor':
      T(h < 0.5 ? '#9aa3ab' : '#959ea7');
      sub(() => {
        if (h > 0.8) { ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.beginPath(); ctx.arc(10 + h * 10, 18, 5, 0, 7); ctx.fill(); }
        if (y === 7 && x < 29) { ctx.fillStyle = '#e8c34a'; ctx.fillRect(0, 28, 32, 2); }
        if (f === 'dock') { ctx.fillStyle = '#e8c34a'; for (let i = 0; i < 4; i++) ctx.fillRect(i * 8, 0, 4, 6); }
      });
      break;
    case 'grass': {
      const s = season();
      const base = s === 'autumn' ? (h < 0.5 ? '#8fa851' : '#93ab55') : s === 'winter' ? (h < 0.5 ? '#86a06a' : '#8aa46d') : (h < 0.5 ? '#79b84f' : '#7dbb53');
      T(base);
      sub(() => {
        ctx.fillStyle = 'rgba(40,90,30,0.25)';
        for (let i = 0; i < 4; i++) { const a = hash(x * 7 + i, y * 3); ctx.fillRect(a * 30, hash(x, y * 5 + i) * 30, 1.2, 2.4); }
        if (s === 'autumn' && h > 0.6) { const cols = ['#d9822b', '#c0392b', '#e8b33a']; for (let i = 0; i < 3; i++) { ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.ellipse(hash(x + i, y) * 28 + 2, hash(x, y + i) * 28 + 2, 2, 1.2, i, 0, 7); ctx.fill(); } }
        if (s !== 'winter' && s !== 'autumn' && h > 0.9) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(10, 12, 1.4, 0, 7); ctx.fill(); ctx.fillStyle = '#f6c90e'; ctx.beginPath(); ctx.arc(10, 12, 0.6, 0, 7); ctx.fill(); }
      });
      break;
    }
    case 'path': T(h < 0.5 ? '#d8c7a0' : '#d4c39b'); sub(() => { ctx.fillStyle = 'rgba(120,100,70,0.25)'; for (let i = 0; i < 5; i++) ctx.fillRect(hash(x + i, y) * 30, hash(x, y + i * 3) * 30, 1.5, 1.5); }); break;
    case 'roof': T('#5b5560'); break;
    case 'checker': { const odd = (x + y) & 1; T(odd ? '#f5f1e8' : '#2b2d33'); sub(() => { ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 0.5; ctx.strokeRect(0.3, 0.3, 31.4, 31.4); if (!odd) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(2, 2, 10, 4); } }); break; }
    case 'quarry': T(h < 0.5 ? '#a8432f' : '#a1402d'); sub(() => { ctx.strokeStyle = 'rgba(60,20,10,0.35)'; ctx.lineWidth = 0.7; ctx.strokeRect(0.5, 0.5, 15, 15); ctx.strokeRect(16.5, 0.5, 15, 15); ctx.strokeRect(0.5, 16.5, 15, 15); ctx.strokeRect(16.5, 16.5, 15, 15); }); break;
    case 'parking': T(h < 0.5 ? '#4a4b53' : '#4d4e56'); sub(() => { if (y % 3 === 0) { ctx.fillStyle = 'rgba(240,240,240,0.7)'; ctx.fillRect(0, 0, 32, 1.4); } if (h > 0.9) { ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(16, 16, 7, 4, 0.3, 0, 7); ctx.fill(); } }); break;
    default: T('#888');
  }
}

// ---------------------------------------------------------------- store fixtures
const prodCols = (cat) => {
  const base = CATS[cat]?.color || '#999';
  return [base, shade(base, 0.3), shade(base, -0.25), '#ffffff', shade(base, 0.55)];
};

function productRows(ctx, W, H, rows, cat, fill, seed = 1) {
  const cols = prodCols(cat);
  const n = Math.floor(W / 4.2);
  for (let r = 0; r < rows; r++) {
    const ry = 4 + r * (H - 6) / rows;
    const rh = (H - 6) / rows;
    ctx.fillStyle = '#b8bec6'; ctx.fillRect(0, ry + rh - 1.6, W, 1.6);
    for (let i = 0; i < n; i++) {
      const hv = hash(i * 13 + seed, r * 7 + seed);
      if (hv > fill) continue;
      ctx.fillStyle = cols[(i + r + seed) % cols.length];
      const ph = rh * (0.55 + hv * 0.3);
      ctx.fillRect(1 + i * 4.2, ry + rh - 1.6 - ph, 3.4, ph);
    }
  }
}

export function fixtureBounds(f) {
  let h = f.bh || f.h;
  if (f.type === 'shelf') h = 82;
  if (f.type === 'checkout') h = 64;
  if (f.type === 'kiosk') h = 58;
  if (f.type === 'cooler') h = 74;
  if (f.type === 'deli' || f.type === 'bakery') h = 58;
  return { x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, h };
}

export function drawFixture(ctx, f, env) {
  if (f.draw) return f.draw(ctx, f, env);
  const { x0, y0, x1, y1 } = f;
  const t = G.rt;
  switch (f.type) {
    case 'shelf': {
      const fillE = ratio(f.catE), fillW = ratio(f.catW);
      box(ctx, x0 + 0.08, y0, x1 - 0.08, y1, 0, 40, '#d8dce2', { right: '#c9ced6' });
      onRight(ctx, x1 - 0.08, y1, 40, () => productRows(ctx, (y1 - y0) * 32, 40, 4, f.catE, fillE, f.aisle));
      onLeft(ctx, x0 + 0.08, y1, 40, () => { rrect(ctx, 1, 3, 25, 34, 1, '#ffffff', null); productRows(ctx, 26, 40, 4, f.catW, fillW, f.aisle + 7); });
      onTop(ctx, x0 + 0.08, y0, 40, () => { ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fillRect(2, 2, 22, (y1 - y0) * 32 - 4); });
      // aisle sign hanging above
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const a = P(cx, cy, 70), b = P(cx, cy, 82);
      line(ctx, a[0], b[1] - 6, a[0], a[1] - 10, '#555', 0.8);
      onLeft(ctx, cx - 0.9, cy + 0.5, 82, () => {
        rrect(ctx, 0, 0, 58, 14, 2, '#2e9e5b');
        text(ctx, `AISLE ${f.aisle}`, 29, 4.6, { size: 5.5, color: '#fff' });
        text(ctx, `${CATS[f.catW].name.split(' ')[0]} · ${CATS[f.catE].name.split(' ')[0]}`, 29, 10.5, { size: 4.2, color: '#e8ffe8', weight: 700 });
      });
      break;
    }
    case 'endcap': {
      box(ctx, x0 + 0.1, y0 + 0.05, x1 - 0.1, y1 - 0.15, 0, 30, '#f5b93b');
      onLeft(ctx, x0 + 0.1, y1 - 0.15, 30, () => { rrect(ctx, 2, 2, 22, 7, 1, '#e53935', null); text(ctx, 'SALE', 13, 5.7, { size: 5, color: '#fff' }); productRows(ctx, 25, 30, 2, f.cat, ratio(f.cat) + 0.2, f.x0); });
      onRight(ctx, x1 - 0.1, y1 - 0.15, 30, () => productRows(ctx, 25, 30, 2, f.cat, ratio(f.cat) + 0.2, f.x0 + 3));
      break;
    }
    case 'cooler': {
      const fill = ratio(f.cat);
      const glow = env.storeLight > 0.2;
      box(ctx, x0, y0 + 0.1, x1, y1, 0, 58, '#eef1f4', { right: '#d3d8de' });
      onLeft(ctx, x0, y1, 58, () => {
        const W = (x1 - x0) * 32;
        rrect(ctx, 0, 0, W, 9, 0, f.cat === 'frozen' ? '#3b82c4' : f.cat === 'beer' ? '#8e2f4f' : f.cat === 'drinks' ? '#e0731f' : '#2b6cb0', null);
        text(ctx, f.label, W / 2, 4.8, { size: 6, color: '#fff' });
        ctx.save(); ctx.translate(0, 9);
        ctx.fillStyle = glow ? '#e8f4ff' : '#9fb0c0'; ctx.fillRect(2, 2, W - 4, 40);
        productRows(ctx, W - 4, 42, 4, f.cat, fill, f.x0);
        ctx.strokeStyle = '#9aa5b1'; ctx.lineWidth = 1.2;
        for (let xx = 0; xx <= W; xx += 32) { ctx.beginPath(); ctx.moveTo(xx + 1, 1); ctx.lineTo(xx + 1, 44); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; for (let xx = 4; xx < W; xx += 32) ctx.fillRect(xx, 3, 5, 38);
        ctx.restore();
      });
      break;
    }
    case 'deli': case 'bakery': {
      const deli = f.type === 'deli';
      box(ctx, x0 + 0.05, y0, x1, y1, 0, 22, deli ? '#e8e8e8' : '#c08a52', { right: deli ? '#d0d4d8' : '#a8743f' });
      // glass display
      box(ctx, x0 + 0.35, y0 + 0.05, x1 - 0.02, y1 - 0.05, 22, 9, 'rgba(200,230,255,0.25)', { right: 'rgba(180,220,255,0.35)', top: 'rgba(220,240,255,0.35)', stroke: 'rgba(60,80,100,0.6)' });
      onTop(ctx, x0 + 0.4, y0 + 0.1, 23, () => {
        const n = (y1 - y0) * 32;
        const fill = ratio(f.cat);
        const cols = deli ? ['#e57373', '#f48fb1', '#d4a373', '#ffcc80', '#c62828'] : ['#d79b52', '#e3b470', '#b37238', '#f0d08a', '#8a5a2b'];
        for (let i = 0; i < n / 7; i++) if (hash(i, f.y0) < fill + 0.1) { ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.ellipse(8, 5 + i * 7, 6, 2.6, 0, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.5; ctx.stroke(); }
      });
      onRight(ctx, x1, y1, 22, () => { const W = (y1 - y0) * 32; rrect(ctx, 0, 0, W, 4, 0, deli ? '#c0392b' : '#8a5a2b', null); });
      // big sign on the wall behind
      const sp = (y0 + y1) / 2;
      onRight(ctx, 4.98, sp + 1.3, 78, () => {
        rrect(ctx, 0, 0, 84, 20, 4, deli ? '#c0392b' : '#8a5a2b');
        text(ctx, deli ? '🥩 DELI & MEAT' : '🥖 BAKERY', 42, 10.5, { size: 9, color: '#fff' });
      });
      break;
    }
    case 'oven': {
      box(ctx, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.05, 0, 44, '#9aa0a6');
      onLeft(ctx, x0 + 0.1, y1 - 0.05, 40, () => { rrect(ctx, 3, 6, 20, 14, 2, (G.ovenGlow || 0) > 0.05 ? '#ff9a3c' : '#4a3a30'); rrect(ctx, 3, 24, 20, 12, 2, '#5a4a40'); });
      break;
    }
    case 'atm': {
      box(ctx, x0 + 0.2, y0 + 0.15, x1 - 0.25, y1 - 0.15, 0, 44, '#3a4655');
      onRight(ctx, x1 - 0.25, y1 - 0.15, 44, () => { rrect(ctx, 3, 4, 15, 10, 1, '#5ad1ff'); text(ctx, 'ATM', 10.5, 9, { size: 5, color: '#03303f' }); rrect(ctx, 4, 18, 13, 6, 1, '#222'); });
      break;
    }
    case 'producewall': {
      box(ctx, x0, y0, x1, y1, 0, 14, '#8a5a2b');
      onTop(ctx, x0, y0, 14, () => {
        const n = (y1 - y0) * 32;
        const cols = ['#58b447', '#2e7d32', '#ff8f00', '#c62828', '#7cb342', '#6d4c41', '#fbc02d', '#8e24aa'];
        const fill = ratio('veg');
        for (let i = 0; i < n / 8; i++) {
          ctx.fillStyle = '#6e4420'; ctx.fillRect(1, i * 8, 30, 0.8);
          if (hash(i, 3) > fill + 0.15) continue;
          ctx.fillStyle = cols[i % cols.length];
          for (let j = 0; j < 6; j++) { ctx.beginPath(); ctx.arc(4 + j * 4.6, 4 + i * 8 + (j % 2), 2.4, 0, 7); ctx.fill(); }
        }
      });
      // misters
      const mt = P(x0 + 0.5, y0 + 0.2, 42);
      line(ctx, mt[0], mt[1], ...P(x0 + 0.5, y1 - 0.2, 42), '#aab', 1.2);
      if (Math.sin(t * 0.7) > 0.85) for (let i = 0; i < 8; i++) { const p = P(x0 + 0.5, y0 + i, 36 - (t * 20 % 10)); ell(ctx, p[0], p[1], 1.2, 1.2, 'rgba(200,230,255,0.6)', null); }
      break;
    }
    case 'island': {
      box(ctx, x0 + 0.06, y0 + 0.08, x1 - 0.06, y1 - 0.08, 0, 14, '#a8743f');
      onLeft(ctx, x0 + 0.06, y1 - 0.08, 14, () => { ctx.strokeStyle = 'rgba(60,30,10,0.4)'; for (let i = 4; i < 14; i += 4) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo((x1 - x0) * 32, i); ctx.stroke(); } });
      const sets = [['#e53935', '#ff7043', '#c62828'], ['#43a047', '#66bb6a', '#2e7d32'], ['#fb8c00', '#ffa726', '#f57c00'], ['#fdd835', '#fbc02d', '#f9a825'], ['#6d4c41', '#8d6e63', '#7cb342']];
      const cols = sets[f.variant % sets.length];
      const fill = ratio(f.cat);
      const nx = Math.round((x1 - x0) * 5), ny = Math.round((y1 - y0) * 3);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        if (hash(i + f.variant * 9, j) > fill + 0.2) continue;
        const px = x0 + 0.15 + (i + 0.5) * ((x1 - x0 - 0.3) / nx), py = y0 + 0.2 + (j + 0.5) * ((y1 - y0 - 0.4) / ny);
        const [sx, sy] = P(px, py, 16 + (j === 1 ? 2 : 0));
        ell(ctx, sx, sy, 3.2, 2.8, cols[(i + j) % 3], OUT, 0.6);
        if (f.variant === 3) ell(ctx, sx - 1, sy - 1, 1, 0.8, 'rgba(255,255,255,0.5)', null);
      }
      // price tag
      const tg = P(x0 + 0.3, y1 - 0.08, 10);
      rrect(ctx, tg[0] - 5, tg[1] - 3, 10, 6, 1, '#fff', OUT, 0.5);
      text(ctx, '$', tg[0], tg[1], { size: 4, color: '#c0392b' });
      break;
    }
    case 'seasonal': {
      const m = G.month;
      box(ctx, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, 0, 10, '#8a5a2b');
      if (m === 11) { // christmas trees
        for (const [dx, dy] of [[0.5, 0.5], [1.4, 0.6], [0.9, 1.4]]) { const [sx, sy] = P(x0 + dx, y0 + dy, 10); poly(ctx, [[sx, sy - 30], [sx + 9, sy], [sx - 9, sy]], '#2e7d32'); poly(ctx, [[sx, sy - 36], [sx + 6, sy - 16], [sx - 6, sy - 16]], '#388e3c'); }
      } else if (m >= 8 && m <= 10) { // pumpkins & gourds
        for (let i = 0; i < 7; i++) { const [sx, sy] = P(x0 + 0.3 + (i % 3) * 0.6, y0 + 0.35 + Math.floor(i / 3) * 0.55, 12); ell(ctx, sx, sy, 6, 4.6, i % 3 === 2 ? '#f2e2b3' : '#f08a24'); line(ctx, sx, sy - 4, sx + 1, sy - 7, '#4a7a2a', 1.4); }
      } else if (m >= 5 && m <= 7) {
        for (let i = 0; i < 5; i++) { const [sx, sy] = P(x0 + 0.4 + (i % 3) * 0.6, y0 + 0.4 + Math.floor(i / 3) * 0.7, 12); ell(ctx, sx, sy, 8, 5.5, '#3c8d3c'); ell(ctx, sx - 2, sy - 2, 3, 1.5, '#7cc47c', null); }
      } else {
        for (let i = 0; i < 8; i++) { const [sx, sy] = P(x0 + 0.3 + (i % 4) * 0.45, y0 + 0.4 + Math.floor(i / 4) * 0.8, 10); rrect(ctx, sx - 3, sy - 5, 6, 5, 1, '#8d6e63'); ell(ctx, sx, sy - 8, 4, 3.5, ['#ef6aa0', '#ffd54f', '#ba68c8', '#ff8a65'][i % 4]); }
      }
      const tg = P(x0 + 0.8, y1 - 0.1, 26);
      rrect(ctx, tg[0] - 16, tg[1] - 5, 32, 9, 2, '#fff', OUT, 0.6);
      text(ctx, m === 11 ? 'TREES $49' : m >= 8 && m <= 10 ? 'PUMPKINS' : m >= 5 && m <= 7 ? 'MELONS' : 'SPRING!', tg[0], tg[1] - 0.5, { size: 5, color: '#c0392b' });
      break;
    }
    case 'flowers': {
      for (let i = 0; i < 4; i++) {
        const px = x0 + 0.3 + i * 0.45, py = y0 + 0.5 + (i % 2) * 0.15;
        const [sx, sy] = P(px, py, 0);
        rrect(ctx, sx - 4, sy - 12, 8, 12, 2, '#546e7a');
        const cols = ['#ef6aa0', '#ffd54f', '#e53935', '#ba68c8', '#ff8a65', '#fff'];
        if (ratio('flowers') > i * 0.2) for (let j = 0; j < 5; j++) { line(ctx, sx, sy - 11, sx - 4 + j * 2, sy - 20 - (j % 2) * 3, '#4a7a2a', 0.8); ell(ctx, sx - 4 + j * 2, sy - 21 - (j % 2) * 3, 2, 2, cols[(i + j) % cols.length], OUT, 0.5); }
      }
      break;
    }
    case 'checkout': {
      const l = lanes[f.lane];
      box(ctx, x0 + 0.1, y0 + 0.05, x1 - 0.1, y1 - 0.05, 0, 24, '#5f6b77', { right: '#4f5a65' });
      onTop(ctx, x0 + 0.15, y0 + 0.1, 24, () => { ctx.fillStyle = '#222'; ctx.fillRect(2, 0, 20, (y1 - y0) * 32 - 18); ctx.strokeStyle = '#444'; for (let i = 0; i < 6; i++) { const yy = ((i * 6 + G.t * 30 * (l.current ? 1 : 0)) % 36); ctx.beginPath(); ctx.moveTo(2, yy); ctx.lineTo(22, yy); ctx.stroke(); } ctx.fillStyle = '#9aa4ad'; ctx.fillRect(2, (y1 - y0) * 32 - 16, 20, 12); });
      // register + screen
      const rp = P(x0 + 0.3, y0 + 1.55, 24);
      rrect(ctx, rp[0] - 6, rp[1] - 8, 12, 8, 1.5, '#2b2f36');
      rrect(ctx, rp[0] - 4, rp[1] - 16, 9, 7, 1, l.current ? '#7fe3a1' : '#294050');
      // lane light
      const lp = P(x0 + 0.5, y0 + 0.15, 24);
      line(ctx, lp[0], lp[1], lp[0], lp[1] - 34, '#888', 1.4);
      const open = l.cashier && l.cashier.atStation && !l.closing;
      rrect(ctx, lp[0] - 7, lp[1] - 44, 14, 10, 2, open ? '#2ecc71' : '#c0392b');
      text(ctx, String(l.id + 1), lp[0], lp[1] - 39, { size: 7, color: '#fff' });
      if (l.express) text(ctx, '≤10', lp[0], lp[1] - 49, { size: 5, color: '#fff', stroke: '#2e9e5b', lw: 2 });
      // candy rack
      box(ctx, x1 - 0.1, y1 - 0.45, x1 + 0.05, y1 - 0.05, 0, 22, '#c0392b');
      break;
    }
    case 'kiosk': {
      const k = kiosks[(f.x0 - 20) / 2];
      box(ctx, x0 + 0.2, y0 + 0.2, x1 - 0.2, y1 - 0.25, 0, 26, '#4a5560');
      const sp = P(x0 + 0.5, y1 - 0.3, 34);
      rrect(ctx, sp[0] - 7, sp[1] - 7, 14, 10, 1.5, k?.current ? '#5ad1ff' : '#1d3b4f');
      if (k?.current) text(ctx, '$', sp[0], sp[1] - 2, { size: 5, color: '#003' });
      const lp = P(x0 + 0.25, y0 + 0.25, 26);
      line(ctx, lp[0], lp[1], lp[0], lp[1] - 20, '#888', 1);
      ell(ctx, lp[0], lp[1] - 22, 2.6, 2.6, k?.help ? (Math.floor(t * 4) % 2 ? '#ff3b3b' : '#550000') : k?.current ? '#ffcc00' : '#2ecc71');
      if (f.x0 === 22) { const tp = P(x0 + 0.5, y0 + 0.5, 56); rrect(ctx, tp[0] - 20, tp[1] - 5, 40, 10, 2, '#2e9e5b'); text(ctx, 'SELF CHECKOUT', tp[0], tp[1], { size: 5, color: '#fff' }); }
      break;
    }
    case 'baskets': {
      for (let i = 0; i < 5; i++) { const [sx, sy] = P(x0 + 0.5, y0 + 0.5, i * 3); rrect(ctx, sx - 8, sy - 6, 16, 7, 2, i === 4 ? '#ef5350' : '#e53935'); }
      break;
    }
    case 'carts': {
      for (let i = 0; i < 6; i++) {
        const cx = x0 + 0.35 + i * 0.42;
        box(ctx, cx - 0.22, y0 + 0.3, cx + 0.22, y1 - 0.25, 6, 12, '#b0bec5', { left: 'rgba(190,205,215,0.6)', right: 'rgba(160,175,185,0.6)', top: 'rgba(90,100,110,0.3)', lw: 0.7 });
        const hp = P(cx + 0.22, y0 + 0.3, 22), hq = P(cx + 0.22, y1 - 0.25, 22);
        line(ctx, hp[0], hp[1], hq[0], hq[1], '#e53935', 2);
      }
      break;
    }
    // ---- back room
    case 'desk': {
      box(ctx, x0 + 0.05, y0 + 0.1, x1 - 0.05, y1 - 0.15, 0, 22, '#8d6e63');
      const mp = P(x0 + 0.9, y0 + 0.4, 22);
      rrect(ctx, mp[0] - 8, mp[1] - 14, 16, 11, 1, '#222'); rrect(ctx, mp[0] - 6.5, mp[1] - 12.5, 13, 8, 0.5, env.storeLight > 0.1 ? '#6fb7ff' : '#1a2a3a', null);
      const pp = P(x0 + 1.5, y0 + 0.6, 22); rrect(ctx, pp[0] - 4, pp[1] - 2, 8, 4, 0.5, '#fff');
      const ch = P(x0 + 1.0, y1 + 0.35, 0); rrect(ctx, ch[0] - 5, ch[1] - 18, 10, 10, 2, '#333'); line(ctx, ch[0], ch[1] - 8, ch[0], ch[1], '#333', 2);
      break;
    }
    case 'lockers': {
      box(ctx, x0, y0 + 0.2, x1, y1, 0, 50, '#5b7fa6');
      onLeft(ctx, x0, y1, 50, () => { for (let i = 0; i < 6; i++) { rrect(ctx, i * 16 + 1, 2, 14, 46, 1, '#6a8fb8', OUT, 0.6); for (let j = 0; j < 3; j++) ctx.fillRect(i * 16 + 4, 6 + j * 3, 8, 1); ctx.fillStyle = '#ddd'; ctx.fillRect(i * 16 + 11, 24, 1.5, 4); ctx.fillStyle = OUT; } });
      break;
    }
    case 'coffee': {
      box(ctx, x0 + 0.1, y0 + 0.2, x1 - 0.1, y1 - 0.2, 0, 22, '#795548');
      box(ctx, x0 + 0.25, y0 + 0.3, x1 - 0.3, y1 - 0.35, 22, 18, '#333');
      const p = P(x0 + 0.5, y1 - 0.35, 30); ell(ctx, p[0], p[1], 2, 2, '#e53935', null);
      if (Math.sin(t * 2) > 0) { const s = P(x0 + 0.5, y1 - 0.4, 44 + (t * 10 % 6)); ell(ctx, s[0], s[1], 2, 2, 'rgba(255,255,255,0.5)', null); }
      break;
    }
    case 'breaktable': {
      for (const [cx, cy] of [[x0 + 0.5, y0 - 0.35], [x0 + 1.5, y0 - 0.35]]) { const p = P(cx, cy, 0); rrect(ctx, p[0] - 4, p[1] - 12, 8, 6, 1, '#d84315'); }
      box(ctx, x0 + 0.05, y0 + 0.1, x1 - 0.05, y1 - 0.1, 12, 3, '#eceff1');
      for (const [lx, ly] of [[x0 + 0.15, y1 - 0.15], [x1 - 0.15, y1 - 0.15]]) { const a = P(lx, ly, 0), b = P(lx, ly, 12); line(ctx, a[0], a[1], b[0], b[1], '#555', 1.4); }
      const m = P(x0 + 0.6, y0 + 0.5, 15); rrect(ctx, m[0] - 2, m[1] - 4, 4, 4, 1, '#fff');
      for (const [cx, cy] of [[x0 + 0.5, y1 + 0.35], [x0 + 1.5, y1 + 0.35]]) { const p = P(cx, cy, 0); rrect(ctx, p[0] - 4, p[1] - 16, 8, 8, 1, '#d84315'); line(ctx, p[0], p[1] - 8, p[0], p[1], '#555', 1.4); }
      break;
    }
    case 'rack': {
      const fillAll = Object.values(inv).reduce((s, k) => s + k.back / k.backCap, 0) / Object.keys(inv).length;
      for (let lv = 0; lv < 3; lv++) {
        box(ctx, x0, y0 + 0.05, x1, y1 - 0.1, lv * 24 + 20, 2.5, '#e67e22', { stroke: OUT });
        for (let i = 0; i < 16; i++) {
          if (hash(i, lv) > fillAll * 1.6) continue;
          const bx = x0 + 0.08 + i * 0.49;
          box(ctx, bx, y0 + 0.15, bx + 0.42, y1 - 0.2, lv * 24 + (lv ? 22.5 : 0), 16 - (i % 3) * 3, ['#c8a06a', '#b98e57', '#d6b07a'][(i + lv) % 3], { lw: 0.6 });
        }
      }
      for (const xx of [x0, x1 - 0.06]) { box(ctx, xx, y0 + 0.05, xx + 0.06, y1 - 0.1, 0, 72, '#2e6da4', { lw: 0.6 }); }
      break;
    }
    case 'walkin': {
      box(ctx, x0, y0 + 0.1, x1, y1, 0, 62, '#cfd8dc');
      onLeft(ctx, x0, y1, 62, () => {
        const W = (x1 - x0) * 32;
        rrect(ctx, W / 2 - 14, 10, 28, 52, 1, '#b0bec5', OUT, 0.8);
        rrect(ctx, W / 2 + 8, 34, 3, 8, 1, '#555', null);
        text(ctx, 'WALK-IN', W / 2, 5, { size: 5.5, color: '#2b6cb0' });
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(W / 2 - 12, 14, 24, 5);
      });
      break;
    }
    case 'baler': {
      box(ctx, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, 0, 40, '#f6c90e');
      onLeft(ctx, x0 + 0.1, y1 - 0.1, 40, () => { rrect(ctx, 3, 8, 20, 18, 0.5, '#c8a06a', OUT, 0.6); text(ctx, 'BALER', 13, 4, { size: 4.2, color: '#333' }); });
      break;
    }
  }
}

// ---------------------------------------------------------------- walls
export const WALLS = [];
export function buildWalls() {
  WALLS.length = 0;
  const S = L.store;
  WALLS.push({ kind: 'back', x0: S.x0, y0: S.y0, x1: L.loadDoor[0], y1: S.y0 + 1, h: 64 });
  WALLS.push({ kind: 'dock', x0: L.loadDoor[0], y0: S.y0, x1: L.loadDoor[2] + 1, y1: S.y0 + 1, h: 64 });
  WALLS.push({ kind: 'back', x0: L.loadDoor[2] + 1, y0: S.y0, x1: S.x1 + 1, y1: S.y0 + 1, h: 64, right: true });
  WALLS.push({ kind: 'west', x0: S.x0, y0: S.y0 + 1, x1: S.x0 + 1, y1: S.y1 + 1, h: 80 });
  WALLS.push({ kind: 'inner', x0: S.x0 + 1, y0: L.innerWallY, x1: L.staffDoor[0], y1: L.innerWallY + 1, h: 34 });
  WALLS.push({ kind: 'staffdoor', x0: L.staffDoor[0], y0: L.innerWallY, x1: L.staffDoor[1] + 1, y1: L.innerWallY + 1, h: 34 });
  WALLS.push({ kind: 'inner', x0: L.staffDoor[1] + 1, y0: L.innerWallY, x1: S.x1, y1: L.innerWallY + 1, h: 34 });
  WALLS.push({ kind: 'glassE', x0: S.x1, y0: S.y0 + 1, x1: S.x1 + 1, y1: S.y1 + 1, h: 56 });
  WALLS.push({ kind: 'glassF', x0: S.x0 + 1, y0: S.y1, x1: L.frontDoor[0], y1: S.y1 + 1, h: 56 });
  WALLS.push({ kind: 'door', x0: L.frontDoor[0], y0: S.y1, x1: L.frontDoor[2] + 1, y1: S.y1 + 1, h: 56 });
  WALLS.push({ kind: 'glassF', x0: L.frontDoor[2] + 1, y0: S.y1, x1: S.x1, y1: S.y1 + 1, h: 56 });
  WALLS.push({ kind: 'awning', x0: L.frontDoor[0] - 0.6, y0: S.y1 + 0.6, x1: L.frontDoor[2] + 1.6, y1: S.y1 + 1.9, h: 78, z0: 60 });
}

function brickBand(ctx, W, H, col) {
  ctx.fillStyle = col; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 0.6;
  for (let y = 0; y < H; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); for (let x = (y / 5) % 2 ? 0 : 6; x < W; x += 12) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 5); ctx.stroke(); } }
}

export function drawWall(ctx, w, env) {
  if (w.draw) return w.draw(ctx, w, env);
  const { x0, y0, x1, y1, h } = w;
  const cut = G.cutaway;
  switch (w.kind) {
    case 'back': {
      const hh = cut ? 24 : h;
      box(ctx, x0, y0, x1, y1, 0, hh, '#efe6d6', { right: '#d9cbb3', top: '#8c7d6a' });
      if (!cut) onLeft(ctx, x0, y1, hh, () => {
        const W = (x1 - x0) * 32;
        ctx.fillStyle = '#d9cbb3'; ctx.fillRect(0, hh - 14, W, 14);
        ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, 10, W, 3);
        if (!w.right) {
          // big painted logo + clock
          rrect(ctx, 210, 6, 230, 36, 8, '#2e9e5b');
          text(ctx, 'FreshMart', 325, 20, { size: 20, color: '#fff', weight: 900 });
          text(ctx, 'NEIGHBORHOOD GROCER · SINCE 1987', 325, 34, { size: 6.5, color: '#d8ffe6' });
          const cx = 120, cy = 24;
          ell(ctx, cx, cy, 13, 13, '#fff', OUT, 1.6);
          const m = G.minute; const ha = ((m / 60) % 12) / 12 * Math.PI * 2 - Math.PI / 2, ma = (m % 60) / 60 * Math.PI * 2 - Math.PI / 2;
          line(ctx, cx, cy, cx + Math.cos(ha) * 7, cy + Math.sin(ha) * 7, '#222', 2);
          line(ctx, cx, cy, cx + Math.cos(ma) * 10, cy + Math.sin(ma) * 10, '#222', 1.2);
          rrect(ctx, 20, 14, 60, 20, 2, '#fff8dc', OUT, 0.6);
          text(ctx, 'EMPLOYEES MUST', 50, 20.5, { size: 4.5, color: '#333' }); text(ctx, 'WASH HANDS 🧼', 50, 28, { size: 4.5, color: '#333' });
          rrect(ctx, 520, 6, 80, 40, 2, '#fdfdfd', OUT, 0.6);
          text(ctx, 'STAFF BOARD', 560, 13, { size: 5, color: '#2e9e5b' });
          for (let i = 0; i < 6; i++) rrect(ctx, 526 + (i % 3) * 24, 19 + Math.floor(i / 3) * 13, 20, 10, 1, ['#ffd54f', '#90caf9', '#f48fb1', '#a5d6a7', '#ffcc80', '#ce93d8'][i], null);
        } else {
          rrect(ctx, 60, 10, 70, 22, 3, '#c0392b');
          text(ctx, 'EXIT', 95, 21.5, { size: 10, color: '#fff' });
        }
      });
      break;
    }
    case 'dock': {
      const hh = cut ? 24 : h;
      box(ctx, x0, y0, x1, y1, 0, hh, '#efe6d6', { right: '#d9cbb3', top: '#8c7d6a' });
      const open = env.dockOpen;
      onLeft(ctx, x0 + 0.1, y1, Math.min(hh, 56), () => {
        const W = (x1 - x0 - 0.2) * 32;
        rrect(ctx, 0, 0, W, 56, 0, open ? '#2a2a33' : '#9aa3ab', OUT, 1);
        if (!open) { ctx.strokeStyle = 'rgba(0,0,0,0.25)'; for (let i = 4; i < 56; i += 5) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke(); } }
        else { ctx.fillStyle = '#9aa3ab'; ctx.fillRect(0, 0, W, 14); }
        ctx.fillStyle = '#e8c34a'; for (let i = 0; i < W; i += 12) ctx.fillRect(i, 50, 6, 6);
      });
      break;
    }
    case 'west': {
      const hh = cut ? 24 : h;
      box(ctx, x0, y0, x1, y1, 0, hh, '#e9dfcd', { right: '#f3ead9', top: '#8c7d6a' });
      if (!cut) onRight(ctx, x1, y1, hh, () => {
        const Wd = (y1 - y0) * 32;
        ctx.fillStyle = '#e2d5bd'; ctx.fillRect(0, hh - 14, Wd, 14);
        // tiled backsplash behind deli & bakery
        ctx.fillStyle = '#ffffff'; ctx.fillRect(96, 34, 260, 32);
        ctx.strokeStyle = 'rgba(0,0,0,0.08)'; for (let x = 96; x < 356; x += 8) { ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, 66); ctx.stroke(); } for (let y = 34; y < 66; y += 8) { ctx.beginPath(); ctx.moveTo(96, y); ctx.lineTo(356, y); ctx.stroke(); }
        // menu board
        rrect(ctx, 150, 30, 60, 30, 2, '#263238');
        text(ctx, 'TODAY', 180, 36, { size: 5, color: '#ffd54f' });
        text(ctx, 'Turkey  $8.99/lb', 180, 44, { size: 4, color: '#fff', weight: 600 });
        text(ctx, 'Ham     $7.99/lb', 180, 50, { size: 4, color: '#fff', weight: 600 });
        text(ctx, 'Rotisserie $7.99', 180, 56, { size: 4, color: '#fff', weight: 600 });
        rrect(ctx, 30, 14, 46, 28, 2, '#fff', OUT, 0.6); text(ctx, 'WEEKLY', 53, 22, { size: 5, color: '#e53935' }); text(ctx, 'DEALS', 53, 30, { size: 6, color: '#e53935' }); text(ctx, '2 for $5', 53, 37, { size: 4, color: '#333' });
      });
      break;
    }
    case 'inner': case 'staffdoor': {
      if (w.kind === 'staffdoor') {
        const open = env.staffDoorOpen;
        poly(ctx, [P(x0, y1, 0), P(x0, y1, 52), P(x1, y1, 52), P(x1, y1, 0), P(x1, y1, 48), P(x0, y1, 48)], null, null);
        box(ctx, x0, y0 + 0.4, x1, y1 - 0.4, 48, 8, '#c9b99f');
        if (!open) { box(ctx, x0 + 0.05, y0 + 0.45, x0 + 0.98, y0 + 0.55, 0, 44, '#9db4c0'); box(ctx, x0 + 1.02, y0 + 0.45, x1 - 0.05, y0 + 0.55, 0, 44, '#9db4c0'); }
        else { box(ctx, x0 + 0.05, y0 + 0.1, x0 + 0.15, y0 + 0.9, 0, 44, '#9db4c0'); box(ctx, x1 - 0.15, y0 + 0.1, x1 - 0.05, y0 + 0.9, 0, 44, '#9db4c0'); }
        onLeft(ctx, x0 + 0.4, y1 - 0.4, 56, () => { rrect(ctx, 0, 0, 40, 8, 1.5, '#c0392b'); text(ctx, 'STAFF ONLY', 20, 4.2, { size: 4.8, color: '#fff' }); });
        break;
      }
      box(ctx, x0, y0 + 0.3, x1, y1 - 0.3, 0, cut ? 14 : h, '#e9dfcd', { top: '#b9a888' });
      if (!cut) onLeft(ctx, x0, y1 - 0.3, h, () => { ctx.fillStyle = '#2e9e5b'; ctx.fillRect(0, 2, (x1 - x0) * 32, 4); });
      break;
    }
    case 'glassF': case 'glassE': case 'door': {
      const alongX = w.kind !== 'glassE';
      const base = 10;
      const hh = cut ? base : h;
      if (w.kind === 'door') {
        const open = env.frontDoorOpen;
        box(ctx, x0, y0 + 0.4, x1, y1 - 0.4, 0, 1.5, '#555');
        if (!cut) {
          const sl = open * 0.75;
          box(ctx, x0 + 0.05 - sl * 0, y0 + 0.45, x0 + 1.45 - sl, y0 + 0.55, 0, 52, 'rgba(170,210,235,0.22)', { stroke: 'rgba(40,60,80,0.7)', right: 'rgba(150,190,220,0.3)', top: '#555' });
          box(ctx, x0 + 1.55 + sl, y0 + 0.45, x1 - 0.05, y0 + 0.55, 0, 52, 'rgba(170,210,235,0.22)', { stroke: 'rgba(40,60,80,0.7)', right: 'rgba(150,190,220,0.3)', top: '#555' });
          box(ctx, x0, y0 + 0.35, x1, y1 - 0.35, 52, 6, '#3a4250');
          onLeft(ctx, x0 + 0.3, y1 - 0.35, 58, () => text(ctx, isOpen() ? 'WELCOME ▸ AUTOMATIC DOOR' : 'CLOSED · OPENS 7AM', 38, 3, { size: 3.6, color: isOpen() ? '#9effc0' : '#ffb3b3' }));
        }
        break;
      }
      // brick base
      if (alongX) {
        box(ctx, x0, y0 + 0.3, x1, y1 - 0.3, 0, base, '#b5654a');
        onLeft(ctx, x0, y1 - 0.3, base, () => brickBand(ctx, (x1 - x0) * 32, base, '#b5654a'));
      } else {
        box(ctx, x0 + 0.3, y0, x1 - 0.3, y1, 0, base, '#b5654a');
        onRight(ctx, x1 - 0.3, y1, base, () => brickBand(ctx, (y1 - y0) * 32, base, '#a85a40'));
      }
      if (cut) break;
      // glass
      const gx0 = alongX ? x0 : x0 + 0.45, gx1 = alongX ? x1 : x1 - 0.45, gy0 = alongX ? y0 + 0.45 : y0, gy1 = alongX ? y1 - 0.45 : y1;
      box(ctx, gx0, gy0, gx1, gy1, base, hh - base - 6, 'rgba(170,210,235,0.16)', { right: 'rgba(150,195,225,0.2)', top: 'rgba(60,70,80,0.8)', stroke: null });
      // frame top & mullions
      box(ctx, alongX ? x0 : x0 + 0.35, alongX ? y0 + 0.35 : y0, alongX ? x1 : x1 - 0.35, alongX ? y1 - 0.35 : y1, hh - 6, 6, '#3a4250');
      if (alongX) {
        for (let xx = Math.ceil(x0); xx <= x1; xx++) { const a = P(xx, gy1, base), b = P(xx, gy1, hh - 6); line(ctx, a[0], a[1], b[0], b[1], '#3a4250', 2); }
        onLeft(ctx, x0, y1 - 0.45, hh - 6, () => {
          const W = (x1 - x0) * 32;
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          for (let i = 10; i < W; i += 40) { ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i + 8, 6); ctx.lineTo(i - 4, 34); ctx.lineTo(i - 12, 34); ctx.fill(); }
          if (x0 < 10) { text(ctx, 'FRESH', 70, 14, { size: 8, color: 'rgba(46,158,91,0.75)', weight: 900 }); text(ctx, 'PRODUCE · DELI · BAKERY', 70, 23, { size: 4.2, color: 'rgba(46,158,91,0.7)' }); }
          if (x0 > 18) {
            const on = isOpen() && Math.sin(G.rt * 13) > -0.95;
            rrect(ctx, 150, 8, 40, 14, 6, 'rgba(20,20,30,0.6)', on ? '#ff4d8d' : '#552233', 1.5);
            text(ctx, 'OPEN', 170, 15.5, { size: 8, color: on ? '#ff8ab8' : '#552233', weight: 900 });
            if (G.festive) for (let i = 0; i < 16; i++) ell(ctx, 8 + i * 22, 2, 1.6, 1.6, ['#ff4d4d', '#ffd54f', '#4dd0e1', '#81c784'][(i + Math.floor(G.rt * 2)) % 4], null);
          }
        });
        if (G.festive && x0 < 10) onLeft(ctx, x0, y1 - 0.45, hh - 6, () => { for (let i = 0; i < 20; i++) ell(ctx, 6 + i * 18, 2, 1.6, 1.6, ['#ff4d4d', '#ffd54f', '#4dd0e1', '#81c784'][(i + Math.floor(G.rt * 2)) % 4], null); });
      } else {
        for (let yy = Math.ceil(y0); yy <= y1; yy++) { const a = P(gx1, yy, base), b = P(gx1, yy, hh - 6); line(ctx, a[0], a[1], b[0], b[1], '#3a4250', 2); }
      }
      break;
    }
    case 'awning': {
      const z0 = w.z0;
      // posts? hung from facade: just draw the box with stripes
      box(ctx, x0, y0, x1, y1, z0, 10, '#2e9e5b', { top: '#36b36a', right: '#24804a' });
      onLeft(ctx, x0, y1, z0 + 10, () => {
        const W = (x1 - x0) * 32;
        for (let i = 0; i < W; i += 14) { ctx.fillStyle = (i / 14) % 2 ? '#ffffff' : '#2e9e5b'; ctx.beginPath(); ctx.moveTo(i, 10); ctx.lineTo(i + 14, 10); ctx.lineTo(i + 14, 13); ctx.arc(i + 7, 13, 7, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 0.6; ctx.stroke(); }
        text(ctx, 'FRESHMART', W / 2, 5.5, { size: 8.5, color: '#fff', weight: 900 });
      });
      break;
    }
  }
}

// ---------------------------------------------------------------- buildings
export const BUILDINGS = [
  { id: 'cafe', name: 'Café Lumière & Lumière Apartments', x0: 35, y0: 4, x1: 48, y1: 23, h: 128, col: '#c8775a', floors: 3, shop: 'cafe' },
  { id: 'right', name: 'Corner Pharmacy (Halvorsen Building)', x0: 48.4, y0: 4, x1: 60, y1: 23, h: 240, col: '#8fa3b8', floors: 6, shop: 'pharmacy' },
  { id: 'left', name: 'Sudsy\'s Laundromat & Lofts', x0: -14, y0: 4, x1: -0.4, y1: 23, h: 160, col: '#7d6b91', floors: 4, shop: 'laundry' },
];
export const BG = [];
export function buildBackground() {
  BG.length = 0;
  let x = -22;
  const cols = ['#8a7f8e', '#a0897a', '#7b8a96', '#9a8f7c', '#6f7c8a', '#a59a8a', '#867a9a', '#7a8f86'];
  let i = 0;
  while (x < 70) {
    const w = 3 + Math.floor(hash(i, 9) * 5);
    BG.push({ x0: x, x1: x + w, y0: -3, y1: 1, h: 140 + Math.floor(hash(i, 2) * 220), col: cols[i % cols.length], seed: i });
    x += w; i++;
  }
}

export function windowLit(seed, i, j) {
  const m = G.minute;
  const hv = hash(seed * 31 + i, j * 17);
  const on = hv < (m > 18 * 60 || m < 1 * 60 ? 0.65 : m < 6 * 60 ? 0.08 : m < 8 * 60 ? 0.45 : 0.12);
  return on && hash(i + Math.floor(G.t / 47) + seed, j) > 0.15;
}

export function drawBuilding(ctx, b, env) {
  const { x0, y0, x1, y1, h, col } = b;
  box(ctx, x0, y0, x1, y1, 0, h, col, { right: shade(col, -0.18), top: '#6a6470' });
  const fh = (h - 50) / (b.floors - 1);
  const night = env.night;
  // upper floor windows on both faces
  const faceWin = (W, faceIdx) => {
    for (let fl = 0; fl < b.floors - 1; fl++) {
      for (let i = 0; i * 26 + 14 < W; i++) {
        const wx = 10 + i * 26, wy = 8 + fl * fh;
        const lit = windowLit(b.x0 * 3 + faceIdx, i, fl);
        rrect(ctx, wx, wy, 14, fh * 0.55, 1, lit && night > 0.2 ? '#ffd98a' : '#5d7a93', OUT, 0.7);
        if (!lit || night < 0.2) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(wx + 2, wy + 2, 3, fh * 0.4); }
        const ch = hash(i, fl + faceIdx * 9);
        if (ch > 0.75) { ctx.fillStyle = ['#e57373', '#81c784', '#64b5f6', '#ffd54f'][(i + fl) % 4]; ctx.fillRect(wx, wy, 4, fh * 0.55); ctx.fillRect(wx + 10, wy, 4, fh * 0.55); }
        if (ch < 0.12) { rrect(ctx, wx - 1, wy + fh * 0.55, 16, 4, 1, '#6d4c41', OUT, 0.5); ell(ctx, wx + 4, wy + fh * 0.55 - 1, 3, 2.5, '#43a047', null); ell(ctx, wx + 10, wy + fh * 0.55 - 1.5, 3, 2.5, '#66bb6a', null); }
        ctx.fillStyle = shade(col, -0.25); ctx.fillRect(wx - 1, wy + fh * 0.55, 16, 1.5);
      }
    }
  };
  onLeft(ctx, x0, y1, h, () => faceWin((x1 - x0) * 32, 0));
  onRight(ctx, x1, y1, h, () => faceWin((y1 - y0) * 32, 1));
  // ground floor shop front on the street face
  onLeft(ctx, x0, y1, 48, () => {
    const W = (x1 - x0) * 32;
    ctx.fillStyle = shade(col, -0.3); ctx.fillRect(0, 0, W, 48);
    if (b.shop === 'cafe') {
      rrect(ctx, 20, 12, 120, 30, 1, night > 0.2 ? '#ffcf7a' : '#7d98ad', OUT, 0.8);
      rrect(ctx, 136, 10, 22, 38, 1, '#5a3a2a', OUT, 0.8); // café door at x ~38.5
      rrect(ctx, 165, 12, 120, 30, 1, night > 0.2 ? '#ffcf7a' : '#7d98ad', OUT, 0.8);
      rrect(ctx, 330, 8, 22, 40, 1, '#3d4a5a', OUT, 0.8); // apartment door at ~44.5
      text(ctx, '№ 1187', 341, 4, { size: 4, color: '#fff' });
      for (let i = 0; i < 8; i++) { ctx.fillStyle = 'rgba(80,40,20,0.6)'; ctx.beginPath(); ctx.arc(30 + i * 14, 36, 3, 0, 7); ctx.fill(); }
      for (let i = 0; i < W; i += 16) { ctx.fillStyle = (i / 16) % 2 ? '#f4e9d8' : '#7a2e2e'; ctx.fillRect(i, 0, 16, 7); }
      rrect(ctx, 200, 1, 70, 10, 2, '#2b1d16'); text(ctx, 'Café Lumière', 235, 6.5, { size: 6.5, color: '#ffd98a', weight: 900 });
    } else if (b.shop === 'pharmacy') {
      rrect(ctx, 12, 12, 150, 32, 1, night > 0.2 ? '#e6f7ff' : '#7d98ad', OUT, 0.8);
      rrect(ctx, 170, 10, 24, 38, 1, '#2d3e50', OUT, 0.8);
      rrect(ctx, 210, 2, 120, 10, 2, '#1e88e5'); text(ctx, '✚ PHARMACY · 24H', 270, 7.5, { size: 6, color: '#fff' });
      rrect(ctx, 200, 14, 140, 28, 1, night > 0.2 ? '#e6f7ff' : '#7d98ad', OUT, 0.8);
    } else {
      rrect(ctx, 14, 10, 280, 34, 1, night > 0.2 ? '#fff3c4' : '#7d98ad', OUT, 0.8);
      for (let i = 0; i < 9; i++) { ell(ctx, 30 + i * 30, 32, 9, 9, '#eceff1', OUT, 0.8); ell(ctx, 30 + i * 30, 32, 5.5, 5.5, i % 3 === 0 ? '#90caf9' : '#455a64', null); }
      rrect(ctx, 300, 10, 24, 38, 1, '#4e342e', OUT, 0.8);
      rrect(ctx, 80, 1, 140, 9, 2, '#ab47bc'); text(ctx, 'SUDSY\'S LAUNDROMAT · OPEN LATE', 150, 5.5, { size: 5.2, color: '#fff' });
    }
  });
  // roof details
  if (b.shop === 'cafe') {
    const p = [x0 + 3, y0 + 4];
    box(ctx, p[0], p[1], p[0] + 2, p[1] + 1.5, h, 14, '#9aa0a6');
    const wt = P(x0 + 10, y0 + 6, h);
    for (const [dx, dy] of [[-8, 0], [8, 0], [0, 4]]) line(ctx, wt[0] + dx, wt[1] + dy, wt[0] + dx, wt[1] + dy - 26, '#4a3a2a', 2);
    rrect(ctx, wt[0] - 14, wt[1] - 56, 28, 32, [10, 10, 2, 2], '#8b5a2b');
    poly(ctx, [[wt[0] - 15, wt[1] - 56], [wt[0] + 15, wt[1] - 56], [wt[0], wt[1] - 70]], '#5a3a1b');
    // rooftop garden with planters and a string of lights
    for (let i = 0; i < 4; i++) { box(ctx, x0 + 5 + i * 1.4, y0 + 12, x0 + 6 + i * 1.4, y0 + 12.6, h, 6, '#8d6e63'); const tp = P(x0 + 5.5 + i * 1.4, y0 + 12.3, h + 6); ell(ctx, tp[0], tp[1] - 5, 7, 6, season() === 'winter' ? '#6b8a66' : '#4caf50'); }
    box(ctx, x0 + 1, y0 + 9, x0 + 2.4, y0 + 10.4, h, 4, '#b3e5fc', { top: 'rgba(180,225,250,0.85)' });
    box(ctx, x0 + 1, y0 + 15, x0 + 2.4, y0 + 16.4, h, 4, '#b3e5fc', { top: 'rgba(180,225,250,0.85)' });
    for (const [vx, vy] of [[x0 + 9, y0 + 2], [x0 + 11, y0 + 15], [x0 + 3, y0 + 17]]) { const a = P(vx, vy, h), b2 = P(vx, vy, h + 14); line(ctx, a[0], a[1], b2[0], b2[1], '#777', 3); ell(ctx, b2[0], b2[1], 3, 1.5, '#555'); }
    const l1 = P(x0 + 4.5, y0 + 11.5, h + 18), l2 = P(x0 + 10.5, y0 + 11.5, h + 18);
    ctx.beginPath(); ctx.moveTo(l1[0], l1[1]); ctx.quadraticCurveTo((l1[0] + l2[0]) / 2, (l1[1] + l2[1]) / 2 + 10, l2[0], l2[1]); ctx.strokeStyle = '#333'; ctx.lineWidth = 0.6; ctx.stroke();
    for (let i = 1; i < 10; i++) { const tt = i / 10; const bx = (1 - tt) * (1 - tt) * l1[0] + 2 * (1 - tt) * tt * (l1[0] + l2[0]) / 2 + tt * tt * l2[0], by = (1 - tt) * (1 - tt) * l1[1] + 2 * (1 - tt) * tt * ((l1[1] + l2[1]) / 2 + 10) + tt * tt * l2[1]; ell(ctx, bx, by + 1, 1.3, 1.3, env.night > 0.3 ? '#fff3b0' : '#ddd', null); }
  } else {
    box(ctx, x0 + 2, y0 + 3, x0 + 4, y0 + 5, h, 12, '#9aa0a6');
    box(ctx, x0 + 6, y0 + 8, x0 + 9, y0 + 11, h, 18, shade(col, -0.25));
    box(ctx, x0 + 3, y0 + 13, x0 + 5, y0 + 14, h, 8, '#9aa0a6');
    if (b.shop === 'pharmacy') { const a = P(x0 + 9, y0 + 15, h); line(ctx, a[0], a[1], a[0], a[1] - 40, '#888', 1.5); ell(ctx, a[0], a[1] - 41, 2, 2, Math.floor(G.rt * 1.2) % 2 ? '#ff3030' : '#661010', null); }
  }
  if (env.snow > 0.05) poly(ctx, [P(x0, y0, h + 0.5), P(x1, y0, h + 0.5), P(x1, y1, h + 0.5), P(x0, y1, h + 0.5)], `rgba(250,252,255,${env.snow * 0.85})`, null);
}

export function drawBG(ctx, b, env) {
  box(ctx, b.x0, b.y0, b.x1, b.y1, 0, b.h, b.col, { right: shade(b.col, -0.18), top: shade(b.col, -0.35) });
  onLeft(ctx, b.x0, b.y1, b.h, () => {
    const W = (b.x1 - b.x0) * 32;
    for (let r = 0; r * 22 + 30 < b.h; r++) for (let i = 0; i * 18 + 12 < W; i++) {
      const lit = windowLit(b.seed + 100, i, r);
      ctx.fillStyle = lit && env.night > 0.2 ? '#ffd98a' : shade(b.col, -0.32);
      ctx.fillRect(6 + i * 18, 10 + r * 22, 9, 13);
    }
  });
  if (env.snow > 0.05) poly(ctx, [P(b.x0, b.y0, b.h), P(b.x1, b.y0, b.h), P(b.x1, b.y1, b.h), P(b.x0, b.y1, b.h)], `rgba(250,252,255,${env.snow * 0.8})`, null);
}

// ---------------------------------------------------------------- props
export function propBounds(p) {
  if (p.b) return p.b;
  const r = { tree: [0.35, p.big ? 120 : 90], lamp: [0.15, 104], lampS: [0.15, 104], lampP: [0.12, 72], bench: [0.45, 24], dumpster: [0.5, 34], bikerack: [0.55, 22], tlight: [0.15, 96], shelter: [1.6, 60], kiosk: [0.9, 54], fountain: [1.4, 50], playground: [1.4, 56], busstopN: [0.15, 80], cafetable: [0.35, 30], planter: [0.3, 30], acunit: [0.5, 24], pallets: [0.6, 24], crates: [0.5, 28], mural: [0.5, 10] }[p.type] || [0.25, 30];
  const w = r[0];
  if (p.type === 'shelter') return { x0: p.x - 1.5, x1: p.x + 1.5, y0: p.y - 0.4, y1: p.y + 0.4, h: 60 };
  if (p.type === 'kiosk') return { x0: p.x - 0.9, x1: p.x + 0.9, y0: p.y - 0.4, y1: p.y + 0.4, h: 54 };
  if (p.type === 'bench' && p.rot) return { x0: p.x - 0.2, x1: p.x + 0.2, y0: p.y - 0.5, y1: p.y + 0.5, h: 24 };
  if (p.type === 'bench') return { x0: p.x - 0.5, x1: p.x + 0.5, y0: p.y - 0.2, y1: p.y + 0.2, h: 24 };
  return { x0: p.x - w, x1: p.x + w, y0: p.y - w, y1: p.y + w, h: r[1] };
}

function treeColors() {
  const s = season();
  if (s === 'autumn') return ['#d9822b', '#e0a33a', '#b8452a'];
  if (s === 'winter') return null;
  if (s === 'spring') return ['#7cc456', '#f4a6c6', '#8fd16a'];
  return ['#4caf50', '#3e9e47', '#66bb6a'];
}

export function drawProp(ctx, p, env) {
  if (p.draw) return p.draw(ctx, p, env);
  const [sx, sy] = P(p.x, p.y);
  const t = G.rt;
  switch (p.type) {
    case 'tree': {
      const big = p.big; const s = big ? 1.25 : 1;
      if (p.pit) tileTop(ctx, p.x - 0.4, p.y - 0.4, p.x + 0.4, p.y + 0.4, 0.5, '#6d4c41', OUT, 0.6);
      ell(ctx, sx, sy, 18 * s, 8 * s, 'rgba(20,30,20,0.22)', null);
      rrect(ctx, sx - 3 * s, sy - 34 * s, 6 * s, 34 * s, 2, '#7a5230');
      const cols = treeColors();
      const sway = Math.sin(t * 0.8 + p.x) * 1.2 * (1 + env.wind);
      if (!cols) { // bare winter tree
        for (const [a, l] of [[-0.8, 22], [-0.3, 28], [0.4, 26], [0.9, 20]]) line(ctx, sx, sy - 28 * s, sx + Math.sin(a) * l * s + sway, sy - 28 * s - Math.cos(a) * l * s, '#6a4a2a', 2.2);
        if (env.snow > 0.2) ell(ctx, sx + sway, sy - 50 * s, 12 * s, 4 * s, 'rgba(255,255,255,0.85)', null);
        if (G.festive) for (let i = 0; i < 10; i++) ell(ctx, sx - 14 * s + (i * 7 % 28) * s + sway, sy - 30 * s - (i * 13 % 24) * s, 1.4, 1.4, ['#ff4d4d', '#ffd54f', '#4dd0e1'][i % 3], null);
        break;
      }
      for (const [dx, dy, r, ci] of [[-10, -40, 14, 0], [10, -42, 14, 2], [0, -52, 17, 1], [-4, -64, 12, 0], [8, -60, 11, 2]]) ell(ctx, sx + dx * s + sway, sy + dy * s, r * s, r * 0.92 * s, cols[ci]);
      ell(ctx, sx - 6 * s + sway, sy - 58 * s, 5 * s, 3.5 * s, 'rgba(255,255,255,0.25)', null);
      if (env.snow > 0.2) ell(ctx, sx + sway, sy - 66 * s, 14 * s, 5 * s, 'rgba(255,255,255,0.9)', null);
      break;
    }
    case 'lamp': case 'lampS': case 'lampP': {
      const H = p.type === 'lampP' ? 62 : 96;
      ell(ctx, sx, sy, 5, 2.5, 'rgba(0,0,0,0.25)', null);
      rrect(ctx, sx - 2.6, sy - 6, 5.2, 6, 1, '#2f3640');
      line(ctx, sx, sy - 4, sx, sy - H, '#2f3640', 2.8);
      const on = env.lampsOn;
      if (p.type === 'lampP') { ell(ctx, sx, sy - H - 4, 5, 5, on ? '#fff4c2' : '#cfd8dc', OUT, 1); break; }
      const arm = p.side > 0 ? 1 : -1; // arm toward road
      const hx = sx + arm * -9, hy2 = sy - H + 4 + arm * 4.5;
      line(ctx, sx, sy - H, hx, hy2 - 3, '#2f3640', 2.4);
      poly(ctx, [[hx - 6, hy2 - 3], [hx + 6, hy2 - 3], [hx + 4, hy2 + 1], [hx - 4, hy2 + 1]], '#2f3640');
      ell(ctx, hx, hy2 + 1, 4, 1.6, on ? '#fff4c2' : '#9aa0a6', null);
      if (G.festive) { rrect(ctx, sx - 4, sy - 70, 8, 24, 3, '#c62828'); text(ctx, '❄', sx, sy - 58, { size: 7, color: '#fff' }); }
      break;
    }
    case 'bench': {
      const along = !p.rot;
      if (along) {
        box(ctx, p.x - 0.45, p.y - 0.12, p.x + 0.45, p.y + 0.12, 8, 3, '#a0693a');
        box(ctx, p.x - 0.45, p.y - 0.18, p.x + 0.45, p.y - 0.1, 11, 10, '#8b5a2b');
        for (const lx of [p.x - 0.38, p.x + 0.38]) box(ctx, lx - 0.03, p.y - 0.1, lx + 0.03, p.y + 0.1, 0, 8, '#333');
      } else {
        box(ctx, p.x - 0.12, p.y - 0.45, p.x + 0.12, p.y + 0.45, 8, 3, '#a0693a');
        box(ctx, p.x - 0.2, p.y - 0.45, p.x - 0.12, p.y + 0.45, 11, 10, '#8b5a2b');
      }
      break;
    }
    case 'dumpster': {
      const bump = G.dumpsterBump && G.t - G.dumpsterBump < 0.2 ? 2 : 0;
      const lift = env.garbageLift && Math.abs(p.x - env.garbageLift.x) < 3 ? env.garbageLift.v : 0;
      ctx.save(); ctx.translate(0, -lift * 20 - bump);
      box(ctx, p.x - 0.45, p.y - 0.3, p.x + 0.45, p.y + 0.35, 2, 26, p.color);
      box(ctx, p.x - 0.47, p.y - 0.32, p.x + 0.47, p.y + 0.37, 28, 3, shade(p.color, -0.3));
      if (p.recycle) onLeft(ctx, p.x - 0.45, p.y + 0.35, 24, () => text(ctx, '♻', 14, 10, { size: 9, color: '#fff' }));
      ctx.restore();
      break;
    }
    case 'pallets': for (let i = 0; i < 3; i++) box(ctx, p.x - 0.4, p.y - 0.35, p.x + 0.4, p.y + 0.35, i * 5, 4, '#b98e57', { lw: 0.6 }); break;
    case 'crates': box(ctx, p.x - 0.3, p.y - 0.3, p.x + 0.3, p.y + 0.3, 0, 16, '#a1887f'); box(ctx, p.x - 0.22, p.y - 0.22, p.x + 0.22, p.y + 0.22, 16, 12, '#bcaaa4'); break;
    case 'acunit': box(ctx, p.x - 0.4, p.y - 0.3, p.x + 0.4, p.y + 0.3, 0, 22, '#b0bec5'); { const c = P(p.x, p.y + 0.3, 12); ell(ctx, c[0] - 3, c[1], 7, 7, '#78909c'); line(ctx, c[0] - 3 + Math.cos(t * 8) * 6, c[1] + Math.sin(t * 8) * 6, c[0] - 3 - Math.cos(t * 8) * 6, c[1] - Math.sin(t * 8) * 6, '#455a64', 1.4); } break;
    case 'mural': break;
    case 'bikerack': {
      line(ctx, ...P(p.x - 0.5, p.y, 0), ...P(p.x + 0.5, p.y, 0), '#555', 1.5);
      for (let i = 0; i < 3; i++) { const a = P(p.x - 0.35 + i * 0.35, p.y, 0); ctx.beginPath(); ctx.arc(a[0], a[1] - 8, 6, Math.PI, 0); ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.stroke(); }
      if (hashSeed(p.x) > 0.3) { const b = P(p.x - 0.1, p.y + 0.12, 0); ell(ctx, b[0] - 8, b[1] - 6, 6, 6, null, '#222', 1.5); ell(ctx, b[0] + 8, b[1] - 2, 6, 6, null, '#222', 1.5); line(ctx, b[0] - 8, b[1] - 6, b[0], b[1] - 12, '#2e86de', 1.6); line(ctx, b[0], b[1] - 12, b[0] + 8, b[1] - 2, '#2e86de', 1.6); line(ctx, b[0] - 8, b[1] - 6, b[0] + 4, b[1] - 6, '#2e86de', 1.6); }
      break;
    }
    case 'newsbox': box(ctx, p.x - 0.22, p.y - 0.18, p.x + 0.22, p.y + 0.18, 0, 26, p.color); { const a = P(p.x - 0.2, p.y + 0.18, 22); rrect(ctx, a[0] + 1, a[1] - 2, 10, 7, 0.5, '#eee', OUT, 0.5); } break;
    case 'dogpost': { line(ctx, sx, sy, sx, sy - 22, '#555', 2); ell(ctx, sx + 6, sy - 1, 4, 1.8, '#1e88e5', OUT, 0.6); ell(ctx, sx + 6, sy - 1.5, 2.6, 1, '#90caf9', null); rrect(ctx, sx - 7, sy - 32, 14, 9, 1.5, '#fff', OUT, 0.6); text(ctx, '🐕 here', sx, sy - 27.5, { size: 3.8, color: '#333' }); break; }
    case 'aframe': { poly(ctx, [[sx - 8, sy], [sx - 4, sy - 22], [sx + 4, sy - 22], [sx + 8, sy]], '#263238'); text(ctx, 'TODAY', sx, sy - 17, { size: 3.8, color: '#ffd54f' }); text(ctx, G.aframe?.[0] || (G.festive ? 'Cocoa 2/$5' : 'Apples'), sx, sy - 11, { size: 3.4, color: '#fff', weight: 600 }); text(ctx, G.aframe?.[1] || (G.festive ? '☕' : '$1.99/lb'), sx, sy - 6, { size: 3.4, color: '#fff', weight: 600 }); break; }
    case 'bin': { box(ctx, p.x - 0.16, p.y - 0.16, p.x + 0.16, p.y + 0.16, 0, 22, '#2e7d32'); ell(ctx, sx, sy - 22, 9, 4.5, '#1b5e20'); break; }
    case 'hydrant': { rrect(ctx, sx - 3.5, sy - 14, 7, 14, 2, '#d32f2f'); ell(ctx, sx, sy - 15, 4.5, 3, '#b71c1c'); rrect(ctx, sx - 6, sy - 10, 12, 3, 1, '#b71c1c'); break; }
    case 'mailbox': { box(ctx, p.x - 0.18, p.y - 0.15, p.x + 0.18, p.y + 0.15, 4, 18, '#1565c0'); ctx.beginPath(); const tp = P(p.x, p.y, 22); ell(ctx, tp[0], tp[1], 9, 5, '#1976d2'); line(ctx, sx, sy, sx, sy - 4, '#333', 2); break; }
    case 'meter': { line(ctx, sx, sy, sx, sy - 18, '#555', 1.6); rrect(ctx, sx - 3, sy - 26, 6, 8, 2, '#90a4ae'); ell(ctx, sx, sy - 23, 1.6, 1.6, '#e0f7fa', null); break; }
    case 'busstopN': { line(ctx, sx, sy, sx, sy - 52, '#666', 2); rrect(ctx, sx - 8, sy - 72, 16, 18, 3, '#1565c0'); text(ctx, '🚌', sx, sy - 66, { size: 6 }); text(ctx, '7', sx, sy - 58.5, { size: 5.5, color: '#fff' }); break; }
    case 'cafetable': {
      const open = G.minute > 7 * 60 && G.minute < 21 * 60;
      if (open) { ell(ctx, sx, sy - 0.5, 9, 4, 'rgba(0,0,0,0.18)', null); line(ctx, sx, sy, sx, sy - 13, '#333', 1.6); ell(ctx, sx, sy - 13, 8, 4, '#f4f4f4'); for (const dx of [-0.42, 0.42]) { const c = P(p.x + dx, p.y + 0.08); rrect(ctx, c[0] - 3, c[1] - 9, 6, 2, 1, '#6d4c41'); line(ctx, c[0], c[1] - 7, c[0], c[1], '#333', 1); } if (env.wetAll < 0.3) { line(ctx, sx, sy - 13, sx, sy - 42, '#888', 1); poly(ctx, [[sx - 20, sy - 36], [sx, sy - 46], [sx + 20, sy - 36]], p.x % 2 > 1 ? '#7a2e2e' : '#f4e9d8'); } }
      else { line(ctx, sx, sy, sx, sy - 13, '#333', 1.6); ell(ctx, sx, sy - 13, 8, 4, '#d0d0d0'); }
      break;
    }
    case 'planter': box(ctx, p.x - 0.28, p.y - 0.28, p.x + 0.28, p.y + 0.28, 0, 12, '#6d4c41'); ell(ctx, sx, sy - 20, 9, 8, season() === 'winter' ? '#5f7a5a' : '#43a047'); ell(ctx, sx + 3, sy - 24, 2, 2, '#ef6aa0', null); break;
    case 'tlight': {
      line(ctx, sx, sy, sx, sy - 70, '#2f3640', 2.6);
      // car signal facing traffic
      rrect(ctx, sx - 4, sy - 92, 8, 22, 2, '#222');
      const L2 = carLight();
      ell(ctx, sx, sy - 87, 2.5, 2.5, L2 === 'red' ? '#ff3030' : '#4a1010', null);
      ell(ctx, sx, sy - 81, 2.5, 2.5, L2 === 'yellow' ? '#ffcc00' : '#4a3a10', null);
      ell(ctx, sx, sy - 75, 2.5, 2.5, L2 === 'green' ? '#30ff70' : '#103a1a', null);
      // ped signal
      const pl = pedLight();
      rrect(ctx, sx + 3, sy - 56, 9, 9, 1.5, '#222');
      const showWalk = pl === 'walk' || (pl === 'flash' && Math.floor(t * 4) % 2);
      text(ctx, pl === 'walk' ? '🚶' : '✋', sx + 7.5, sy - 51.5, { size: 5.5 });
      if (!showWalk && pl !== 'stop') { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx + 4, sy - 55, 7, 7); }
      rrect(ctx, sx - 2, sy - 36, 4, 5, 1, '#f6c90e');
      break;
    }
    case 'shelter': {
      const x0 = p.x - 1.5, x1 = p.x + 1.5, y0 = p.y - 0.35, y1 = p.y + 0.35;
      box(ctx, x0, y0, x1, y0 + 0.08, 0, 54, 'rgba(180,215,235,0.35)', { stroke: 'rgba(40,60,80,0.6)' });
      box(ctx, x1 - 0.08, y0, x1, y1, 0, 54, 'rgba(180,215,235,0.35)', { stroke: 'rgba(40,60,80,0.6)' });
      onLeft(ctx, x0 + 2.0, y0 + 0.08, 50, () => { rrect(ctx, 0, 6, 28, 38, 1, env.night > 0.2 ? '#fff3d0' : '#e3f2fd', OUT, 0.6); text(ctx, G.ad?.name || 'FreshMart', 14, 16, { size: 4.6, color: G.ad?.color || '#2e9e5b' }); text(ctx, G.ad?.icons || '🍎🥖🧀', 14, 26, { size: 6 }); text(ctx, 'across the street!', 14, 35, { size: 3, color: '#333' }); });
      box(ctx, x0 + 0.2, y0 + 0.1, x1 - 0.2, y0 + 0.3, 12, 3, '#8b5a2b');
      box(ctx, x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.1, 54, 4, '#455a64');
      onLeft(ctx, x0 - 0.1, y1 + 0.1, 58, () => text(ctx, '🚌 12 CROSSTOWN', 48, 2, { size: 3.6, color: '#fff' }));
      break;
    }
    case 'kiosk': {
      const x0 = p.x - 0.9, x1 = p.x + 0.9, y0 = p.y - 0.4, y1 = p.y + 0.4;
      box(ctx, x0, y0, x1, y1, 0, 40, '#2e7d32');
      onLeft(ctx, x0, y1, 40, () => {
        if (G.kioskOpen) { rrect(ctx, 6, 6, 46, 16, 1, '#3d2e22'); const hp = 29; ell(ctx, hp, 12, 4, 4, '#e0ac85'); rrect(ctx, hp - 5, 16, 10, 6, 1, '#5d4037', null); }
        else { rrect(ctx, 6, 6, 46, 16, 1, '#607d8b'); for (let i = 8; i < 22; i += 3) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(6, i, 46, 1); } }
        for (let i = 0; i < 8; i++) rrect(ctx, 4 + i * 6, 25, 5, 8, 0.4, ['#fff', '#ffeb3b', '#e57373', '#90caf9'][i % 4], OUT, 0.4);
      });
      box(ctx, x0 - 0.1, y0 - 0.1, x1 + 0.1, y1 + 0.15, 40, 6, '#1b5e20');
      onLeft(ctx, x0 - 0.1, y1 + 0.15, 46, () => text(ctx, 'NEWS · SNACKS · LOTTO', 30, 3, { size: 3.6, color: '#fff' }));
      break;
    }
    case 'fountain': {
      ell(ctx, sx, sy, 44, 22, '#9e9e9e');
      ell(ctx, sx, sy - 3, 40, 20, '#bdbdbd');
      ell(ctx, sx, sy - 4, 34, 17, env.snow > 0.5 ? '#e8f0f8' : '#5dade2', OUT, 1);
      if (env.snow < 0.5) for (let i = 0; i < 3; i++) { const r = ((t * 8 + i * 10) % 30); ell(ctx, sx, sy - 4, r, r * 0.5, null, `rgba(255,255,255,${0.5 - r / 60})`, 1); }
      rrect(ctx, sx - 4, sy - 30, 8, 26, 2, '#bdbdbd');
      ell(ctx, sx, sy - 30, 12, 5, '#9e9e9e');
      if (env.temp > 1) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + t; const ph = (t * 1.5 + i * 0.1) % 1; ell(ctx, sx + Math.cos(a) * ph * 12, sy - 34 - Math.sin(ph * Math.PI) * 14 + ph * 10, 1.4, 1.4, 'rgba(200,235,255,0.9)', null); }
      break;
    }
    case 'playground': {
      const x0 = p.x - 1.3, x1 = p.x + 1.3;
      tileTop(ctx, x0, p.y - 1.1, x1, p.y + 1.1, 0.3, '#e6c79c', null);
      for (const xx of [x0 + 0.3, x1 - 0.3]) for (const yy of [p.y - 0.6, p.y + 0.6]) { const a = P(xx, yy, 0), b = P(p.x - 0.0 + (xx - p.x) * 0.7, p.y, 52); line(ctx, a[0], a[1], b[0], b[1], '#e53935', 2.2); }
      const top1 = P(x0 + 0.4, p.y, 52), top2 = P(x1 - 0.4, p.y, 52);
      line(ctx, top1[0], top1[1], top2[0], top2[1], '#e53935', 2.6);
      for (const k of [0.3, 0.7]) { const base = P(x0 + 0.4 + (x1 - x0 - 0.8) * k, p.y, 52); const sw = Math.sin(t * 2 + k * 5) * 10; line(ctx, base[0], base[1], base[0] + sw * 0.6, base[1] + 32, '#555', 0.8); rrect(ctx, base[0] + sw * 0.6 - 5, base[1] + 31, 10, 3, 1, '#1e88e5'); }
      break;
    }
    case 'flowerbed': {
      ell(ctx, sx, sy, 26, 12, '#6d4c41');
      const s = season();
      const cols = s === 'winter' ? ['#4e6b4a'] : s === 'autumn' ? ['#d9822b', '#e8b33a', '#8e3b2b'] : ['#ef6aa0', '#ffd54f', '#ba68c8', '#ff8a65', '#fff'];
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = (i % 4) * 5 + 4; ell(ctx, sx + Math.cos(a) * r * 1.6, sy + Math.sin(a) * r * 0.6 - 3, 2.6, 2.3, cols[i % cols.length], OUT, 0.4); }
      break;
    }
  }
}
const hashSeed = (x) => hash(Math.floor(x * 10), 3);
