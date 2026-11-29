// Lucky Star Diner floor plan, built into the shared street world.
// The building sits on x 4..24, y 4..22 (walls on those lines); a small lot fills x 25..32.
import { fixtures, props, walk, floor, staffSpots } from '../world.js';
import { MAP_W } from '../config.js';
import { rnd } from '../util.js';
import * as A from './art.js';

export const B = { x0: 4, y0: 4, x1: 24, y1: 22 };
export const tables = [];
export const seats = [];
export const DS = {};          // named spots
export const STATIONS = {};    // kitchen stations -> stand spots

const idx = (x, y) => y * MAP_W + x;
function rect(x0, y0, x1, y1, f, w) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (f) floor[idx(x, y)] = f; if (w !== undefined) walk[idx(x, y)] = w; }
}
function fix(type, x0, y0, w, h, o = {}) {
  const f = { type, x0, y0, x1: x0 + w, y1: y0 + h, h: o.h ?? 30, draw: A[type] || A.generic, ...o };
  fixtures.push(f);
  if (!o.walkable) rect(x0, y0, x0 + w - 1, y0 + h - 1, null, 0);
  return f;
}
function seat(x, y, fx, fy, kind = 'chair') {
  const s = { x, y, fx, fy, kind, occupant: null };
  seats.push(s);
  if (kind !== 'bench') props.push({ type: 'seat', x, y, s, draw: A.seat, b: { x0: x - 0.22, x1: x + 0.18, y0: y - 0.24, y1: y + 0.14, h: 30 } });
  return s;
}
function table(name, kind, cap, list, serve, fixRef) {
  const t = { id: tables.length, name, kind, cap, seats: list, serve, fix: fixRef, party: null, dirty: 0, x: list.reduce((s, q) => s + q.x, 0) / list.length, y: list.reduce((s, q) => s + q.y, 0) / list.length };
  tables.push(t);
  for (const s of list) s.table = t;
  return t;
}

