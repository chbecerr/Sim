// Tile grid, fixtures, walkability and path finding.
import { MAP_W, MAP_H, L } from './config.js';
import { CATS } from './data.js';
import { rnd, pick } from './util.js';

// walk codes: 0 blocked, 1 public, 2 staff only
export const walk = new Uint8Array(MAP_W * MAP_H);
export const floor = new Array(MAP_W * MAP_H).fill('concrete');
const idx = (x, y) => y * MAP_W + x;
export const inMap = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;

export function floorAt(x, y) {
  if (inMap(x, y)) return floor[idx(x, y)];
  if (y >= L.walkN[0] && y <= L.walkN[1]) return 'sidewalk';
  if (y >= L.parkN && y <= L.parkS) return (x >= L.cross[0] && x <= L.cross[1]) ? 'crosswalk' : 'road' + (y - L.parkN);
  if (y >= L.walkS[0] && y <= L.walkS[1]) return 'sidewalk';
  if (y > L.walkS[1]) return (y === 34 || y === 40) ? 'path' : 'grass';
  if (y === 0) return 'none';
  if (y <= L.alley[1]) return 'alley';
  return 'lot';
}

export const fixtures = [];
export const props = [];      // outdoor/static decorative items
export const spots = {};      // category -> [{x,y,fx,fy,fix}]
export const staffSpots = {}; // named staff locations
for (const k in CATS) spots[k] = [];

function setRect(x0, y0, x1, y1, f, w) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!inMap(x, y)) continue;
    if (f) floor[idx(x, y)] = f;
    if (w !== undefined) walk[idx(x, y)] = w;
  }
}

function addFixture(type, x0, y0, w, h, opts = {}) {
  const f = { type, x0, y0, x1: x0 + w, y1: y0 + h, h: opts.h || 30, ...opts, stockKey: opts.cat };
  fixtures.push(f);
  if (!opts.walkable) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) walk[idx(x, y)] = 0;
  return f;
}

function addSpot(cat, tx, ty, fx, fy, fix) {
  spots[cat].push({ x: tx + 0.5, y: ty + 0.5, fx, fy, fix });
}

export function buildWorld(opts = {}) {
  const S = L.store;
  // --- base ground
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    floor[idx(x, y)] = floorAt(-1000, y) === 'lot' ? 'lot' : floorAt(-1000, y);
    walk[idx(x, y)] = 0;
  }
  // road & crosswalk rows inside map
  for (let y = L.parkN; y <= L.parkS; y++) for (let x = 0; x < MAP_W; x++)
    floor[idx(x, y)] = (x >= L.cross[0] && x <= L.cross[1]) ? 'crosswalk' : 'road' + (y - L.parkN);
  setRect(L.cross[0], L.parkN, L.cross[1], L.parkS, null, 1);
  setRect(0, L.walkN[0], MAP_W - 1, L.walkN[1], 'sidewalk', 1);
  setRect(0, L.walkS[0], MAP_W - 1, L.walkS[1], 'sidewalk', 1);
  setRect(0, L.park[0], MAP_W - 1, MAP_H - 1, 'grass', 1);
  setRect(0, 34, MAP_W - 1, 34, 'path', 1);
  setRect(0, 40, MAP_W - 1, 40, 'path', 1);
  setRect(12, 34, 12, 40, 'path', 1);
  setRect(36, 34, 36, 40, 'path', 1);
  setRect(0, 0, MAP_W - 1, 0, 'none', 0);
  setRect(0, L.alley[0], MAP_W - 1, L.alley[1], 'alley', 2);
  // plaza and passage
  setRect(L.plaza.x0, S.y0, L.plaza.x1, S.y1, 'plaza', 1);
  setRect(L.passageX, S.y0, L.passageX + 1, S.y1, 'passage', 2);
  setRect(L.cafe.x0, L.cafe.y0, MAP_W - 1, L.cafe.y1, 'roof', 0);

  if (opts.building) opts.building({ setRect, addFixture, addSpot, idx });
  else buildStore(S);
  buildOutdoorProps();
}

