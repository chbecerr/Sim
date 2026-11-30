// Artwork for the Lucky Star Diner: fixtures, walls, the pylon sign and parked cars.
import { G } from '../config.js';
import { shade } from '../util.js';
import { P, OUT, poly, ell, rrect, line, box, tileTop, onLeft, onRight, onTop, text, drawVehicle } from '../draw.js';
import { DN } from './state.js';

const CHROME = '#cfd8dc', CHROME_D = '#90a4ae', RED = '#c62828', TEAL = '#4db6ac', CREAM = '#fff4dd';
const t = () => G.rt;

export function generic(ctx, f) { box(ctx, f.x0 + 0.05, f.y0 + 0.05, f.x1 - 0.05, f.y1 - 0.05, 0, f.h, '#9aa0a6'); }

// ---------------------------------------------------------------- kitchen
export function dryshelf(ctx, f) {
  const { x0, y0, x1, y1 } = f;
  for (let lv = 0; lv < 4; lv++) {
    box(ctx, x0 + 0.05, y0 + 0.1, x1 - 0.05, y1 - 0.2, lv * 16 + 2, 1.5, CHROME_D, { lw: 0.6 });
    for (let i = 0; i < 6; i++) box(ctx, x0 + 0.1 + i * 0.3, y0 + 0.2, x0 + 0.35 + i * 0.3, y1 - 0.3, lv * 16 + 3.5, 9 - (i % 3) * 2, ['#c8a06a', '#e57373', '#fff176', '#90caf9'][(i + lv) % 4], { lw: 0.5 });
  }
  for (const xx of [x0 + 0.05, x1 - 0.1]) box(ctx, xx, y0 + 0.1, xx + 0.05, y1 - 0.2, 0, 62, CHROME_D, { lw: 0.5 });
}
function steel(ctx, f, h, top = '#b0bec5') { box(ctx, f.x0 + 0.04, f.y0 + 0.05, f.x1 - 0.04, f.y1 - 0.08, 0, h, '#c3ccd2', { right: '#a7b2ba', top }); }
function hood(ctx, f) {
  box(ctx, f.x0, f.y0, f.x1, f.y0 + 0.75, 52, 14, '#b0bec5', { right: '#90a4ae', top: '#cfd8dc' });
  onLeft(ctx, f.x0, f.y0 + 0.75, 66, () => { ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 3; i < (f.x1 - f.x0) * 32; i += 5) ctx.fillRect(i, 3, 2, 8); });
}
function smoke(ctx, f, on) {
  if (!on) return;
  for (let i = 0; i < 4; i++) {
    const ph = (t() * 0.6 + i / 4) % 1;
    const [sx, sy] = P(f.x0 + 0.5 + i * (f.x1 - f.x0 - 1) / 3, f.y0 + 0.5, 32 + ph * 24);
    ell(ctx, sx + Math.sin(t() * 2 + i) * 3, sy, 4 + ph * 6, 3 + ph * 4, `rgba(240,240,240,${0.5 * (1 - ph)})`, null);
  }
}
export function grill(ctx, f) {
  steel(ctx, f, 28, '#3a3f45');
  onTop(ctx, f.x0 + 0.1, f.y0 + 0.15, 28.2, () => {
    const W = (f.x1 - f.x0 - 0.2) * 32;
    ctx.fillStyle = '#2b2f33'; ctx.fillRect(0, 0, W, 22);
    const n = DN.cooking.grill || 0;
    for (let i = 0; i < Math.min(6, n * 2); i++) { ctx.fillStyle = i % 2 ? '#e8c27a' : '#7b4a2a'; ctx.beginPath(); ctx.ellipse(10 + i * 14, 11, 6, 4, 0, 0, 7); ctx.fill(); }
  });
  onLeft(ctx, f.x0 + 0.04, f.y1 - 0.08, 28, () => { ctx.fillStyle = '#90a4ae'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(14 + i * 30, 10, 2.4, 0, 7); ctx.fill(); } });
  hood(ctx, f); smoke(ctx, f, DN.cooking.grill);
}
export function fryer(ctx, f) {
  steel(ctx, f, 28, '#78909c');
  onTop(ctx, f.x0 + 0.1, f.y0 + 0.15, 28.2, () => { for (let i = 0; i < 2; i++) { ctx.fillStyle = '#c9a227'; ctx.fillRect(4 + i * 30, 3, 22, 16); if (DN.cooking.fryer) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(8 + i * 30 + ((t() * 17 + k * 7) % 16), 7 + ((k * 5 + t() * 9) % 10), 1, 0, 7); ctx.fill(); } } } });
  hood(ctx, f); smoke(ctx, f, DN.cooking.fryer);
}
export function range(ctx, f) {
  steel(ctx, f, 28, '#37474f');
  for (let i = 0; i < 4; i++) { const [sx, sy] = P(f.x0 + 0.5 + (i % 2), f.y0 + 0.3 + Math.floor(i / 2) * 0.4, 28.5); ell(ctx, sx, sy, 6, 3, '#222', '#555', 0.8); if (DN.cooking.range && i < 2) { ell(ctx, sx, sy - 3, 6, 3, '#9e9e9e'); ell(ctx, sx, sy - 4, 4.5, 2, '#d84315', null); } }
  hood(ctx, f); smoke(ctx, f, DN.cooking.range);
}
export function oven(ctx, f) {
  box(ctx, f.x0 + 0.05, f.y0 + 0.05, f.x1 - 0.05, f.y1 - 0.1, 0, 44, '#b0bec5');
  onLeft(ctx, f.x0 + 0.05, f.y1 - 0.1, 40, () => rrect(ctx, 4, 8, 20, 14, 2, DN.cooking.oven ? '#ffab40' : '#455a64'));
}
export function prep(ctx, f) {
  steel(ctx, f, 28);
  const [sx, sy] = P(f.x0 + 0.6, f.y0 + 0.5, 28.5); rrect(ctx, sx - 6, sy - 3, 12, 5, 1, '#efebe9', OUT, 0.5);
  if (DN.dishes > 0) for (let i = 0; i < Math.min(8, DN.dishes); i++) { const [px, py] = P(f.x0 + 1.4, f.y0 + 0.5, 29 + i * 2.2); ell(ctx, px, py, 6, 2.4, '#fafafa', OUT, 0.5); }
}
export function dishsink(ctx, f) {
  steel(ctx, f, 28);
  tileTop(ctx, f.x0 + 0.2, f.y0 + 0.2, f.x1 - 0.3, f.y1 - 0.3, 28.3, '#78909c', OUT, 0.5);
  const [sx, sy] = P(f.x0 + 1, f.y0 + 0.2, 28); line(ctx, sx, sy, sx, sy - 14, '#90a4ae', 1.6); ell(ctx, sx + 3, sy - 14, 3, 1.4, '#90a4ae', null);
  if (DN.washing) for (let i = 0; i < 4; i++) ell(ctx, ...P(f.x0 + 0.5 + i * 0.3, f.y0 + 0.5, 30 + ((t() * 10 + i * 3) % 6)), 1.6, 1.6, 'rgba(255,255,255,0.8)', null);
}
export function dishwasher(ctx, f) { box(ctx, f.x0 + 0.05, f.y0 + 0.05, f.x1 - 0.05, f.y1 - 0.1, 0, 36, '#b0bec5'); onLeft(ctx, f.x0 + 0.05, f.y1 - 0.1, 36, () => { rrect(ctx, 4, 6, 20, 4, 1, '#546e7a'); ell(ctx, 22, 2, 1.4, 1.4, DN.washing ? '#69f0ae' : '#455a64', null); }); }
export function walkin(ctx, f) {
  box(ctx, f.x0, f.y0 + 0.05, f.x1, f.y1 - 0.05, 0, 62, '#cfd8dc');
  onLeft(ctx, f.x0, f.y1 - 0.05, 62, () => { rrect(ctx, 14, 10, 30, 52, 1, '#b0bec5', OUT, 0.8); text(ctx, 'WALK-IN', 29, 5, { size: 5, color: '#1565c0' }); rrect(ctx, 38, 34, 3, 8, 1, '#555', null); });
}
export function island(ctx, f) {
  steel(ctx, f, 28);
  for (let i = 0; i < 5; i++) { const [sx, sy] = P(f.x0 + 0.3 + i * 0.35, f.y0 + 0.5, 28.5); ell(ctx, sx, sy - 1, 3, 1.6, ['#e53935', '#43a047', '#fdd835', '#fb8c00', '#ffffff'][i], OUT, 0.4); }
}