export function buildDiner({ setRect }) {
  tables.length = 0; seats.length = 0;
  // ---- floors
  rect(B.x0, B.y0, B.x1, B.y1, 'wall', 0);
  rect(5, 5, 23, 8, 'quarry', 2);
  rect(5, 9, 23, 9, 'wall', 0);
  rect(5, 10, 18, 10, 'checker', 2);
  rect(19, 10, 19, 10, 'checker', 1);
  rect(5, 11, 23, 21, 'checker', 1);
  rect(18, 11, 18, 11, 'checker', 2);
  rect(19, 9, 19, 9, 'quarry', 2);            // kitchen swing door
  rect(21, 4, 21, 4, 'dock', 2);              // back door to the alley
  rect(20, 22, 21, 22, 'door', 1);            // front door
  rect(25, 4, 32, 22, 'parking', 1);

  // ---- kitchen
  fix('dryshelf', 5, 5, 2, 1, { h: 62 });
  fix('grill', 7, 5, 3, 1, { h: 30, bh: 70 });
  fix('fryer', 10, 5, 2, 1, { h: 30, bh: 70 });
  fix('range', 12, 5, 2, 1, { h: 30, bh: 70 });
  fix('oven', 14, 5, 1, 1, { h: 44 });
  fix('prep', 16, 5, 2, 1, { h: 28 });
  fix('dishsink', 18, 5, 2, 1, { h: 28 });
  fix('dishwasher', 20, 5, 1, 1, { h: 36 });
  fix('walkin', 22, 5, 2, 2, { h: 62 });
  fix('island', 15, 7, 2, 1, { h: 28 });
  STATIONS.grill = [7.5, 8.5, 9.5].map((x) => ({ x, y: 6.4, fx: 0, fy: -1 }));
  STATIONS.fryer = [10.5, 11.5].map((x) => ({ x, y: 6.4, fx: 0, fy: -1 }));
  STATIONS.range = [12.5, 13.5].map((x) => ({ x, y: 6.4, fx: 0, fy: -1 }));
  STATIONS.oven = [{ x: 14.5, y: 6.4, fx: 0, fy: -1 }];
  STATIONS.prep = [{ x: 15.5, y: 8.4, fx: 0, fy: -1 }, { x: 16.5, y: 8.4, fx: 0, fy: -1 }];
  STATIONS.pie = [{ x: 14.5, y: 10.4, fx: 0, fy: -1 }];
  STATIONS.soda = [{ x: 16.5, y: 10.4, fx: 0, fy: -1 }];
  DS.passDrop = [8.5, 9.5, 10.5, 11.5, 12.5, 13.5].map((x) => ({ x, y: 8.45, fx: 0, fy: 1 }));
  DS.passPick = [8.5, 9.5, 10.5, 11.5, 12.5, 13.5].map((x) => ({ x, y: 10.4, fx: 0, fy: -1 }));
  DS.dishDrop = { x: 17.5, y: 6.4, fx: 0, fy: -1 };
  DS.sink = [{ x: 18.5, y: 6.4, fx: 0, fy: -1 }, { x: 19.5, y: 6.4, fx: 0, fy: -1 }];
  DS.walkin = { x: 22.5, y: 7.4, fx: 0, fy: -1 };
  DS.backDoor = { x: 21.5, y: 5.5 };
  DS.coffee = { x: 5.6, y: 10.4, fx: 0, fy: -1 };
  DS.register = { x: 17.5, y: 10.4, fx: 0, fy: 1 };
  DS.registerGuest = { x: 17.5, y: 12.35, fx: 0, fy: -1 };
  // ---- back bar & pass
  fix('coffeebar', 5, 9, 2, 1, { h: 32 });
  fix('pass', 7, 9, 7, 1, { h: 34, bh: 64 });
  fix('piecase', 14, 9, 2, 1, { h: 40 });
  fix('soda', 16, 9, 2, 1, { h: 36 });
  // ---- counter & stools
  fix('counter', 5, 11, 12, 1, { h: 26 });
  fix('register', 17, 11, 1, 1, { h: 34 });
  const stools = [];
  for (let x = 5; x < 17; x++) stools.push(seat(x + 0.5, 12.3, 0, -1, 'stool'));
  for (let i = 0; i < 6; i++) {
    const a = stools[i * 2], b = stools[i * 2 + 1];
    table(`Counter ${i * 2 + 1}–${i * 2 + 2}`, 'counter', 2, [a, b], { x: a.x + 0.5, y: 10.4, fx: 0, fy: 1 });
  }
  // ---- restrooms, jukebox, host stand, waiting bench
  fix('restrooms', 20, 10, 4, 4, { h: 72 });
  DS.restroom = [{ x: 19.5, y: 11.5, fx: 1, fy: 0 }, { x: 19.5, y: 12.7, fx: 1, fy: 0 }];
  fix('jukebox', 23, 14, 1, 1, { h: 52 });
  DS.jukebox = { x: 22.4, y: 14.5, fx: 1, fy: 0 };
  fix('hoststand', 19, 20, 1, 1, { h: 34 });
  DS.host = { x: 19.5, y: 19.45, fx: 0.5, fy: 1 };
  fix('bench', 23, 18, 1, 2, { h: 20 });
  DS.wait = [{ x: 22.55, y: 18.5, fx: 1, fy: 0 }, { x: 22.55, y: 19.5, fx: 1, fy: 0 }, { x: 21.4, y: 20.6, fx: -1, fy: -1 }, { x: 20.6, y: 20.9, fx: -1, fy: -1 }, { x: 21.9, y: 21.3, fx: -1, fy: -1 }, { x: 20.9, y: 19.7, fx: -1, fy: 0 }];
  DS.door = { x: 20.9, y: 23.65 };
  DS.inside = { x: 20.9, y: 21.3 };
  fix('gumball', 23, 21, 1, 1, { h: 30 });
  // ---- tables (4-tops) and a 2-top
  for (const [x, n] of [[7, 1], [11, 2], [15, 3]]) {
    const f = fix('table', x, 15, 1, 1, { h: 22 });
    table(`Table ${n}`, 'table', 4, [seat(x + 0.5, 14.55, 0, 1), seat(x + 0.5, 16.45, 0, -1), seat(x - 0.45, 15.5, 1, 0), seat(x + 1.45, 15.5, -1, 0)], { x: x + 1.55, y: 14.45, fx: -0.7, fy: 0.7 }, f);
  }
  const t2 = fix('table', 20, 16, 1, 1, { h: 22 });
  table('Table 4', 'table', 2, [seat(19.55, 16.5, 1, 0), seat(21.45, 16.5, -1, 0)], { x: 20.5, y: 15.3, fx: 0, fy: 1 }, t2);
  // ---- booths along the front windows
  [5, 8, 11, 14].forEach((x0, i) => {
    const f = fix('booth', x0, 20, 3, 2, { h: 34, color: ['#c62828', '#c62828', '#b71c1c', '#c62828'][i] });
    table(`Booth ${i + 1}`, 'booth', 4, [seat(x0 + 0.55, 20.55, 1, 0, 'bench'), seat(x0 + 0.55, 21.45, 1, 0, 'bench'), seat(x0 + 2.45, 20.55, -1, 0, 'bench'), seat(x0 + 2.45, 21.45, -1, 0, 'bench')], { x: x0 + 1.5, y: 19.4, fx: 0, fy: 1 }, f);
  });
  // ---- the lot
  props.push({ type: 'pylon', x: 28.5, y: 20.6, draw: A.pylon, b: { x0: 28.2, x1: 28.8, y0: 20.3, y1: 20.9, h: 190 } });
  for (const [x, y, c, dir] of [[26.6, 7.5, '#e74c3c', 1], [26.6, 10.5, '#3498db', 1], [30.4, 8.5, '#f1c40f', -1], [30.4, 14.5, '#16a085', -1]]) props.push({ type: 'parkedcar', x, y, color: c, dir, draw: A.parkedCar, b: { x0: x - 0.95, x1: x + 0.95, y0: y - 0.48, y1: y + 0.48, h: 40 } });
  for (const [x, y] of [[25.5, 21.5], [25.5, 4.6]]) props.push({ type: 'planter', x, y });
  for (let y = 5; y <= 22; y++) for (let x = 25; x <= 32; x++) if (walk[idx(x, y)] === 0 && floor[idx(x, y)] === 'parking') walk[idx(x, y)] = 1;
  for (const p of props) if (p.type === 'parkedcar') for (let x = Math.floor(p.x - 0.9); x <= Math.floor(p.x + 0.9); x++) walk[idx(x, Math.floor(p.y))] = 0;
  void setRect; void staffSpots; void rnd;
}