function buildStore(S) {
  // --- store shell
  setRect(S.x0, S.y0, S.x1, S.y1, 'wall', 0);
  setRect(S.x0 + 1, S.y0 + 1, S.x1 - 1, L.innerWallY - 1, 'backroom', 2);
  setRect(S.x0 + 1, L.innerWallY + 1, S.x1 - 1, S.y1 - 1, 'tile', 1);
  setRect(S.x0 + 1, L.innerWallY, S.x1 - 1, L.innerWallY, 'wall', 0);
  setRect(25, 10, 31, 21, 'wood', 1); // produce section
  for (const x of L.frontDoor) { floor[idx(x, S.y1)] = 'door'; walk[idx(x, S.y1)] = 1; }
  for (const x of L.loadDoor) { floor[idx(x, S.y0)] = 'dock'; walk[idx(x, S.y0)] = 2; }
  for (const x of L.staffDoor) { floor[idx(x, L.innerWallY)] = 'staffdoor'; walk[idx(x, L.innerWallY)] = 2; }
  // staff-only zones on the floor
  setRect(5, 9, 6, 9, 'tile', 2);
  setRect(5, 10, 5, 18, 'tile', 2);
  setRect(6, 10, 6, 10, 'tile', 2);
  for (const cx of [8, 11, 14]) setRect(cx, 18, cx, 19, 'tile', 2);
  setRect(15, 20, 19, 21, 'mat');
  for (const x of [15, 19]) for (const y of [20, 21]) floor[idx(x, y)] = 'tile';
  floor[idx(16, 21)] = floor[idx(17, 21)] = floor[idx(18, 21)] = 'mat';
  floor[idx(16, 20)] = floor[idx(17, 20)] = floor[idx(18, 20)] = 'tile';

  // --- back room
  addFixture('desk', 5, 5, 2, 1, { h: 22 });
  addFixture('lockers', 8, 5, 3, 1, { h: 50 });
  addFixture('coffee', 12, 5, 1, 1, { h: 40 });
  addFixture('breaktable', 14, 6, 2, 1, { h: 16 });
  addFixture('rack', 16, 5, 8, 1, { h: 72 });
  addFixture('walkin', 29, 5, 3, 2, { h: 62 });
  addFixture('baler', 31, 7, 1, 1, { h: 40 });
  staffSpots.office = { x: 6.0, y: 6.5, fx: 0, fy: -1 };
  staffSpots.lockers = [{ x: 9.5, y: 6.5, fx: 0, fy: -1 }, { x: 10.5, y: 6.5, fx: 0, fy: -1 }, { x: 8.5, y: 6.5, fx: 0, fy: -1 }];
  staffSpots.coffee = { x: 12.5, y: 6.5, fx: 0, fy: -1 };
  staffSpots.breakSeats = [{ x: 14.5, y: 5.5, fx: 0, fy: 1 }, { x: 15.5, y: 5.5, fx: 0, fy: 1 }, { x: 14.5, y: 7.4, fx: 0, fy: -1 }, { x: 15.5, y: 7.4, fx: 0, fy: -1 }];
  staffSpots.rack = [];
  for (let x = 16; x < 24; x++) staffSpots.rack.push({ x: x + 0.5, y: 6.5, fx: 0, fy: -1 });
  staffSpots.walkin = { x: 30.5, y: 7.5, fx: 0, fy: -1 };
  staffSpots.baler = { x: 30.5, y: 7.5, fx: 1, fy: 0 };
  staffSpots.staging = [{ x: 26.5, y: 6.4 }, { x: 27.5, y: 6.4 }, { x: 25.5, y: 6.6 }, { x: 27.0, y: 7.4 }];
  staffSpots.loadIn = { x: 26.5, y: 5.5 };
  staffSpots.truckRear = { x: 26.5, y: 3.4 };
  staffSpots.backExit = { x: 33.5, y: 23.6 };   // passage mouth on the sidewalk
  staffSpots.dumpster = { x: 28.9, y: 2.5, fx: 0, fy: -1 };

  // --- coolers along the inner wall
  const cooler = (cat, x0, x1, label) => {
    const f = addFixture('cooler', x0, 9, x1 - x0, 1, { h: 58, cat, label });
    for (let x = x0; x < x1; x++) addSpot(cat, x, 10, 0, -1, f);
  };
  cooler('dairy', 7, 13, 'DAIRY');
  cooler('drinks', 13, 21, 'DRINKS');
  cooler('frozen', 23, 28, 'FROZEN');
  cooler('beer', 28, 32, 'BEER & WINE');

  // --- deli + bakery counters against the west wall
  const deli = addFixture('deli', 6, 11, 1, 4, { h: 30, cat: 'deli' });
  for (let y = 11; y < 15; y++) addSpot('deli', 7, y, -1, 0, deli);
  const bakery = addFixture('bakery', 6, 15, 1, 4, { h: 30, cat: 'bakery' });
  for (let y = 15; y < 19; y++) addSpot('bakery', 7, y, -1, 0, bakery);
  staffSpots.deli = [];
  for (let y = 11; y < 15; y++) staffSpots.deli.push({ x: 5.5, y: y + 0.5, fx: 1, fy: 0 });
  staffSpots.bakery = [];
  for (let y = 15; y < 19; y++) staffSpots.bakery.push({ x: 5.5, y: y + 0.5, fx: 1, fy: 0 });
  addFixture('oven', 5, 19, 1, 1, { h: 44 });
  walk[idx(5, 19)] = 0;
  addFixture('atm', 5, 21, 1, 1, { h: 44 });
  staffSpots.atm = { x: 6.5, y: 21.5, fx: -1, fy: 0 };

  // --- shelving aisles
  const shelfCats = [[11, 'pantry', 'canned'], [14, 'breakfast', 'baking'], [17, 'snacks', 'candy'], [20, 'household', 'personal'], [23, 'pet', 'baby']];
  const endcap = { 11: 'snacks', 14: 'drinks', 17: 'candy', 20: 'household', 23: 'beer' };
  shelfCats.forEach(([x, cw, ce], i) => {
    const f = addFixture('shelf', x, 11, 1, 5, { h: 40, catW: cw, catE: ce, cat: ce, aisle: i + 1 });
    for (let y = 11; y < 16; y++) { addSpot(cw, x - 1, y, 1, 0, f); addSpot(ce, x + 1, y, -1, 0, f); }
    const e = addFixture('endcap', x, 16, 1, 1, { h: 30, cat: endcap[x], promo: true });
    addSpot(endcap[x], x, 17, 0, -1, e);
  });

  // --- produce
  const pr = addFixture('producewall', 31, 10, 1, 8, { h: 26, cat: 'veg' });
  for (let y = 10; y < 18; y++) addSpot('veg', 30, y, 1, 0, pr);
  const island = (cat, x0, y0, w, h, variant) => {
    const f = addFixture('island', x0, y0, w, h, { h: 20, cat, variant });
    return f;
  };
  island('fruit', 26, 11, 2, 1, 0);
  island('veg', 26, 13, 2, 1, 1);
  island('fruit', 26, 15, 2, 1, 2);
  island('fruit', 29, 12, 1, 1, 3);
  island('veg', 29, 14, 1, 1, 4);
  addFixture('seasonal', 29, 18, 2, 2, { h: 18, cat: 'veg', seasonal: true });
  addFixture('flowers', 14, 21, 2, 1, { h: 24, cat: 'flowers' });

  // --- checkouts
  for (const cx of [9, 12, 15]) addFixture('checkout', cx, 18, 1, 2, { h: 26, lane: (cx - 9) / 3 });
  for (const kx of [20, 22, 24]) addFixture('kiosk', kx, 19, 1, 1, { h: 34 });
  addFixture('baskets', 19, 21, 1, 1, { h: 20 });
  addFixture('carts', 26, 21, 3, 1, { h: 24 });
  staffSpots.cartPick = { x: 25.5, y: 21.5, fx: 1, fy: 0 };
  staffSpots.basketPick = { x: 18.6, y: 21.4, fx: 1, fy: 0 };
  staffSpots.guard = [{ x: 15.4, y: 20.6, fx: 0, fy: 1 }, { x: 19.6, y: 19.8, fx: -1, fy: 1 }, { x: 21.5, y: 17.5, fx: 0, fy: 1 }];

  // generic spots for islands/endcaps/flowers etc: any public neighbour
  for (const f of fixtures) {
    if (!['island', 'seasonal', 'flowers'].includes(f.type)) continue;
    for (let y = f.y0; y < f.y1; y++) for (let x = f.x0; x < f.x1; x++) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (inMap(nx, ny) && walk[idx(nx, ny)] === 1) addSpot(f.cat, nx, ny, -dx, -dy, f);
      }
    }
  }

}