// ---------------------------------------------------------------- back bar & counter
export function coffeebar(ctx, f) {
  box(ctx, f.x0 + 0.04, f.y0 + 0.1, f.x1 - 0.04, f.y1 - 0.05, 0, 30, '#6d4c41', { top: '#d7ccc8' });
  for (let i = 0; i < 2; i++) {
    const x = f.x0 + 0.5 + i;
    box(ctx, x - 0.3, f.y0 + 0.2, x + 0.3, f.y0 + 0.6, 30, 18, '#37474f');
    const [sx, sy] = P(x, f.y0 + 0.75, 30);
    ell(ctx, sx, sy - 4, 4.5, 4, i ? '#ff7043' : '#5d4037', OUT, 0.6);
    rrect(ctx, sx - 1, sy - 9, 2, 2, 0.5, '#222', null);
  }
  for (let i = 0; i < 4; i++) { const [sx, sy] = P(f.x0 + 0.2 + i * 0.12, f.y0 + 0.75, 30 + i * 3.2); rrect(ctx, sx - 2.5, sy - 3, 5, 3, 1, '#fff', OUT, 0.4); }
}
export function pass(ctx, f) {
  const { x0, y0, x1, y1 } = f;
  box(ctx, x0, y0 + 0.15, x1, y1 - 0.15, 0, 32, '#b0bec5', { right: '#90a4ae', top: '#eceff1' });
  // heat lamps
  box(ctx, x0, y0 + 0.3, x1, y1 - 0.3, 56, 6, '#455a64');
  for (let i = 0; i < x1 - x0; i++) { const [sx, sy] = P(x0 + i + 0.5, y0 + 0.5, 55); ell(ctx, sx, sy, 4, 1.5, '#ffcc80', null); }
  for (const xx of [x0 + 0.1, x1 - 0.1]) { const a = P(xx, y0 + 0.5, 32), b = P(xx, y0 + 0.5, 56); line(ctx, a[0], a[1], b[0], b[1], CHROME_D, 1.4); }
  // ticket rail
  onLeft(ctx, x0, y1 - 0.15, 32, () => { ctx.fillStyle = '#757575'; ctx.fillRect(0, 2, (x1 - x0) * 32, 1.5); for (let i = 0; i < Math.min(DN.tickets || 0, 12); i++) { ctx.fillStyle = '#fff'; ctx.fillRect(4 + i * 17, 3, 9, 11); ctx.fillStyle = '#e53935'; ctx.fillRect(4 + i * 17, 3, 9, 1.5); } });
  // plates up
  DN.pass.forEach((tk, i) => {
    const px = x0 + 0.5 + (i % 7);
    const [sx, sy] = P(px, y0 + 0.5, 33);
    ell(ctx, sx, sy, 7, 3, '#fafafa', OUT, 0.6);
    text(ctx, tk.items[0]?.[4] || '🍽️', sx, sy - 3, { size: 7 });
  });
}
export function piecase(ctx, f) {
  box(ctx, f.x0 + 0.04, f.y0 + 0.1, f.x1 - 0.04, f.y1 - 0.05, 0, 22, '#8d6e63', { top: '#d7ccc8' });
  box(ctx, f.x0 + 0.15, f.y0 + 0.2, f.x1 - 0.15, f.y1 - 0.15, 22, 16, 'rgba(200,230,255,0.28)', { right: 'rgba(200,230,255,0.35)', top: 'rgba(230,245,255,0.4)', stroke: 'rgba(60,80,100,0.6)' });
  const pies = DN.pies ?? 8;
  for (let i = 0; i < 2; i++) { const [sx, sy] = P(f.x0 + 0.55 + i * 0.9, f.y0 + 0.55, 25); ell(ctx, sx, sy, 9, 4, '#d4a056', OUT, 0.6); if (pies < (i + 1) * 4) poly(ctx, [[sx, sy], [sx + 9, sy - 1], [sx + 6, sy + 3]], '#8d6e63', null); ell(ctx, sx - 2, sy - 1, 3, 1.4, '#a5482f', null); }
  text(ctx, 'PIE', ...P(f.x0 + 1, f.y1 - 0.1, 44), { size: 6, color: RED, stroke: '#fff', lw: 2 });
}
export function soda(ctx, f) {
  box(ctx, f.x0 + 0.04, f.y0 + 0.1, f.x1 - 0.04, f.y1 - 0.05, 0, 28, '#eceff1', { top: '#cfd8dc' });
  box(ctx, f.x0 + 0.3, f.y0 + 0.2, f.x1 - 0.3, f.y0 + 0.6, 28, 16, RED);
  onLeft(ctx, f.x0 + 0.3, f.y0 + 0.6, 44, () => { text(ctx, 'SODA', 22, 5, { size: 5, color: '#fff' }); for (let i = 0; i < 4; i++) rrect(ctx, 4 + i * 10, 9, 4, 4, 1, '#cfd8dc', null); });
  const [sx, sy] = P(f.x1 - 0.4, f.y1 - 0.3, 28); rrect(ctx, sx - 3, sy - 10, 6, 10, 2, '#f8bbd0', OUT, 0.5); line(ctx, sx + 1, sy - 10, sx + 2, sy - 14, '#e53935', 1);
}
export function counter(ctx, f) {
  const { x0, y0, x1, y1 } = f;
  box(ctx, x0, y0 + 0.08, x1, y1 - 0.08, 0, 24, TEAL, { right: '#26a69a', top: '#eceff1' });
  onLeft(ctx, x0, y1 - 0.08, 24, () => { const W = (x1 - x0) * 32; ctx.fillStyle = CHROME; ctx.fillRect(0, 0, W, 3); ctx.fillRect(0, 20, W, 4); ctx.fillStyle = 'rgba(255,255,255,0.15)'; for (let i = 6; i < W; i += 16) ctx.fillRect(i, 5, 2, 14); });
  // place settings & food on the counter for each seated pair
  for (let x = x0; x < x1; x++) {
    const v = DN.counterView?.(x);
    if (!v) continue;
    const [sx, sy] = P(x + 0.5, y0 + 0.62, 24.5);
    if (v.food) { ell(ctx, sx, sy, 6, 2.6, '#fafafa', OUT, 0.5); text(ctx, v.food, sx, sy - 3, { size: 6 }); }
    else if (v.dirty) { ell(ctx, sx, sy, 6, 2.6, '#eeeeee', OUT, 0.5); ell(ctx, sx - 1, sy - 0.5, 2.5, 1, 'rgba(120,80,40,0.5)', null); }
    else if (v.menu) rrect(ctx, sx - 4, sy - 2, 8, 4, 0.5, RED, OUT, 0.4);
    if (v.coffee) { const [cx, cy] = P(x + 0.8, y0 + 0.5, 24.5); rrect(ctx, cx - 1.8, cy - 3.5, 3.6, 3.5, 1, '#fff', OUT, 0.4); }
  }
  // napkin dispensers & ketchup
  for (let x = x0 + 1; x < x1; x += 3) { const [sx, sy] = P(x, y0 + 0.4, 24.5); rrect(ctx, sx - 2.5, sy - 5, 5, 5, 0.8, CHROME_D, OUT, 0.4); rrect(ctx, sx + 4, sy - 6, 2.2, 6, 1, '#d32f2f', null); }
}
export function register(ctx, f) {
  box(ctx, f.x0 + 0.04, f.y0 + 0.08, f.x1 - 0.04, f.y1 - 0.08, 0, 24, TEAL, { right: '#26a69a', top: '#eceff1' });
  box(ctx, f.x0 + 0.2, f.y0 + 0.25, f.x1 - 0.2, f.y1 - 0.25, 24, 10, '#455a64');
  const [sx, sy] = P(f.x0 + 0.5, f.y0 + 0.5, 34); rrect(ctx, sx - 5, sy - 6, 10, 6, 1, '#69f0ae', OUT, 0.5);
  const [mx, my] = P(f.x0 + 0.85, f.y1 - 0.2, 24); ell(ctx, mx, my - 3, 3, 2.5, '#f8bbd0', OUT, 0.4);
}

