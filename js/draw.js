// Drawing primitives plus cartoon people, animals and vehicles.
import { HW, HH, G } from './config.js';
import { shade, clamp } from './util.js';

export const OUT = '#2a2230';
export const P = (x, y, z = 0) => [(x - y) * HW, (x + y) * HH - z];

export function path(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
export function poly(ctx, pts, fill, stroke = OUT, lw = 1) {
  path(ctx, pts);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function ell(ctx, x, y, rx, ry, fill, stroke = OUT, lw = 1) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function rrect(ctx, x, y, w, h, r, fill, stroke = OUT, lw = 1) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function line(ctx, x0, y0, x1, y1, col, lw = 1, cap = 'round') {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = cap; ctx.stroke(); ctx.lineCap = 'butt';
}

// axis aligned iso box; visible faces are top, y=y1 (lower-left) and x=x1 (lower-right)
export function box(ctx, x0, y0, x1, y1, z0, h, col, o = {}) {
  const z1 = z0 + h;
  const st = o.stroke === undefined ? OUT : o.stroke;
  const lw = o.lw || 1;
  if (!o.noLeft) poly(ctx, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], o.left || col, st, lw);
  if (!o.noRight) poly(ctx, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], o.right || shade(col, -0.2), st, lw);
  if (!o.noTop) poly(ctx, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], o.top || shade(col, 0.18), st, lw);
}
export function tileTop(ctx, x0, y0, x1, y1, z, fill, stroke = null, lw = 1) {
  poly(ctx, [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], fill, stroke, lw);
}
// face-local transforms (u: px along the face, v: px downward from the top edge)
export function onLeft(ctx, x0, y, ztop, fn) { const [sx, sy] = P(x0, y, ztop); ctx.save(); ctx.transform(1, 0.5, 0, 1, sx, sy); fn(); ctx.restore(); }
export function onRight(ctx, x, y1, ztop, fn) { const [sx, sy] = P(x, y1, ztop); ctx.save(); ctx.transform(1, -0.5, 0, 1, sx, sy); fn(); ctx.restore(); }
export function onTop(ctx, x0, y0, z, fn) { const [sx, sy] = P(x0, y0, z); ctx.save(); ctx.transform(1, 0.5, -1, 0.5, sx, sy); fn(); ctx.restore(); }