function buildOutdoorProps() {
  // --- outdoor props (do not block walking unless noted)
  const P = (type, x, y, o = {}) => props.push({ type, x, y, ...o });
  // plaza
  P('tree', 1.5, 6.5, { big: true }); P('tree', 1.4, 12.5, { big: true }); P('tree', 1.6, 18.6, { big: true });
  P('bench', 2.6, 9.5, { rot: 1 }); P('bench', 2.6, 15.5, { rot: 1 });
  P('mural', 0.5, 4.2);
  // alley
  P('dumpster', 28.5, 1.5, { color: '#3d7a45' }); P('dumpster', 30.0, 1.5, { color: '#2f5f9e', recycle: true });
  P('pallets', 23.0, 1.5); P('crates', 32.5, 1.6);
  P('acunit', 12.5, 1.5); P('acunit', 15.0, 1.5);
  // near sidewalk
  for (const x of [2, 12, 28, 44]) P('lamp', x + 0.5, 25.72, { side: 1 });
  for (const x of [6, 18, 32]) P('lampS', x + 0.5, 30.28, { side: -1 });
  P('lampS', 44.5, 30.28, { side: -1 });
  P('tree', 6.5, 25.4, { pit: true }); P('tree', 33.6, 25.4, { pit: true });
  P('tree', 3.5, 32.2, { pit: true }); P('tree', 27.5, 32.2, { pit: true }); P('tree', 40.5, 32.2, { pit: true });
  P('bikerack', 9.0, 23.35); P('bikerack', 10.6, 23.35);
  P('newsbox', 12.4, 23.3, { color: '#c0392b' }); P('newsbox', 13.0, 23.3, { color: '#2e86de' });
  P('dogpost', 14.6, 23.3);
  P('aframe', 20.6, 23.45);
  P('bin', 19.4, 25.6); P('bin', 35.4, 25.6);
  P('hydrant', 24.6, 25.65);
  P('mailbox', 30.6, 23.35);
  P('meter', 4.5, 25.75); P('meter', 9.5, 25.75); P('meter', 27.5, 25.75); P('meter', 41.5, 25.75);
  P('busstopN', L.busStopN + 0.5, 25.65);
  P('cafetable', 36.5, 23.55); P('cafetable', 39.5, 23.55); P('cafetable', 42.5, 23.55); P('cafetable', 45.5, 23.55);
  P('planter', 34.3, 23.4); P('planter', 47.0, 23.4);
  P('tlight', 22.75, 25.7, { dir: -1 }); P('tlight', 19.25, 30.3, { dir: 1 });
  // far sidewalk
  P('shelter', 9.5, 31.45);
  P('kiosk', 15.0, 31.4);
  P('bench', 22.5, 32.25); P('bench', 33.5, 32.25);
  P('bin', 13.0, 30.35); P('bin', 37.5, 30.35);
  // park
  P('fountain', 23.0, 37.0);
  const treeSpots = [[3, 36], [7, 38], [5, 42.5], [9, 36.5], [16, 37.5], [18, 42.5], [28.5, 37], [31, 42], [40, 37], [44, 38], [45, 42.5], [2, 39], [26, 42.6], [8.5, 43.5], [33, 36.5], [39.5, 43]];
  for (const [x, y] of treeSpots) P('tree', x + rnd(-0.2, 0.2), y + rnd(-0.2, 0.2), { big: Math.random() < 0.6 });
  for (const [x, y] of [[6.5, 33.6], [17.5, 33.6], [29.5, 33.6], [41.5, 33.6]]) P('bench', x, y, { park: true });
  for (const [x, y] of [[20.5, 39.6], [26.5, 39.6]]) P('bench', x, y, { park: true });
  P('playground', 41.5, 37.2);
  for (const [x, y] of [[14.5, 36.2], [30.5, 38.8], [4.5, 34.2], [44.6, 34.2]]) P('lampP', x, y);
  P('flowerbed', 23, 33.6); P('flowerbed', 10.0, 38.3); P('flowerbed', 34.5, 38.6);
  // block some prop tiles
  for (const p of props) if (['tree', 'bench', 'fountain', 'shelter', 'kiosk', 'playground', 'flowerbed', 'cafetable'].includes(p.type)) {
    const tx = Math.floor(p.x), ty = Math.floor(p.y);
    if (p.type === 'fountain') { for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (inMap(x, y)) walk[idx(x, y)] = 0; }
    else if (p.type !== 'cafetable' && inMap(tx, ty) && ty !== 34 && ty !== 40) walk[idx(tx, ty)] = 0;
  }
}