// ---------------------------------------------------------------- dining room
export function restrooms(ctx, f) {
  const { x0, y0, x1, y1 } = f;
  const h = G.cutaway ? 26 : f.h;
  box(ctx, x0, y0, x1, y1, 0, h, '#ffe0b2', { right: '#ffcc80', top: '#6d4c41' });
  if (!G.cutaway) {
    onLeft(ctx, x0, y1, h, () => { const W = (x1 - x0) * 32; ctx.fillStyle = TEAL; ctx.fillRect(0, h - 10, W, 10); rrect(ctx, 20, 10, 48, 30, 2, '#fff', OUT, 0.6); text(ctx, 'GOOD FOOD', 44, 20, { size: 6, color: RED }); text(ctx, 'GOOD MOOD', 44, 30, { size: 6, color: TEAL }); });
    // doors on the west face (hidden from the camera), so mark them with signs on the corner
    const [sx, sy] = P(x0, y0 + 1.6, h - 16); rrect(ctx, sx - 10, sy - 6, 20, 10, 2, '#37474f'); text(ctx, '🚻', sx, sy - 1, { size: 7 });
  }
}
export function jukebox(ctx, f) {
  const { x0, y0, x1, y1 } = f;
  box(ctx, x0 + 0.15, y0 + 0.15, x1 - 0.15, y1 - 0.15, 0, 40, '#8d6e63');
  const [sx, sy] = P((x0 + x1) / 2, (y0 + y1) / 2, 40);
  const hue = (t() * 60) % 360;
  ctx.beginPath(); ctx.arc(sx, sy - 6, 11, Math.PI, 0); ctx.closePath(); ctx.fillStyle = `hsl(${hue},80%,60%)`; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(sx, sy - 6, 7, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#fff3c4'; ctx.fill();
  onLeft(ctx, x0 + 0.15, y1 - 0.15, 40, () => { for (let i = 0; i < 4; i++) { ctx.fillStyle = `hsl(${(hue + i * 60) % 360},80%,55%)`; ctx.fillRect(3 + i * 4.5, 6, 3, 30); } });
  if (DN.song && Math.floor(t() * 2) % 2) text(ctx, '♪', sx + 10, sy - 18 - (t() * 10 % 8), { size: 8, color: '#ffd54f', stroke: OUT, lw: 2 });
}
export function hoststand(ctx, f) {
  box(ctx, f.x0 + 0.2, f.y0 + 0.2, f.x1 - 0.2, f.y1 - 0.2, 0, 32, '#5d4037', { top: '#8d6e63' });
  const [sx, sy] = P(f.x0 + 0.5, f.y0 + 0.5, 32); rrect(ctx, sx - 5, sy - 3, 10, 5, 0.6, RED, OUT, 0.4);
  onLeft(ctx, f.x0 + 0.2, f.y1 - 0.2, 30, () => text(ctx, DN.hostOn ? 'PLEASE WAIT' : 'SEAT YOURSELF', 10, 8, { size: 2.6, color: '#fff' }));
}
export function bench(ctx, f) { box(ctx, f.x0 + 0.1, f.y0 + 0.05, f.x1 - 0.1, f.y1 - 0.05, 8, 6, '#b71c1c'); box(ctx, f.x1 - 0.3, f.y0 + 0.05, f.x1 - 0.1, f.y1 - 0.05, 14, 12, '#c62828'); }
export function gumball(ctx, f) {
  const [sx, sy] = P(f.x0 + 0.5, f.y0 + 0.5);
  line(ctx, sx, sy, sx, sy - 14, '#c62828', 3);
  ell(ctx, sx, sy - 22, 8, 8, 'rgba(220,240,255,0.6)', OUT, 0.8);
  for (let i = 0; i < 9; i++) ell(ctx, sx - 4 + (i % 3) * 4, sy - 25 + Math.floor(i / 3) * 3.5, 1.6, 1.6, ['#e53935', '#fdd835', '#43a047', '#1e88e5'][i % 4], null);
}
function tableTop(ctx, x0, y0, x1, y1, z, v) {
  if (!v) return;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const spots = [[cx - 0.22, cy - 0.2], [cx + 0.22, cy + 0.2], [cx - 0.22, cy + 0.2], [cx + 0.22, cy - 0.2]];
  for (let i = 0; i < Math.min(v.n, 4); i++) {
    const [sx, sy] = P(spots[i][0], spots[i][1], z);
    if (v.food) { ell(ctx, sx, sy, 5.5, 2.4, '#fafafa', OUT, 0.5); text(ctx, v.foods?.[i] || v.food, sx, sy - 2.6, { size: 5.5 }); }
    else if (v.dirty) { ell(ctx, sx, sy, 5.5, 2.4, '#eeeeee', OUT, 0.5); ell(ctx, sx, sy - 0.5, 2, 0.8, 'rgba(120,80,40,0.5)', null); }
    else if (v.menu) rrect(ctx, sx - 3.5, sy - 2, 7, 4, 0.5, RED, OUT, 0.4);
    else if (v.water) rrect(ctx, sx - 1.4, sy - 4, 2.8, 4, 0.8, 'rgba(180,220,255,0.8)', OUT, 0.4);
  }
  if (v.coffee) { const [sx, sy] = P(cx, cy, z); rrect(ctx, sx - 1.8, sy - 3.5, 3.6, 3.5, 1, '#fff', OUT, 0.4); }
  if (v.check) { const [sx, sy] = P(cx + 0.1, cy, z); rrect(ctx, sx - 2.5, sy - 1, 5, 2, 0.4, '#212121', null); }
  if (v.candle) { const [sx, sy] = P(cx, cy, z); rrect(ctx, sx - 1, sy - 6, 2, 6, 0.5, '#fff8e1', null); ell(ctx, sx, sy - 7.5, 1.2, 2, '#ffb300', null); }
}
export function table(ctx, f) {
  const { x0, y0, x1, y1 } = f;
  const [sx, sy] = P((x0 + x1) / 2, (y0 + y1) / 2);
  line(ctx, sx, sy, sx, sy - 20, CHROME_D, 2.4);
  ell(ctx, sx, sy, 6, 2.5, '#78909c', null);
  box(ctx, x0 + 0.08, y0 + 0.08, x1 - 0.08, y1 - 0.08, 20, 2.5, '#f5f5f5', { right: CHROME, left: CHROME, top: '#ffecb3' });
  tableTop(ctx, x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1, 23, DN.tableView?.(f));
}
export function booth(ctx, f) {
  const { x0, y0, x1, y1 } = f;
  const c = f.color || RED;
  // benches with tall backs on both sides
  for (const [bx0, bx1, backX] of [[x0 + 0.05, x0 + 0.85, x0 + 0.05], [x1 - 0.85, x1 - 0.05, x1 - 0.3]]) {
    box(ctx, bx0, y0 + 0.08, bx1, y1 - 0.02, 0, 14, shade(c, -0.25), { top: c });
    box(ctx, backX, y0 + 0.08, backX + 0.25, y1 - 0.02, 14, 22, c, { top: shade(c, 0.2) });
    onLeft(ctx, backX, y1 - 0.02, 36, () => { ctx.strokeStyle = 'rgba(0,0,0,0.2)'; for (let i = 3; i < 22; i += 5) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(8, i); ctx.stroke(); } });
  }
  // table
  const tx0 = x0 + 1.05, tx1 = x0 + 1.95;
  const [lx, ly] = P(x0 + 1.5, y0 + 1.6); line(ctx, lx, ly, lx, ly - 20, CHROME_D, 2.2);
  box(ctx, tx0, y0 + 0.2, tx1, y1 - 0.15, 20, 2.5, '#f5f5f5', { right: CHROME, left: CHROME, top: '#ffecb3' });
  tableTop(ctx, tx0 + 0.05, y0 + 0.3, tx1 - 0.05, y1 - 0.2, 23, DN.tableView?.(f));
  // napkin box + mini jukebox selector
  const [nx, ny] = P(x0 + 1.5, y0 + 0.35, 23); rrect(ctx, nx - 3, ny - 5, 6, 5, 1, CHROME_D, OUT, 0.4);
}