// walls drawn as thin slabs, with custom art
export function buildDinerWalls(W) {
  W.push({ kind: 'd-back', x0: 4, y0: 4, x1: 21, y1: 5, h: 66, draw: A.backWall });
  W.push({ kind: 'd-backdoor', x0: 21, y0: 4, x1: 22, y1: 5, h: 66, draw: A.backDoor });
  W.push({ kind: 'd-back', x0: 22, y0: 4, x1: 25, y1: 5, h: 66, draw: A.backWall, right: true });
  W.push({ kind: 'd-west', x0: 4, y0: 5, x1: 5, y1: 23, h: 76, draw: A.westWall });
  W.push({ kind: 'd-half', x0: 18, y0: 9, x1: 19, y1: 10, h: 48, draw: A.halfWall });
  W.push({ kind: 'd-kdoor', x0: 19, y0: 9, x1: 20, y1: 10, h: 48, draw: A.kitchenDoor });
  W.push({ kind: 'd-half', x0: 20, y0: 9, x1: 24, y1: 10, h: 48, draw: A.halfWall, sign: true });
  W.push({ kind: 'd-east', x0: 24, y0: 5, x1: 25, y1: 23, h: 58, draw: A.eastWall });
  W.push({ kind: 'd-front', x0: 5, y0: 22, x1: 20, y1: 23, h: 58, draw: A.frontWall });
  W.push({ kind: 'd-door', x0: 20, y0: 22, x1: 22, y1: 23, h: 58, draw: A.frontDoor });
  W.push({ kind: 'd-front', x0: 22, y0: 22, x1: 24, y1: 23, h: 58, draw: A.frontWall });
  W.push({ kind: 'd-fascia', x0: 4.2, y0: 22.62, x1: 24.6, y1: 23.02, h: 78, z0: 60, draw: A.fascia });
}