export const inRoad = (y) => y >= L.parkN && y < L.parkS + 1;

export function isWalk(x, y, staff) {
  x = Math.floor(x); y = Math.floor(y);
  if (!inMap(x, y)) return false;
  const w = walk[idx(x, y)];
  return w === 1 || (staff && w === 2);
}

// ---------------------------------------------------------------- A* path
const N = MAP_W * MAP_H;
const gScore = new Float32Array(N), fScore = new Float32Array(N), came = new Int32Array(N);
const stamp = new Uint32Array(N), closed = new Uint32Array(N);
let curStamp = 1;
const heap = [];
function hpush(i) { heap.push(i); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (fScore[heap[p]] <= fScore[heap[c]]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } }
function hpop() {
  const top = heap[0], last = heap.pop();
  if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && fScore[heap[l]] < fScore[heap[m]]) m = l; if (r < heap.length && fScore[heap[r]] < fScore[heap[m]]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } }
  return top;
}
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

export function nearestWalk(x, y, staff) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (isWalk(tx, ty, staff)) return [tx, ty];
  for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (isWalk(tx + dx, ty + dy, staff)) return [tx + dx, ty + dy];
  }
  return [tx, ty];
}

export function findPath(sx, sy, tx, ty, staff = false) {
  const [ax, ay] = nearestWalk(sx, sy, staff);
  const [bx, by] = nearestWalk(tx, ty, staff);
  curStamp++;
  heap.length = 0;
  const s = idx(ax, ay), goal = idx(bx, by);
  const h = (i) => { const x = i % MAP_W, y = (i / MAP_W) | 0; const dx = Math.abs(x - bx), dy = Math.abs(y - by); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  stamp[s] = curStamp; gScore[s] = 0; fScore[s] = h(s); came[s] = -1; hpush(s);
  let found = false, iter = 0;
  while (heap.length && iter++ < 4000) {
    const c = hpop();
    if (c === goal) { found = true; break; }
    if (closed[c] === curStamp) continue;
    closed[c] = curStamp;
    const cx = c % MAP_W, cy = (c / MAP_W) | 0;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (!isWalk(nx, ny, staff)) continue;
      if (dx && dy && (!isWalk(cx + dx, cy, staff) || !isWalk(cx, cy + dy, staff))) continue;
      const n = idx(nx, ny);
      if (closed[n] === curStamp) continue;
      const g = gScore[c] + cost;
      if (stamp[n] !== curStamp || g < gScore[n]) {
        stamp[n] = curStamp; gScore[n] = g; fScore[n] = g + h(n); came[n] = c; hpush(n);
      }
    }
  }
  if (!found) return null;
  const pts = [];
  for (let c = goal; c !== -1; c = came[c]) pts.push([c % MAP_W + 0.5, ((c / MAP_W) | 0) + 0.5]);
  pts.reverse();
  return simplify(pts, staff);
}

function los(ax, ay, bx, by, staff) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.2);
  const px = -(by - ay) / (d || 1) * 0.3, py = (bx - ax) / (d || 1) * 0.3;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    if (!isWalk(x, y, staff) || !isWalk(x + px, y + py, staff) || !isWalk(x - px, y - py, staff)) return false;
  }
  return true;
}

function simplify(pts, staff) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !los(pts[i][0], pts[i][1], pts[j][0], pts[j][1], staff)) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}

export function randomPublicSpot() {
  for (let k = 0; k < 50; k++) {
    const x = 7 + Math.floor(Math.random() * 24), y = 10 + Math.floor(Math.random() * 11);
    if (isWalk(x, y, false)) return { x: x + 0.5, y: y + 0.5 };
  }
  return { x: 17.5, y: 17.5 };
}
export const spotFor = (cat) => pick(spots[cat]);
export { setRect, addFixture, addSpot, idx };