export function seat(ctx, p) {
  const s = p.s;
  const [sx, sy] = P(s.x, s.y);
  if (s.kind === 'stool') {
    ell(ctx, sx, sy, 5, 2.2, 'rgba(0,0,0,0.2)', null);
    ell(ctx, sx, sy - 0.5, 4, 1.8, CHROME_D, null);
    line(ctx, sx, sy, sx, sy - 13, CHROME, 2.2);
    ell(ctx, sx, sy - 14, 6.5, 3.2, RED, OUT, 1);
    ell(ctx, sx - 1.5, sy - 15, 2.5, 1, 'rgba(255,255,255,0.35)', null);
    return;
  }
  if (s.occupant && !s.occupant.dead) return;
  const back = P(s.x - s.fx * 0.2, s.y - s.fy * 0.2);
  const behind = s.fx + s.fy > 0;
  ell(ctx, sx, sy, 6, 2.4, 'rgba(0,0,0,0.18)', null);
  const bk = () => { rrect(ctx, back[0] - 5.5, back[1] - 26, 11, 12, 3, RED); line(ctx, back[0] - 4, back[1] - 14, back[0] - 4, back[1], CHROME_D, 1.2); line(ctx, back[0] + 4, back[1] - 14, back[0] + 4, back[1], CHROME_D, 1.2); };
  if (behind) bk();
  for (const dx of [-4, 4]) line(ctx, sx + dx, sy - 10, sx + dx, sy, CHROME_D, 1.2);
  ell(ctx, sx, sy - 11, 6.5, 3, RED, OUT, 1);
  if (!behind) bk();
}