export function text(ctx, str, x, y, o = {}) {
  ctx.font = `${o.weight || 800} ${o.size || 10}px ${o.font || 'Nunito, system-ui, sans-serif'}`;
  ctx.textAlign = o.align || 'center';
  ctx.textBaseline = o.base || 'middle';
  if (o.stroke) { ctx.lineWidth = o.lw || 3; ctx.strokeStyle = o.stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = o.color || '#fff';
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- people
const tNow = () => G.rt;

function drawHair(ctx, L, hy, r, front) {
  const hc = L.hair, st = L.hairStyle;
  if (st === 'bald') {
    if (!front) ell(ctx, 0, hy + 1.5, r * 0.95, r * 0.5, shade(hc, 0), null);
    return;
  }
  ctx.fillStyle = hc; ctx.strokeStyle = OUT; ctx.lineWidth = 1;
  if (st === 'afro') { ell(ctx, 0, hy - 1.5, r * 1.45, r * 1.3, hc); return; }
  if (!front) {
    ell(ctx, 0, hy - 0.5, r * 1.02, r * 1.0, hc);
    if (st === 'long' || st === 'pony') { rrect(ctx, -r * 0.85, hy, r * 1.7, r * (st === 'pony' ? 1.3 : 1.9), 3, hc); }
    if (st === 'bun') ell(ctx, 0, hy - r * 1.1, r * 0.5, r * 0.45, hc);
    if (st === 'curly') for (let i = -2; i <= 2; i++) ell(ctx, i * 2.4, hy - r * 0.7 + Math.abs(i) * 1.2, 2.4, 2.4, hc, null);
    return;
  }
  if (st === 'long' || st === 'bob') {
    const len = st === 'long' ? r * 2.0 : r * 1.15;
    rrect(ctx, -r * 1.05, hy - r * 0.3, r * 0.65, len, 2.5, hc);
    rrect(ctx, r * 0.4, hy - r * 0.3, r * 0.65, len, 2.5, hc);
  }
  if (st === 'pony') { rrect(ctx, r * 0.6, hy - r * 0.2, r * 0.6, r * 1.6, 2.5, hc); }
  // top cap of hair
  ctx.beginPath();
  ctx.arc(0, hy, r * 1.04, Math.PI * 1.02, Math.PI * 1.98);
  const fringe = st === 'buzz' ? 0.15 : st === 'spiky' ? 0.35 : 0.45;
  ctx.quadraticCurveTo(r * 0.3, hy - r * fringe, -r * 1.02, hy - r * 0.05);
  ctx.closePath(); ctx.fillStyle = hc; ctx.fill(); ctx.stroke();
  if (st === 'spiky') { poly(ctx, [[-r, hy - r * 0.5], [-r * 0.6, hy - r * 1.5], [-r * 0.2, hy - r * 0.9], [r * 0.2, hy - r * 1.6], [r * 0.5, hy - r * 0.9], [r * 0.95, hy - r * 1.35], [r, hy - r * 0.4]], hc); }
  if (st === 'bun') ell(ctx, 0, hy - r * 1.15, r * 0.5, r * 0.45, hc);
  if (st === 'curly') for (let i = -2; i <= 2; i++) ell(ctx, i * 2.3, hy - r * 0.75 + Math.abs(i) * 1.1, 2.3, 2.3, hc);
}

function drawHat(ctx, L, hy, r, front, fdir) {
  const h = L.hat, c = L.hatColor || '#c0392b';
  if (!h) return;
  if (h === 'cap') {
    ell(ctx, 0, hy - r * 0.35, r * 1.05, r * 0.75, c);
    if (front) ell(ctx, fdir * r * 0.7, hy - r * 0.1, r * 0.75, r * 0.28, shade(c, -0.25));
  } else if (h === 'beanie') {
    ctx.beginPath(); ctx.arc(0, hy - r * 0.15, r * 1.06, Math.PI, 0); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
    rrect(ctx, -r * 1.08, hy - r * 0.35, r * 2.16, r * 0.42, 1.5, shade(c, -0.2));
    ell(ctx, 0, hy - r * 1.25, r * 0.32, r * 0.32, shade(c, 0.4));
  } else if (h === 'hat') {
    ell(ctx, 0, hy - r * 0.45, r * 1.6, r * 0.38, c);
    rrect(ctx, -r * 0.85, hy - r * 1.45, r * 1.7, r * 1.05, 3, c);
    rrect(ctx, -r * 0.85, hy - r * 0.75, r * 1.7, r * 0.26, 0, shade(c, -0.35), null);
  } else if (h === 'scarf') {
    ctx.beginPath(); ctx.arc(0, hy, r * 1.12, Math.PI * 0.9, Math.PI * 2.1); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.stroke();
  } else if (h === 'paper') {
    poly(ctx, [[-r * 1.05, hy - r * 0.45], [r * 1.05, hy - r * 0.45], [r * 0.7, hy - r * 1.2], [-r * 0.7, hy - r * 1.2]], '#ffffff');
  } else if (h === 'toque') {
    rrect(ctx, -r * 0.8, hy - r * 1.35, r * 1.6, r * 0.95, 1, '#ffffff');
    ell(ctx, -r * 0.45, hy - r * 1.75, r * 0.6, r * 0.55, '#ffffff');
    ell(ctx, r * 0.45, hy - r * 1.75, r * 0.6, r * 0.55, '#ffffff');
    ell(ctx, 0, hy - r * 2.0, r * 0.65, r * 0.6, '#ffffff');
  }
}

export function personBounds(p) {
  const s = p.look.scale || 1;
  return { x0: p.x - 0.2, y0: p.y - 0.2, x1: p.x + 0.2, y1: p.y + 0.2, h: (p.umbrella && !p.indoor ? 62 : 46) * s };
}

export function drawPerson(ctx, p) {
  const L = p.look; const s = L.scale || 1;
  const [sx, sy] = P(p.x, p.y);
  const sdx = p.fx - p.fy, sdy = p.fx + p.fy;
  const front = sdy > -0.25;
  const flip = sdx < -0.05 ? -1 : 1;
  const anim = p.anim;
  const t = tNow();
  const sit = anim === 'sit' || (anim && anim.startsWith('sit'));
  const w = p.moving ? Math.sin(p.walkPhase) : 0;
  const bob = p.moving ? Math.abs(Math.cos(p.walkPhase)) * 1.0 : 0;
  ctx.save();
  ctx.translate(sx, sy);
  ell(ctx, 0, 0, 8 * s, 3.4 * s, 'rgba(20,15,30,0.22)', null);
  ctx.scale(s * flip, s);
  ctx.translate(0, -bob - (sit ? -1 : 0));
  const kid = s < 0.8;
  const r = kid ? 7.2 : 6.2;
  const hipY = sit ? -8 : -11;
  const shY = hipY - 13;
  const hy = shY - r + 0.5;
  const wide = L.wide || 1;
  const torsoCol = L.coat || L.shirt;
  const pants = L.pants;

  // office chair under a seated person
  if (p.chair && sit) {
    ell(ctx, 0, -0.5, 8, 2.6, '#2b2b33', null);
    line(ctx, 0, -1, 0, hipY + 2, '#444', 2);
    rrect(ctx, -7, hipY + 1, 14, 3.5, 2, p.chairColor || '#3a3f4b');
    if (front) { rrect(ctx, -11, hipY - 15, 12, 15, 3, p.chairColor || '#3a3f4b'); line(ctx, -5, hipY, -2, hipY + 2, '#333', 1.4); }
  }
  // umbrella stick behind
  const umb = p.umbrella && !p.indoor;
  // backpack (behind when facing camera)
  if (L.bag === 'backpack' && front) rrect(ctx, -6.5 * wide, shY + 1, 13 * wide, 11, 3, shade(L.bagColor, -0.2));
  if (L.guitar && !front) rrect(ctx, -7, shY - 2, 14, 18, 5, '#8b5a2b');

  // legs
  if (sit) {
    // thighs forward, shins down
    rrect(ctx, 2.5, hipY + 1, 3.4, -hipY - 2, 1.5, shade(pants, -0.12));
    rrect(ctx, 6.5, hipY + 1, 3.4, -hipY - 2, 1.5, pants);
    rrect(ctx, -3, hipY - 2.5, 12.5, 4.8, 2.2, pants);
    ell(ctx, 4.8, -0.9, 2.6, 1.4, L.shoes);
    ell(ctx, 8.8, -0.9, 2.6, 1.4, L.shoes);
  } else {
    const legs = [[-2.5 - w * 2.4, Math.max(0, w) * 1.5, shade(pants, -0.12)], [2.5 + w * 2.4, Math.max(0, -w) * 1.5, pants]];
    for (const [lx, lift, c] of legs) {
      const lc = L.skirt ? L.skin : c;
      rrect(ctx, lx - 2, hipY, 4, -hipY - lift - 1, 1.6, L.shorts ? L.skin : lc);
      if (L.shorts) rrect(ctx, lx - 2.2, hipY, 4.4, 5, 1.2, pants);
      ell(ctx, lx + 0.9, -1 - lift, 2.7, 1.5, L.shoes);
    }
    if (L.skirt) poly(ctx, [[-5 * wide, hipY - 3], [5 * wide, hipY - 3], [7 * wide, hipY + 5], [-7 * wide, hipY + 5]], pants);
  }

  // carried box behind body when facing away
  const carry = p.carry;
  if (carry && !front) drawCarry(ctx, carry, shY, t, false);

  // arms (back arm)
  const armSwing = p.moving ? -w * 3.2 : 0;
  const hands = armPose(p, anim, t, shY, armSwing);
  line(ctx, -6 * wide, shY + 2, hands[0][0], hands[0][1], OUT, 4.6);
  line(ctx, -6 * wide, shY + 2, hands[0][0], hands[0][1], shade(torsoCol, -0.15), 3.2);
  ell(ctx, hands[0][0], hands[0][1], 1.7, 1.7, L.skin);

  // torso
  const tBot = L.coat ? hipY + 3 : hipY + 1;
  rrect(ctx, -6.5 * wide, shY, 13 * wide, tBot - shY, [5, 5, 3, 3], torsoCol);
  if (L.coat && front) { line(ctx, 0, shY + 2, 0, tBot - 1, shade(torsoCol, -0.3), 1); ell(ctx, 1.6, shY + 5, 0.6, 0.6, shade(torsoCol, -0.4), null); ell(ctx, 1.6, shY + 9, 0.6, 0.6, shade(torsoCol, -0.4), null); }
  if (L.apron && front) { rrect(ctx, -4.8, shY + 3, 9.6, tBot - shY - 1, 2, L.apron); line(ctx, -3.5, shY + 3, -2, shY, L.apron, 1.3); line(ctx, 3.5, shY + 3, 2, shY, L.apron, 1.3); }
  if (L.tie && front) poly(ctx, [[-1, shY + 1], [1, shY + 1], [1.6, shY + 9], [0, shY + 11], [-1.6, shY + 9]], L.tie, OUT, 0.7);
  if (L.tag && front) rrect(ctx, 2, shY + 4, 3.6, 2.4, 0.6, '#ffffff', OUT, 0.6);
  if (L.badge && front) ell(ctx, -3, shY + 4.5, 1.6, 1.6, '#f6c90e', OUT, 0.6);
  if (L.scarf) { rrect(ctx, -5.5, shY - 1.2, 11, 3.6, 1.6, L.scarf); if (front) rrect(ctx, 1.5, shY + 1.5, 3, 6, 1, L.scarf); }
  if (L.bag === 'backpack' && !front) rrect(ctx, -6 * wide, shY + 1, 12 * wide, 11, 3, L.bagColor);
  if (L.bag === 'backpack' && front) { line(ctx, -4, shY + 0.5, -4.5, shY + 8, shade(L.bagColor, -0.3), 1.4); line(ctx, 4, shY + 0.5, 4.5, shY + 8, shade(L.bagColor, -0.3), 1.4); }
  if (L.bag === 'tote') { line(ctx, -5, shY + 1, 6.5, shY + 9, shade(L.bagColor, -0.3), 1); rrect(ctx, 5, shY + 8, 6, 7, 1.2, L.bagColor); }
  if (L.bag === 'handbag') rrect(ctx, -9.5, shY + 9, 5, 4.5, 1.5, L.bagColor);
  if (L.camera && front) rrect(ctx, -2.5, shY + 4, 5, 3.5, 0.8, '#222');
  if (L.parcel) rrect(ctx, -6, shY + 3, 12, 8, 1, '#c8a06a');

  // head
  rrect(ctx, -1.8, shY - 2.5, 3.6, 3, 1, shade(L.skin, -0.1), null);
  if (L.hairStyle === 'afro' || (!front && (L.hairStyle === 'long'))) drawHair(ctx, L, hy, r, front);
  ell(ctx, 0, hy, r, r * 1.02, L.skin);
  if (front) {
    const ex = clamp(Math.abs(sdx) * 1.2, 0, 1.4);
    ell(ctx, -2.1 + ex, hy + 0.3, 0.95, 1.15, OUT, null);
    ell(ctx, 2.3 + ex, hy + 0.3, 0.95, 1.15, OUT, null);
    ell(ctx, -3.6 + ex, hy + 2.4, 1.4, 0.8, 'rgba(240,110,120,0.35)', null);
    ell(ctx, 3.8 + ex, hy + 2.4, 1.4, 0.8, 'rgba(240,110,120,0.35)', null);
    const mood = p.mood ?? 70;
    ctx.beginPath();
    if (mood > 58) ctx.arc(0.2 + ex, hy + 2.3, 1.8, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (mood < 35) ctx.arc(0.2 + ex, hy + 4.6, 1.6, 1.2 * Math.PI, 1.8 * Math.PI);
    else { ctx.moveTo(-1.2 + ex, hy + 3.4); ctx.lineTo(1.6 + ex, hy + 3.4); }
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.9; ctx.stroke();
    if (L.beard === 'full') { ctx.beginPath(); ctx.arc(0, hy + 0.5, r * 0.98, 0.1 * Math.PI, 0.9 * Math.PI); ctx.quadraticCurveTo(0, hy + 2, r * 0.95, hy + 1.6); ctx.fillStyle = L.hair; ctx.fill(); }
    if (L.beard === 'stubble') { ctx.beginPath(); ctx.arc(0, hy + 0.5, r * 0.95, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fillStyle = 'rgba(40,30,30,0.18)'; ctx.fill(); }
    if (L.beard === 'mustache') rrect(ctx, -2 + ex, hy + 1.7, 4.4, 1.2, 0.6, L.hair, null);
    if (L.glasses) { ctx.strokeStyle = '#1b1b24'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(-2.1 + ex, hy + 0.3, 1.9, 0, 7); ctx.moveTo(4.2 + ex, hy + 0.3); ctx.arc(2.3 + ex, hy + 0.3, 1.9, 0, 7); ctx.moveTo(-0.2 + ex, hy); ctx.lineTo(0.4 + ex, hy); ctx.stroke(); }
  }
  if (L.hairStyle !== 'afro') drawHair(ctx, L, hy, r, front);
  drawHat(ctx, L, hy, r, front, 1);

  if (p.chair && sit && !front) rrect(ctx, -9, hipY - 15, 13, 15, 3, p.chairColor || '#3a3f4b');
  if (L.headset) { ctx.beginPath(); ctx.arc(0, hy - 1, r + 0.8, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = '#222'; ctx.lineWidth = 1.4; ctx.stroke(); ell(ctx, front ? -r : r * 0.6, hy, 1.6, 2.2, '#222', null); }
  if (L.lanyard && front) { line(ctx, -2.5, shY + 1, 0, shY + 7, L.lanyard, 1); line(ctx, 2.5, shY + 1, 0, shY + 7, L.lanyard, 1); rrect(ctx, -1.6, shY + 7, 3.2, 4, 0.6, '#fff', OUT, 0.5); }
  // carried things in front
  if (carry && front) drawCarry(ctx, carry, shY, t, true);
  if (L.guitar && front) { ell(ctx, -1, shY + 9, 6, 5, '#c9813a'); ell(ctx, -1, shY + 9, 1.6, 1.6, '#3a2010', null); line(ctx, 3, shY + 7, 11, shY - 2, '#5a3a1a', 2); }
  if (p.basket && !p.bags && !carry) drawBasket(ctx, hands[1][0], hands[1][1], p.cart?.length || 0);
  if (p.bags && p.phase !== 'shop' && !p.cartRef) { paperBag(ctx, hands[1][0] - 2, hands[1][1]); if (p.bags > 1) paperBag(ctx, hands[0][0] - 2, hands[0][1]); }
  if (p.cup) rrect(ctx, hands[1][0] - 1.5, hands[1][1] - 4, 3, 4, 0.8, '#ffffff');
  if (p.hotdog) rrect(ctx, hands[1][0] - 3, hands[1][1] - 2, 6, 2.2, 1, '#d9893a');
  if (p.paper) rrect(ctx, hands[1][0] - 2, hands[1][1] - 5, 4, 5, 0.5, '#eeeeee');
  if (L.cane) line(ctx, hands[1][0], hands[1][1], hands[1][0] + 2, 0, '#6b4a2b', 1.4);
  if (anim === 'mop' || anim === 'sweep' || carry?.mop || carry?.broom) {
    const sw = Math.sin(t * 6) * 3;
    line(ctx, hands[1][0], hands[1][1], 10 + sw, -1, '#8b6b4a', 1.6);
    if (anim === 'sweep' || carry?.broom) poly(ctx, [[7 + sw, -3], [13 + sw, -3], [14 + sw, 1], [6 + sw, 1]], '#d9b26a');
    else ell(ctx, 10 + sw, -0.5, 4.2, 1.6, '#cfd8dc');
    if (carry?.bucket) { rrect(ctx, -12, -6, 6, 6, 1, '#f6c90e'); }
  }
  if (anim === 'mist' && Math.sin(t * 5) > 0) { for (let i = 0; i < 5; i++) ell(ctx, hands[1][0] + 3 + i * 1.5, hands[1][1] - 1 + Math.sin(i * 2 + t * 10), 0.8, 0.8, 'rgba(180,220,255,0.8)', null); }
  if (anim === 'clipboard') rrect(ctx, hands[1][0] - 2, hands[1][1] - 5, 5, 6, 0.8, '#d9b26a');
  // front arm
  line(ctx, 6 * wide, shY + 2, hands[1][0], hands[1][1], OUT, 4.6);
  line(ctx, 6 * wide, shY + 2, hands[1][0], hands[1][1], shade(torsoCol, 0.05), 3.2);
  ell(ctx, hands[1][0], hands[1][1], 1.7, 1.7, L.skin);
  if (anim === 'wave' || (p.phone && !p.moving && anim === 'idle' && !p.staff)) {
    if (p.phone && anim !== 'wave') rrect(ctx, hands[1][0] - 1, hands[1][1] - 4, 2.4, 4, 0.6, '#222');
  }
  if (umb) {
    const c = p.umbrella;
    line(ctx, hands[1][0], hands[1][1], 1, hy - r - 9, '#333', 1.2);
    ctx.beginPath(); ctx.moveTo(-14, hy - r - 6); ctx.quadraticCurveTo(0, hy - r - 24, 15, hy - r - 6);
    for (let i = 0; i < 4; i++) { const x0 = 15 - i * 7.25; ctx.quadraticCurveTo(x0 - 3.6, hy - r - 9, x0 - 7.25, hy - r - 6); }
    ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = 1; ctx.stroke();
    line(ctx, 0, hy - r - 15, 0, hy - r - 18, '#333', 1.2);
  }
  ctx.restore();
}

function armPose(p, anim, t, shY, sw) {
  const back = [-7 - sw, shY + 12], fr = [7 + sw, shY + 12];
  switch (anim) {
    case 'reach': return [back, [9, shY - 4 + Math.sin(t * 4)]];
    case 'scan': case 'pay': case 'stock': case 'type': return [[-4 + Math.sin(t * 9) * 1.5, shY + 7], [9 + Math.sin(t * 7) * 2, shY + 6 + Math.cos(t * 8)]];
    case 'slice': case 'knead': case 'bake': return [[-3, shY + 8 + Math.sin(t * 10)], [9, shY + 7 + Math.sin(t * 10 + 1) * 1.5]];
    case 'browse': return [back, [8.5, shY + 4 + Math.sin(t * 2) * 1.5]];
    case 'mop': case 'sweep': return [[2, shY + 6], [6, shY + 9]];
    case 'mist': return [back, [10, shY + 4]];
    case 'clipboard': return [[-2, shY + 8], [5, shY + 8]];
    case 'talk': return [back, [8, shY + 5 + Math.sin(t * 6) * 2]];
    case 'wave': return [back, [8 + Math.sin(t * 10) * 2, shY - 9]];
    case 'guitar': return [[-4, shY + 8], [5, shY + 9 + Math.sin(t * 14)]];
    case 'sit': return [[-6, shY + 10], [6, shY + 10]];
    case 'sittype': return [[-3 + Math.sin(t * 11) * 1.2, shY + 7], [8 + Math.sin(t * 9) * 1.5, shY + 7 + Math.cos(t * 12)]];
    case 'sittalk': return [[-6, shY + 10], [8, shY + 6 + Math.sin(t * 5) * 2]];
    case 'sitphone': case 'phone': return [[-6, shY + 10], [4, shY - 5]];
    case 'siteat': return [[-6, shY + 10], [5 + Math.sin(t * 3) * 1, shY + 2 + Math.abs(Math.sin(t * 3)) * 6]];
    case 'sitread': return [[-2, shY + 8], [5, shY + 8]];
    case 'present': return [back, [11, shY - 4 + Math.sin(t * 2) * 2]];
    case 'drink': return [back, [4, shY + 1]];
  }
  if (p.carry) return [[-6, shY + 9], [6, shY + 9]];
  if (p.umbrella && !p.indoor) return [back, [3, shY + 4]];
  return [back, fr];
}

function drawCarry(ctx, c, shY, t, front) {
  if (c.mop || c.broom) return;
  if (c.pallet) {
    rrect(ctx, -9, shY + 1, 18, 13, 1, '#c8a06a'); rrect(ctx, -9, shY + 1, 18, 4, 1, c.color || '#888');
    text(ctx, '📦', 0, shY + 9, { size: 7 });
    return;
  }
  if (c.laptop) { rrect(ctx, -6, shY + 5, 12, 8, 1, '#9aa3ad'); return; }
  if (c.cup) { rrect(ctx, 5, shY + 7, 3.2, 4, 0.8, '#fff'); return; }
  if (c.cake) { rrect(ctx, -7, shY + 5, 14, 3, 1, '#ddd'); rrect(ctx, -5, shY - 1, 10, 6, 1.5, '#f8bbd0'); line(ctx, 0, shY - 1, 0, shY - 5, '#ffd54f', 1.2); return; }
  if (c.food) { rrect(ctx, 3, shY + 6, 6, 5, 1, c.food); return; }
  if (c.can) { rrect(ctx, 6, shY + 2, 3, 9, 1, '#4fc3f7'); line(ctx, 7.5, shY + 2, 7.5, shY - 3, '#81d4fa', 1.4); return; }
  if (c.vacuum) { rrect(ctx, 6, shY + 9, 6, 9, 2, '#d32f2f'); line(ctx, 8, shY + 9, 13, -1, '#555', 1.4); return; }
  if (c.flashlight) { rrect(ctx, 6, shY + 8, 6, 2.4, 1, '#333'); return; }
  if (c.papers) { rrect(ctx, 3, shY + 6, 7, 5, 0.5, '#fff'); return; }
  if (c.tray) { rrect(ctx, -8, shY + 6, 16, 3, 1, '#9e9e9e'); for (let i = -1; i <= 1; i++) ell(ctx, i * 4.5, shY + 4.5, 2.3, 1.6, '#d79b52'); return; }
  if (c.trash) { ell(ctx, 7, shY + 12, 4.5, 5.5, '#222'); return; }
  if (c.cardboard) { rrect(ctx, -7, shY + 2, 14, 12, 0.5, '#c8a06a'); return; }
  const big = c.big;
  rrect(ctx, -7, shY + (big ? 0 : 3), 14, big ? 13 : 10, 1, '#d4a76a');
  line(ctx, -7, shY + (big ? 4 : 6), 7, shY + (big ? 4 : 6), '#a07a40', 0.8);
  if (c.color) rrect(ctx, -3, shY + (big ? 6 : 7.5), 6, 3, 0.5, c.color, null);
}

function drawBasket(ctx, x, y, n) {
  rrect(ctx, x - 4.5, y - 1, 9, 6, 1.5, '#e53935');
  line(ctx, x - 3.5, y - 1, x, y - 5, '#b71c1c', 1); line(ctx, x + 3.5, y - 1, x, y - 5, '#b71c1c', 1);
  const cols = ['#ffcc00', '#4caf50', '#ff7043', '#42a5f5', '#ab47bc'];
  for (let i = 0; i < Math.min(n, 4); i++) ell(ctx, x - 3 + i * 2, y - 1.2, 1.4, 1.2, cols[i], null);
}
function paperBag(ctx, x, y) {
  rrect(ctx, x - 3.5, y - 2, 7, 9, 0.8, '#c9a26b');
  rrect(ctx, x - 1.5, y + 1.5, 3, 3, 0.5, '#2e9e5b', null);
  ell(ctx, x - 1, y - 2.5, 1.6, 1.2, '#7cb342', null);
}

export function drawCart(ctx, cx, cy, fx, fy, items) {
  const alongX = Math.abs(fx) >= Math.abs(fy);
  const hl = 0.28, hw = 0.18;
  const x0 = cx - (alongX ? hl : hw), x1 = cx + (alongX ? hl : hw), y0 = cy - (alongX ? hw : hl), y1 = cy + (alongX ? hw : hl);
  ell(ctx, ...P(cx, cy), 9, 4, 'rgba(20,15,30,0.18)', null);
  for (const [wx, wy] of [[x0 + 0.04, y1 - 0.02], [x1 - 0.04, y1 - 0.02], [x1 - 0.02, y0 + 0.04]]) ell(ctx, ...P(wx, wy, 1.6), 1.6, 1.6, '#333', null);
  const c = 'rgba(190,205,215,0.55)';
  // basket body
  box(ctx, x0, y0, x1, y1, 6, 12, '#b0bec5', { left: c, right: 'rgba(160,175,185,0.6)', top: 'rgba(90,100,110,0.35)', lw: 0.8 });
  // contents
  const cols = ['#ff7043', '#ffca28', '#66bb6a', '#42a5f5', '#ab47bc', '#ef5350', '#8d6e63', '#26c6da', '#d4e157', '#ec407a'];
  for (let i = 0; i < Math.min(items, 12); i++) {
    const u = (i % 3) / 2, v = Math.floor(i / 3) / 3;
    const [px, py] = P(x0 + 0.06 + (x1 - x0 - 0.12) * (alongX ? v : u), y0 + 0.06 + (y1 - y0 - 0.12) * (alongX ? u : v), 18 + Math.floor(i / 6) * 2);
    rrect(ctx, px - 2.4, py - 2.4, 4.8, 3.6, 1, cols[i % cols.length], OUT, 0.5);
  }
  // wire lines on faces
  ctx.strokeStyle = 'rgba(80,90,100,0.6)'; ctx.lineWidth = 0.6;
  for (let i = 1; i < 4; i++) { const xx = x0 + (x1 - x0) * i / 4; ctx.beginPath(); ctx.moveTo(...P(xx, y1, 6)); ctx.lineTo(...P(xx, y1, 18)); ctx.stroke(); }
  // handle
  const hx = alongX ? (fx > 0 ? x0 - 0.02 : x1 + 0.02) : cx, hy = alongX ? cy : (fy > 0 ? y0 - 0.02 : y1 + 0.02);
  const a = P(alongX ? hx : x0, alongX ? y0 : hy, 22), b = P(alongX ? hx : x1, alongX ? y1 : hy, 22);
  line(ctx, a[0], a[1], b[0], b[1], '#e53935', 2.4);
}

// ---------------------------------------------------------------- animals
export function drawDog(ctx, d) {
  const L = d.look;
  const sz = L.breed === 'small' ? 0.7 : L.breed === 'big' ? 1.15 : 0.9;
  const [sx, sy] = P(d.x, d.y);
  const flip = (d.fx - d.fy) < 0 ? -1 : 1;
  const t = G.rt;
  ctx.save(); ctx.translate(sx, sy);
  ell(ctx, 0, 0, 7 * sz, 2.8 * sz, 'rgba(20,15,30,0.2)', null);
  ctx.scale(flip * sz, sz);
  const c = L.color, dk = shade(c, -0.25);
  const sit = d.anim === 'sit';
  const w = d.moving ? Math.sin(d.walkPhase) : 0;
  // tail
  const wag = Math.sin(t * (sit ? 8 : 14)) * 3;
  line(ctx, -6, sit ? -5 : -9, -10, (sit ? -7 : -13) + wag * 0.4, OUT, 3.2);
  line(ctx, -6, sit ? -5 : -9, -10, (sit ? -7 : -13) + wag * 0.4, c, 2);
  if (sit) {
    ell(ctx, -1.5, -6, 6, 5, c);
    rrect(ctx, 1, -6, 2.6, 6, 1, dk); rrect(ctx, 3.5, -6, 2.6, 6, 1, c);
  } else {
    for (const [lx, ph] of [[-5, 0], [-3, Math.PI], [3, Math.PI], [5, 0]]) rrect(ctx, lx - 1.2 + Math.sin(d.walkPhase + ph) * 1.6 * (w !== 0), -6, 2.4, 6, 1, lx === -3 || lx === 3 ? dk : c);
    ell(ctx, 0, -8, 7.5, 4, c);
    if (L.spots) ell(ctx, -2, -9, 2.2, 1.6, dk, null);
  }
  const hx = 6.5, hyy = sit ? -13 : -12;
  ell(ctx, hx, hyy, 4, 3.6, c);
  ell(ctx, hx + 3.6, hyy + 1, 2.2, 1.8, shade(c, 0.15));
  ell(ctx, hx + 5.4, hyy + 0.4, 0.9, 0.8, OUT, null);
  ell(ctx, hx + 1.4, hyy - 0.8, 0.7, 0.8, OUT, null);
  ell(ctx, hx - 1.8, hyy - 1, 1.6, 3, dk);
  if (sit) { line(ctx, hx + 2, hyy + 3, 0, -2, '#d33', 1.2); }
  ctx.restore();
}

export function drawPigeon(ctx, c) {
  const [sx, sy] = P(c.x, c.y);
  ctx.save(); ctx.translate(sx, sy);
  if (c.z < 4) ell(ctx, 0, 0, 3, 1.3, 'rgba(0,0,0,0.2)', null);
  ctx.translate(0, -c.z); ctx.scale(c.fx < 0 ? -1 : 1, 1);
  const peck = c.state === 'peck' ? Math.max(0, Math.sin(c.walkPhase)) * 2 : 0;
  ell(ctx, 0, -3, 3.4, 2.2, c.tone, OUT, 0.7);
  ell(ctx, 2.6, -5 + peck, 1.6, 1.5, shade(c.tone, -0.2), OUT, 0.7);
  poly(ctx, [[4, -5 + peck], [5.4, -4.6 + peck], [4, -4.2 + peck]], '#e0a040', null);
  if (c.state === 'fly' || c.state === 'land') {
    const f = Math.sin(c.walkPhase) * 4;
    poly(ctx, [[-1, -4], [1, -4], [-1, -8 - f]], shade(c.tone, 0.2), OUT, 0.6);
  } else line(ctx, -0.5, -1, -0.5, 0, '#d86a5a', 0.6);
  ctx.restore();
}

export function drawCat(ctx, c) {
  const [sx, sy] = P(c.x, c.y);
  ctx.save(); ctx.translate(sx, sy);
  ell(ctx, 0, 0, 5, 2, 'rgba(0,0,0,0.25)', null);
  ctx.scale((c.fx - c.fy) < 0 ? -1 : 1, 1);
  const col = '#3a3a44';
  const tw = Math.sin(G.rt * 3) * 2;
  line(ctx, -4, -5, -8, -10 + tw, col, 1.8);
  if (c.moving) { ell(ctx, 0, -5, 5, 2.6, col); for (const lx of [-3, 3]) rrect(ctx, lx - 0.8 + Math.sin(c.walkPhase) * 1, -4, 1.6, 4, 0.6, col, null); }
  else { ell(ctx, -0.5, -4.5, 3.8, 4, col); }
  ell(ctx, 4, -7, 2.6, 2.4, col);
  poly(ctx, [[2.4, -8.5], [3, -11], [4, -9]], col, null); poly(ctx, [[4.5, -9], [5.5, -11.2], [6, -8.4]], col, null);
  ell(ctx, 4.6, -7.4, 0.6, 0.5, '#f6e05e', null); ell(ctx, 5.8, -7.4, 0.6, 0.5, '#f6e05e', null);
  ctx.restore();
}

// ---------------------------------------------------------------- vehicles
export function vehicleBounds(v) {
  return { x0: v.x - v.len / 2, x1: v.x + v.len / 2, y0: v.y - v.wid / 2, y1: v.y + v.wid / 2, h: v.h + 8 };
}

const GLASS = '#5d7f9e', GLASS_HI = '#a9c7e0';
function wheel(ctx, x, y, r = 4.6) {
  const [sx, sy] = P(x, y, r * 0.75);
  ell(ctx, sx, sy, r * 0.95, r * 0.95, '#22222a');
  ell(ctx, sx, sy, r * 0.42, r * 0.42, '#a0a6ad', null);
}

export function drawVehicle(ctx, v, night) {
  const x0 = v.x - v.len / 2, x1 = v.x + v.len / 2, y0 = v.y - v.wid / 2, y1 = v.y + v.wid / 2;
  const fwd = v.dir; // +1: front at x1 (visible face), -1: front at x0
  // shadow
  poly(ctx, [P(x0 - 0.05, y0 + 0.1), P(x1 + 0.1, y0 + 0.1), P(x1 + 0.1, y1 + 0.12), P(x0 - 0.05, y1 + 0.12)], 'rgba(15,10,25,0.28)', null);
  const k = v.kind;
  if (k === 'bike' || k === 'scooter') return drawBike(ctx, v);
  if (k === 'bus') return drawBus(ctx, v, x0, y0, x1, y1, night);
  if (k === 'truck' || k === 'garbage' || k === 'icecream' || k === 'plow') return drawTruck(ctx, v, x0, y0, x1, y1, night);
  const c = v.color;
  const h1 = k === 'suv' ? 16 : k === 'van' ? 26 : 13;
  // wheels on visible side
  const wi = v.len * 0.2;
  wheel(ctx, x0 + wi, y1); wheel(ctx, x1 - wi, y1);
  box(ctx, x0, y0, x1, y1, 3, h1, c, { lw: 1 });
  // cabin
  let cx0, cx1;
  if (k === 'van') { cx0 = fwd > 0 ? x1 - 0.55 : x0; cx1 = fwd > 0 ? x1 : x0 + 0.55; }
  else { const mid = v.x - fwd * 0.12; cx0 = mid - v.len * 0.26; cx1 = mid + v.len * 0.26; }
  const ch = k === 'van' ? 9 : 11;
  const cz = 3 + h1;
  if (k === 'van') {
    // windscreen strip on front
    const fx = fwd > 0 ? x1 : x0;
    if (fwd > 0) poly(ctx, [P(fx, y0 + 0.08, cz - 10), P(fx, y1 - 0.08, cz - 10), P(fx, y1 - 0.08, cz - 1), P(fx, y0 + 0.08, cz - 1)], GLASS, OUT, 0.8);
    onLeft(ctx, (fwd > 0 ? x1 - 0.5 : x0 + 0.05), y1, cz - 1, () => { rrect(ctx, 0, 0, 13, 9, 1.5, GLASS, OUT, 0.8); });
    if (v.logo) onLeft(ctx, x0 + 0.65, y1, cz - 3, () => text(ctx, v.logo, 22, 7, { size: 6, color: '#fff', stroke: '#0005', lw: 2 }));
  } else {
    const topC = shade(c, 0.12);
    poly(ctx, [P(cx0, y1 - 0.06, cz), P(cx1, y1 - 0.06, cz), P(cx1 - 0.08, y1 - 0.1, cz + ch), P(cx0 + 0.12, y1 - 0.1, cz + ch)], GLASS, OUT, 1);
    poly(ctx, [P(cx1, y0 + 0.06, cz), P(cx1, y1 - 0.06, cz), P(cx1 - 0.08, y1 - 0.1, cz + ch), P(cx1 - 0.08, y0 + 0.1, cz + ch)], fwd > 0 ? GLASS : shade(GLASS, -0.15), OUT, 1);
    poly(ctx, [P(cx0 + 0.12, y0 + 0.1, cz + ch), P(cx1 - 0.08, y0 + 0.1, cz + ch), P(cx1 - 0.08, y1 - 0.1, cz + ch), P(cx0 + 0.12, y1 - 0.1, cz + ch)], topC, OUT, 1);
    // pillar + glare
    const m = P((cx0 + cx1) / 2, y1 - 0.08, cz); const m2 = P((cx0 + cx1) / 2, y1 - 0.1, cz + ch);
    line(ctx, m[0], m[1], m2[0], m2[1], shade(c, -0.1), 1.6);
    const g1 = P(cx0 + 0.25, y1 - 0.07, cz + 2), g2 = P(cx0 + 0.42, y1 - 0.08, cz + ch - 2);
    line(ctx, g1[0], g1[1], g2[0], g2[1], GLASS_HI, 1.2);
  }
  // body stripe & details
  if (k === 'taxi') {
    const tp = P(v.x, v.y, cz + ch + 3);
    rrect(ctx, tp[0] - 6, tp[1] - 3, 12, 5, 1.5, '#222'); text(ctx, 'TAXI', tp[0], tp[1] - 0.5, { size: 4.2, color: night ? '#fff27a' : '#f6c90e' });
    onLeft(ctx, x0 + 0.1, y1, 11, () => { for (let i = 0; i < 9; i++) rrect(ctx, i * 6.5, 0, 3.2, 2.5, 0, i % 2 ? '#222' : '#f6c90e', null); });
  }
  if (k === 'police') {
    onLeft(ctx, x0 + 0.05, y1, 12, () => { rrect(ctx, 0, 1, v.len * 32 - 3, 4, 0, '#1e40af', null); text(ctx, 'POLICE', v.len * 16, 9, { size: 5, color: '#1e40af' }); });
    const tp = P(v.x - fwd * 0.1, v.y, cz + ch + 1.5);
    const on = Math.floor(G.rt * 6) % 2;
    rrect(ctx, tp[0] - 7, tp[1] - 2.5, 7, 3, 1, v.siren ? (on ? '#ff2b2b' : '#661111') : '#992222');
    rrect(ctx, tp[0], tp[1] - 2.5, 7, 3, 1, v.siren ? (on ? '#1144aa' : '#2b6bff') : '#223388');
  }
  // lights
  const fz = 7.5;
  if (fwd > 0) { // front visible on the x1 face
    for (const yy of [y0 + 0.18, y1 - 0.18]) { const p = P(x1, yy, fz); ell(ctx, p[0], p[1], 2, 1.4, night ? '#fffbe0' : '#f4f4d8', OUT, 0.6); }
    const g = P(x1, (y0 + y1) / 2, fz - 1.5); rrect(ctx, g[0] - 2.5, g[1] - 0.5, 5, 2.5, 0.5, '#555', null);
  } else {
    for (const yy of [y0 + 0.16, y1 - 0.16]) { const p = P(x1, yy, fz + 1); rrect(ctx, p[0] - 1.6, p[1] - 1.2, 3.2, 2.4, 0.6, (v.speed < 1 || night) ? '#ff3030' : '#b01818', OUT, 0.5); }
    const pl = P(x1, (y0 + y1) / 2, 5.5); rrect(ctx, pl[0] - 3, pl[1] - 1.2, 6, 2.6, 0.4, '#f4f4f4', OUT, 0.4);
  }
}

function drawBike(ctx, v) {
  const [sx, sy] = P(v.x, v.y);
  const dirS = v.dir > 0 ? 1 : -1;
  ctx.save(); ctx.translate(sx, sy);
  ell(ctx, 0, 0, 10, 3, 'rgba(0,0,0,0.2)', null);
  ctx.scale(dirS, 1);
  const spin = G.rt * v.speed;
  const wr = v.kind === 'scooter' ? 3.6 : 5;
  for (const wx of [-8, 8]) { ell(ctx, wx, -wr + wx * 0.25, wr, wr, null, '#222', 1.6); line(ctx, wx, -wr + wx * 0.25, wx + Math.cos(spin) * wr, -wr + wx * 0.25 + Math.sin(spin) * wr, '#777', 0.6); }
  const col = v.kind === 'scooter' ? '#d32f2f' : v.color;
  if (v.kind === 'scooter') { poly(ctx, [[-10, -6], [8, -2], [9, -8], [-6, -10]], col); rrect(ctx, -14, -20, 9, 9, 1, '#ffb300'); text(ctx, '🍔', -9.5, -15.5, { size: 5 }); }
  else { line(ctx, -8, -5 - 2, 0, -7, col, 1.6); line(ctx, 0, -7, 8, -3, col, 1.6); line(ctx, 0, -7, -2, -13, col, 1.6); line(ctx, 7, -4, 6, -13, col, 1.6); line(ctx, -8, -7, -2, -13, col, 1.6); }
  ctx.restore();
  // rider
  if (v.rider) {
    const rp = { x: v.x - 0.04 * v.dir, y: v.y - 0.02, fx: v.dir, fy: 0, look: { ...v.rider, scale: 0.95, hat: v.kind === 'bike' ? 'cap' : 'beanie', hatColor: v.kind === 'bike' ? '#2e86de' : '#d32f2f' }, anim: 'sit', moving: false, walkPhase: 0, mood: 70 };
    ctx.save(); ctx.translate(0, -8); drawPerson(ctx, rp); ctx.restore();
  }
}

function drawBus(ctx, v, x0, y0, x1, y1, night) {
  const c = v.color;
  wheel(ctx, x0 + 0.55, y1, 5.4); wheel(ctx, x1 - 0.7, y1, 5.4);
  box(ctx, x0, y0, x1, y1, 4, 46, '#f2f4f6', { right: '#d6dade', top: '#e8ebee' });
  // colour band and windows
  onLeft(ctx, x0, y1, 50, () => {
    const W = (x1 - x0) * 32;
    rrect(ctx, 0, 30, W, 8, 0, c, null);
    for (let i = 0; i < 6; i++) rrect(ctx, 8 + i * ((W - 20) / 6), 7, (W - 20) / 6 - 3, 14, 2, night ? '#ffe9a8' : GLASS, OUT, 0.8);
    const dx = v.dir > 0 ? W - 26 : 6;
    rrect(ctx, dx, 7, 14, 36, 1, v.state === 'dwell' ? '#333' : GLASS, OUT, 0.8);
    text(ctx, 'METRO TRANSIT', W / 2, 34, { size: 6, color: '#fff' });
  });
  onRight(ctx, x1, y1, 50, () => {
    const Wd = (y1 - y0) * 32;
    if (v.dir > 0) {
      rrect(ctx, 3, 4, Wd - 6, 6, 1, '#111'); text(ctx, `${v.route} CROSSTOWN`, Wd / 2, 7.2, { size: 4, color: '#ffb000' });
      rrect(ctx, 3, 12, Wd - 6, 16, 2, GLASS, OUT, 0.8);
      for (const xx of [6, Wd - 6]) ell(ctx, xx, 39, 2.3, 1.6, night ? '#fffbe0' : '#eee', OUT, 0.6);
    } else {
      rrect(ctx, 3, 8, Wd - 6, 12, 1.5, GLASS, OUT, 0.8);
      text(ctx, String(v.route), Wd / 2, 26, { size: 7, color: c });
      for (const xx of [5, Wd - 5]) rrect(ctx, xx - 2, 36, 4, 3, 1, '#ff3030', OUT, 0.5);
    }
  });
  const tp = P(v.x, v.y, 50);
  rrect(ctx, tp[0] - 10, tp[1] - 3, 20, 5, 2, '#cfd5da', OUT, 0.6);
}

function drawTruck(ctx, v, x0, y0, x1, y1, night) {
  const front = v.dir > 0 ? x1 : x0;
  const cabLen = 0.85;
  const cx0 = v.dir > 0 ? x1 - cabLen : x0, cx1 = v.dir > 0 ? x1 : x0 + cabLen;
  const bx0 = v.dir > 0 ? x0 : x0 + cabLen + 0.05, bx1 = v.dir > 0 ? x1 - cabLen - 0.05 : x1;
  wheel(ctx, cx0 + 0.4, y1, 5); wheel(ctx, bx1 - 0.45, y1, 5); wheel(ctx, bx1 - 0.95, y1, 5);
  if (v.kind === 'garbage') {
    box(ctx, bx0, y0, bx1, y1, 5, 38, '#3c8d4f');
    onLeft(ctx, bx0, y1, 43, () => { const W = (bx1 - bx0) * 32; text(ctx, 'CITY SANITATION', W / 2, 16, { size: 6, color: '#fff' }); rrect(ctx, 4, 24, W - 8, 3, 0, '#f6c90e', null); });
    // lift arm
    const lift = v.liftT ? Math.sin(Math.min(1, (v.liftT % 0.8) / 0.8) * Math.PI) : 0;
    const ap = P(bx0 - 0.05, (y0 + y1) / 2, 18 + lift * 24);
    rrect(ctx, ap[0] - 6, ap[1] - 6, 12, 10, 1, lift > 0.1 ? '#3d7a45' : '#555');
  } else if (v.kind === 'plow') {
    box(ctx, bx0, y0 + 0.05, bx1, y1 - 0.05, 5, 26, '#e67e22');
    onLeft(ctx, bx0, y1 - 0.05, 31, () => { const W = (bx1 - bx0) * 32; text(ctx, 'PUBLIC WORKS', W / 2, 10, { size: 5.5, color: '#fff' }); for (let i = 0; i < W; i += 10) rrect(ctx, i, 20, 5, 4, 0, '#222', null); });
    const fx = v.dir > 0 ? x1 + 0.12 : x0 - 0.12;
    box(ctx, Math.min(fx, fx + v.dir * 0.12), y0 - 0.2, Math.max(fx, fx + v.dir * 0.12), y1 + 0.2, 2, 12, '#f1c40f');
    const lp = P(v.x, v.y, 46); ell(ctx, lp[0], lp[1], 3, 2, Math.floor(G.rt * 5) % 2 ? '#ffb000' : '#7a4a00');
  } else if (v.kind === 'icecream') {
    box(ctx, bx0, y0, bx1, y1, 5, 34, '#fdf6e3');
    onLeft(ctx, bx0, y1, 39, () => { const W = (bx1 - bx0) * 32; text(ctx, '🍦 MR. FROSTY', W / 2, 12, { size: 7, color: '#e75480' }); for (let i = 0; i < 8; i++) rrect(ctx, i * W / 8, 26, W / 16, 6, 0, '#7ec8e3', null); });
  } else {
    box(ctx, bx0, y0, bx1, y1, 6, 44, v.color, { right: '#d0d0d0', top: '#e6e6e6' });
    onLeft(ctx, bx0, y1, 50, () => {
      const W = (bx1 - bx0) * 32;
      rrect(ctx, 0, 30, W, 7, 0, v.stripe || '#4caf50', null);
      text(ctx, v.logo || 'DELIVERY', W / 2, 16, { size: 7.5, color: v.stripe || '#333', weight: 900 });
      text(ctx, 'fresh · local · daily', W / 2, 25, { size: 4.5, color: '#666', weight: 700 });
    });
    if (v.dir < 0) onRight(ctx, x1, y1, 50, () => { const Wd = (y1 - y0) * 32; const open = v.unloading; rrect(ctx, 2, 3, Wd - 4, 38, 0.5, open ? '#3b3b3b' : '#cfcfcf', OUT, 0.8); if (!open) line(ctx, Wd / 2, 3, Wd / 2, 41, OUT, 0.8); });
  }
  // cab
  box(ctx, cx0, y0 + 0.02, cx1, y1 - 0.02, 5, 30, v.kind === 'garbage' ? '#2e6b3c' : v.kind === 'icecream' ? '#e75480' : v.kind === 'plow' ? '#d35400' : (v.stripe || '#3a6ea5'));
  const wz = 33;
  if (v.dir > 0) poly(ctx, [P(front, y0 + 0.1, wz - 12), P(front, y1 - 0.1, wz - 12), P(front, y1 - 0.1, wz), P(front, y0 + 0.1, wz)], GLASS, OUT, 0.8);
  onLeft(ctx, v.dir > 0 ? cx1 - 0.45 : cx0 + 0.05, y1 - 0.02, wz, () => rrect(ctx, 0, 0, 12, 10, 1.5, GLASS, OUT, 0.8));
  if (v.dir > 0) for (const yy of [y0 + 0.18, y1 - 0.18]) { const p = P(front, yy, 10); ell(ctx, p[0], p[1], 2, 1.4, night ? '#fffbe0' : '#eee', OUT, 0.6); }
  else for (const yy of [y0 + 0.15, y1 - 0.15]) { const p = P(x1, yy, 10); rrect(ctx, p[0] - 1.5, p[1] - 1, 3, 2.2, 0.5, '#ff3030', OUT, 0.5); }
  if (v.hold && v.kind !== 'garbage' && Math.floor(G.rt * 2) % 2) { const p = P(x1, y1 - 0.15, 14); ell(ctx, p[0], p[1], 1.6, 1.6, '#ffb000', null); }
}