// ---------------------------------------------------------------- walls
function glassRun(ctx, w, alongX, base = 12) {
  const { x0, y0, x1, y1 } = w;
  const cut = G.cutaway;
  if (alongX) { box(ctx, x0, y0 + 0.32, x1, y1 - 0.32, 0, base, '#b0bec5', { left: CHROME, top: '#eceff1' }); onLeft(ctx, x0, y1 - 0.32, base, () => { ctx.fillStyle = RED; ctx.fillRect(0, 4, (x1 - x0) * 32, 3); }); }
  else { box(ctx, x0 + 0.32, y0, x1 - 0.32, y1, 0, base, '#b0bec5', { right: CHROME, top: '#eceff1' }); onRight(ctx, x1 - 0.32, y1, base, () => { ctx.fillStyle = RED; ctx.fillRect(0, 4, (y1 - y0) * 32, 3); }); }
  if (cut) return;
  const gx0 = alongX ? x0 : x0 + 0.45, gx1 = alongX ? x1 : x1 - 0.45, gy0 = alongX ? y0 + 0.45 : y0, gy1 = alongX ? y1 - 0.45 : y1;
  box(ctx, gx0, gy0, gx1, gy1, base, w.h - base - 6, 'rgba(180,220,240,0.14)', { right: 'rgba(160,200,230,0.18)', top: CHROME, stroke: null });
  box(ctx, alongX ? x0 : x0 + 0.38, alongX ? y0 + 0.38 : y0, alongX ? x1 : x1 - 0.38, alongX ? y1 - 0.38 : y1, w.h - 6, 6, CHROME, { right: CHROME_D });
  if (alongX) for (let xx = Math.ceil(x0); xx <= x1; xx++) { const a = P(xx, gy1, base), b = P(xx, gy1, w.h - 6); line(ctx, a[0], a[1], b[0], b[1], CHROME_D, 1.8); }
  else for (let yy = Math.ceil(y0); yy <= y1; yy++) { const a = P(gx1, yy, base), b = P(gx1, yy, w.h - 6); line(ctx, a[0], a[1], b[0], b[1], CHROME_D, 1.8); }
}
export function frontWall(ctx, w) {
  glassRun(ctx, w, true);
  if (G.cutaway) return;
  onLeft(ctx, w.x0, w.y1 - 0.45, w.h - 6, () => {
    const W = (w.x1 - w.x0) * 32;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 12; i < W; i += 44) { ctx.beginPath(); ctx.moveTo(i, 4); ctx.lineTo(i + 8, 4); ctx.lineTo(i - 4, 30); ctx.lineTo(i - 12, 30); ctx.fill(); }
    if (w.x0 < 8) {
      const on = DN.lit > 0.3 && !G.outage && Math.sin(G.rt * 11) > -0.97;
      rrect(ctx, 30, 8, 44, 14, 6, 'rgba(20,20,30,0.6)', on ? '#ff4d6d' : '#552233', 1.5);
      text(ctx, DN.open ? 'OPEN' : 'CLOSED', 52, 15.5, { size: 8, color: on ? '#ff8fa3' : '#552233', weight: 900 });
      rrect(ctx, 150, 6, 90, 16, 3, 'rgba(255,255,255,0.75)', null);
      text(ctx, DN.hours24 ? 'OPEN 24 HOURS' : 'BREAKFAST ALL DAY', 195, 14.5, { size: 6.5, color: RED });
      if (G.festive) for (let i = 0; i < 26; i++) ell(ctx, 6 + i * 18, 2, 1.6, 1.6, ['#ff4d4d', '#ffd54f', '#4dd0e1', '#81c784'][(i + Math.floor(G.rt * 2)) % 4], null);
    }
  });
}
export function eastWall(ctx, w) { glassRun(ctx, w, false); }
export function frontDoor(ctx, w) {
  const { x0, y0, x1, y1 } = w;
  box(ctx, x0, y0 + 0.38, x1, y1 - 0.38, 0, 1.5, '#555');
  if (G.cutaway) return;
  const near = G.agents.some((a) => !a.hidden && Math.abs(a.y - 22.5) < 1.3 && a.x > x0 - 0.5 && a.x < x1 + 0.5);
  DN.doorOpen = Math.max(0, Math.min(1, DN.doorOpen + (near ? 0.15 : -0.08)));
  const o = DN.doorOpen;
  box(ctx, x0 + 0.05, y0 + 0.45, x0 + 0.95 - o * 0.6, y0 + 0.55, 0, 52, 'rgba(180,220,240,0.22)', { stroke: 'rgba(60,80,100,0.8)', right: 'rgba(160,200,230,0.3)', top: CHROME });
  box(ctx, x0 + 1.05 + o * 0.6, y0 + 0.45, x1 - 0.05, y0 + 0.55, 0, 52, 'rgba(180,220,240,0.22)', { stroke: 'rgba(60,80,100,0.8)', right: 'rgba(160,200,230,0.3)', top: CHROME });
  box(ctx, x0, y0 + 0.35, x1, y1 - 0.35, 52, 6, CHROME, { right: CHROME_D });
}
export function fascia(ctx, w) {
  const { x0, y0, x1, y1, z0 } = w;
  box(ctx, x0, y0, x1, y1, z0, 16, RED, { right: '#b71c1c', top: '#e0e0e0' });
  onLeft(ctx, x0, y1, z0 + 16, () => {
    const W = (x1 - x0) * 32;
    ctx.fillStyle = CHROME; ctx.fillRect(0, 0, W, 2.5); ctx.fillRect(0, 13.5, W, 2.5);
    const lit = (DN.lit > 0.3 || G.minute > 16 * 60 || G.minute < 8 * 60) && !G.outage;
    text(ctx, '★ LUCKY STAR DINER ★', W / 2, 8.4, { size: 10, color: lit ? '#fff7d6' : '#ffe0e0', weight: 900, stroke: lit ? '#ff6f00' : 'rgba(0,0,0,0.25)', lw: 2.4 });
  });
  onRight(ctx, x1, y1, z0 + 16, () => { const W = (y1 - y0) * 32; ctx.fillStyle = CHROME; ctx.fillRect(0, 0, W, 2.5); ctx.fillRect(0, 13.5, W, 2.5); });
}
export function backWall(ctx, w) {
  const { x0, y0, x1, y1 } = w;
  const h = G.cutaway ? 24 : w.h;
  box(ctx, x0, y0, x1, y1, 0, h, '#fafafa', { right: '#e0e0e0', top: '#8d6e63' });
  if (G.cutaway) return;
  onLeft(ctx, x0, y1, h, () => {
    const W = (x1 - x0) * 32;
    // white subway tile backsplash in the kitchen
    ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = 0.6;
    for (let y = 18; y < h; y += 6) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); for (let x = (y / 6) % 2 ? 0 : 6; x < W; x += 12) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 6); ctx.stroke(); } }
    ctx.fillStyle = TEAL; ctx.fillRect(0, h - 6, W, 6);
    if (!w.right) {
      rrect(ctx, 20, 4, 70, 12, 2, '#263238'); text(ctx, 'ORDER UP! 🔔', 55, 10.5, { size: 6, color: '#ffd54f' });
      rrect(ctx, 440, 6, 70, 22, 2, '#fff8e1', OUT, 0.6); text(ctx, 'EMPLOYEES MUST', 475, 13, { size: 4.5, color: '#333' }); text(ctx, 'WASH HANDS 🧼', 475, 21, { size: 4.5, color: '#333' });
    }
  });
}
export function backDoor(ctx, w) {
  const { x0, y0, x1, y1 } = w;
  const h = G.cutaway ? 24 : w.h;
  box(ctx, x0, y0, x1, y1, 0, h, '#fafafa', { right: '#e0e0e0', top: '#8d6e63' });
  const open = G.agents.some((a) => !a.hidden && Math.abs(a.y - 4.5) < 1.2 && Math.abs(a.x - 21.5) < 0.9);
  onLeft(ctx, x0 + 0.08, y1, Math.min(h, 52), () => rrect(ctx, 0, 0, 27, 52, 1, open ? '#263238' : '#78909c', OUT, 0.8));
}
export function westWall(ctx, w) {
  const { x0, y0, x1, y1 } = w;
  const h = G.cutaway ? 24 : w.h;
  box(ctx, x0, y0, x1, y1, 0, h, '#ffe0b2', { right: '#fff3e0', top: '#6d4c41' });
  if (G.cutaway) return;
  onRight(ctx, x1, y1, h, () => {
    const Wd = (y1 - y0) * 32;
    ctx.fillStyle = TEAL; ctx.fillRect(0, h - 22, Wd, 22);
    ctx.fillStyle = CHROME; ctx.fillRect(0, h - 24, Wd, 2);
    // menu board over the counter (u measured from the front corner)
    const mu = (23 - 12.3) * 32;
    rrect(ctx, mu - 90, 6, 180, 34, 3, '#263238');
    text(ctx, 'BREAKFAST · BURGERS · PIE', mu, 13, { size: 7, color: '#ffd54f' });
    text(ctx, 'Pancakes $11.95   Patty Melt $16.25   Apple Pie $7.50', mu, 24, { size: 4.6, color: '#fff', weight: 700 });
    text(ctx, `TODAY'S SPECIAL: ${DN.special || 'Meatloaf Dinner'}`, mu, 33, { size: 5, color: '#ff8a80' });
    // framed photos & clock
    for (let i = 0; i < 4; i++) { rrect(ctx, 30 + i * 40, 14, 28, 22, 1, '#5d4037'); rrect(ctx, 33 + i * 40, 17, 22, 16, 0.5, ['#90caf9', '#ffcc80', '#a5d6a7', '#ce93d8'][i], null); }
    const cx = Wd - 40, cy = 24;
    ell(ctx, cx, cy, 12, 12, '#fff', RED, 2);
    const m = G.minute, ha = ((m / 60) % 12) / 12 * Math.PI * 2 - Math.PI / 2, ma = (m % 60) / 60 * Math.PI * 2 - Math.PI / 2;
    line(ctx, cx, cy, cx + Math.cos(ha) * 6, cy + Math.sin(ha) * 6, '#222', 1.8);
    line(ctx, cx, cy, cx + Math.cos(ma) * 9, cy + Math.sin(ma) * 9, '#222', 1);
  });
}
export function halfWall(ctx, w) {
  const { x0, y0, x1, y1 } = w;
  const h = G.cutaway ? 20 : w.h;
  box(ctx, x0, y0 + 0.3, x1, y1 - 0.3, 0, h, '#fafafa', { right: '#e0e0e0', top: '#90a4ae' });
  if (!G.cutaway) onLeft(ctx, x0, y1 - 0.3, h, () => { ctx.fillStyle = TEAL; ctx.fillRect(0, h - 14, (x1 - x0) * 32, 14); if (w.sign) text(ctx, 'KITCHEN · STAFF ONLY', (x1 - x0) * 16, 8, { size: 5.5, color: RED }); });
}
export function kitchenDoor(ctx, w) {
  const { x0, y0, x1, y1 } = w;
  const open = G.agents.some((a) => !a.hidden && Math.abs(a.y - 9.5) < 1 && Math.abs(a.x - 19.5) < 0.8);
  box(ctx, x0, y0 + 0.35, x1, y1 - 0.35, (G.cutaway ? 20 : w.h) - 4, 4, '#90a4ae');
  if (!open) { box(ctx, x0 + 0.05, y0 + 0.45, x0 + 0.48, y0 + 0.55, 2, 34, '#b0bec5'); box(ctx, x0 + 0.52, y0 + 0.45, x1 - 0.05, y0 + 0.55, 2, 34, '#b0bec5'); for (const xx of [x0 + 0.26, x0 + 0.74]) { const [sx, sy] = P(xx, y0 + 0.55, 24); ell(ctx, sx, sy, 3, 3, 'rgba(180,220,255,0.7)', OUT, 0.5); } }
}

// ---------------------------------------------------------------- outside
export function pylon(ctx, p) {
  const [sx, sy] = P(p.x, p.y);
  ell(ctx, sx, sy, 8, 3.5, 'rgba(0,0,0,0.25)', null);
  rrect(ctx, sx - 3, sy - 120, 6, 120, 2, CHROME_D);
  const lit = (G.minute > 16 * 60 || G.minute < 8 * 60 || DN.lit < 0.5) && !G.outage;
  const flick = lit && Math.sin(G.rt * 9) > -0.9;
  rrect(ctx, sx - 34, sy - 178, 68, 52, 10, RED, '#fff', 2);
  text(ctx, 'LUCKY', sx, sy - 165, { size: 11, color: flick ? '#fffde7' : '#ffcdd2', weight: 900, stroke: flick ? '#ff6f00' : null, lw: 2 });
  text(ctx, 'STAR', sx, sy - 152, { size: 11, color: flick ? '#fffde7' : '#ffcdd2', weight: 900, stroke: flick ? '#ff6f00' : null, lw: 2 });
  text(ctx, 'DINER', sx, sy - 139, { size: 7, color: '#fff' });
  // star with chasing bulbs
  const cx = sx, cy = sy - 194;
  const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 7 : 16; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  poly(ctx, pts, lit ? '#ffd54f' : '#e0b84d', OUT, 1);
  if (lit) for (let i = 0; i < 12; i++) { const on = (i + Math.floor(G.rt * 6)) % 3 === 0; const [bx, by] = [sx - 32 + (i % 6) * 12.8, i < 6 ? sy - 178 : sy - 126]; ell(ctx, bx, by, 1.6, 1.6, on ? '#fff59d' : '#8d6e63', null); }
  rrect(ctx, sx - 30, sy - 118, 60, 14, 2, '#fff');
  text(ctx, DN.open ? (DN.hours24 ? 'OPEN 24 HRS' : 'OPEN') : 'CLOSED', sx, sy - 111, { size: 6.5, color: DN.open ? '#2e7d32' : RED });
}
export function parkedCar(ctx, p) {
  drawVehicle(ctx, { kind: 'car', x: p.x, y: p.y, len: 1.9, wid: 0.92, h: 30, dir: p.dir, color: p.color, speed: 0, state: 'parked' }, G.minute < 6 * 60 || G.minute > 18 * 60);
}
