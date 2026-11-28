// Office floor plan: tile grid, walls, rooms, desks, fixtures and named spots.
// The floor plate is x 2..37, y 2..27 (curtain walls on x=1, x=38, y=1, y=28).
import { walk, floor, inMap } from '../world.js';
import { MAP_W, MAP_H } from '../config.js';
import { rnd, pick, chance } from '../util.js';

export const PLATE = { x0: 1, y0: 1, x1: 39, y1: 29 };
export const fixtures = [];
export const walls = [];
export const rooms = {};
export const desks = [];
export const seats = [];   // every chair: {x,y,fx,fy,occupant,kind,color}
export const plants = [];
export const zones = [];
export const S = {};       // named spots

const idx = (x, y) => y * MAP_W + x;
function rect(x0, y0, x1, y1, f, w) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!inMap(x, y)) continue;
    if (f) floor[idx(x, y)] = f;
    if (w !== undefined) walk[idx(x, y)] = w;
  }
}
function fix(type, x0, y0, w, h, o = {}) {
  const f = { type, x0, y0, x1: x0 + w, y1: y0 + h, h: o.h ?? 30, ...o };
  fixtures.push(f);
  if (!o.walkable) rect(x0, y0, x0 + w - 1, y0 + h - 1, null, 0);
  return f;
}
function seat(x, y, fx, fy, o = {}) {
  const s = { x, y, fx, fy, occupant: null, kind: o.kind || 'chair', color: o.color || '#3a3f4b', ...o };
  seats.push(s);
  return s;
}
// horizontal wall row y spanning x0..x1, door tiles listed in doors
function hwall(kind, y, x0, x1, doors = [], h = 70) {
  let start = x0;
  for (let x = x0; x <= x1 + 1; x++) {
    const isDoor = doors.includes(x) || x === x1 + 1;
    if (isDoor) {
      if (x > start) walls.push({ kind, axis: 'x', x0: start, x1: x, y0: y + 0.43, y1: y + 0.57, h });
      if (x <= x1) { walls.push({ kind: 'door', axis: 'x', x0: x, x1: x + 1, y0: y + 0.45, y1: y + 0.55, h, glass: kind === 'glass' }); rect(x, y, x, y, null, 1); }
      start = x + 1;
    } else rect(x, y, x, y, null, 0);
  }
}
function vwall(kind, x, y0, y1, doors = [], h = 70) {
  let start = y0;
  for (let y = y0; y <= y1 + 1; y++) {
    const isDoor = doors.includes(y) || y === y1 + 1;
    if (isDoor) {
      if (y > start) walls.push({ kind, axis: 'y', x0: x + 0.43, x1: x + 0.57, y0: start, y1: y, h });
      if (y <= y1) { walls.push({ kind: 'door', axis: 'y', x0: x + 0.45, x1: x + 0.55, y0: y, y1: y + 1, h, glass: kind === 'glass' }); rect(x, y, x, y, null, 1); }
      start = y + 1;
    } else rect(x, y, x, y, null, 0);
  }
}

export const DEPTS = {
  platform: { name: 'Platform Engineering', short: 'Platform', color: '#3b82f6', pod: [12, 12], screen: 'code' },
  web: { name: 'Web Engineering', short: 'Web', color: '#6366f1', pod: [17, 12], screen: 'code' },
  mobile: { name: 'Mobile Engineering', short: 'Mobile', color: '#8b5cf6', pod: [22, 12], screen: 'code' },
  design: { name: 'Design', short: 'Design', color: '#ec4899', pod: [12, 17], screen: 'design' },
  product: { name: 'Product', short: 'Product', color: '#f59e0b', pod: [17, 17], screen: 'docs' },
  data: { name: 'Data & Analytics', short: 'Data', color: '#14b8a6', pod: [22, 17], screen: 'charts' },
  sales: { name: 'Sales', short: 'Sales', color: '#ef4444', pod: [12, 22], screen: 'crm' },
  marketing: { name: 'Marketing', short: 'Marketing', color: '#f97316', pod: [17, 22], screen: 'design' },
  ops: { name: 'People & Finance', short: 'People/Fin', color: '#10b981', pod: [22, 22], screen: 'sheets' },
};

export function buildOffice() {
  walk.fill(0);
  floor.fill('void');
  // ---- floor finishes
  rect(1, 1, 38, 28, 'slab', 0);
  rect(2, 2, 37, 27, 'carpet', 1);
  rect(2, 2, 7, 5, 'server', 2);
  rect(8, 2, 25, 6, 'core', 0);
  rect(8, 7, 25, 9, 'lobby', 1);
  rect(2, 7, 7, 13, 'kitchen', 1);
  rect(2, 14, 9, 19, 'rug', 1);
  rect(2, 21, 9, 27, 'carpetB', 1);
  rect(26, 2, 37, 6, 'wood', 1);
  rect(31, 10, 37, 14, 'carpetB', 1);
  rect(31, 16, 37, 20, 'carpetB', 1);

  // ---- walls
  walls.push({ kind: 'curtainN', axis: 'x', x0: 1.9, x1: 38.1, y0: 1.88, y1: 2.0, h: 104 });
  walls.push({ kind: 'curtainW', axis: 'y', x0: 1.88, x1: 2.0, y0: 2.0, y1: 28.1, h: 104 });
  walls.push({ kind: 'curtainS', axis: 'x', x0: 2.0, x1: 38.1, y0: 28.0, y1: 28.12, h: 104 });
  walls.push({ kind: 'curtainE', axis: 'y', x0: 38.0, x1: 38.12, y0: 2.0, y1: 28.0, h: 104 });
  walls.push({ kind: 'core', axis: 'x', x0: 8, x1: 26, y0: 2, y1: 7, h: 86 });
  hwall('glass', 6, 2, 7, [5], 70);            // server room front
  walk[idx(5, 6)] = 2;
  vwall('solid', 29, 2, 6, [], 72);            // exec partitions
  vwall('solid', 33, 2, 6, [], 72);
  hwall('glass', 7, 26, 37, [27, 31, 35], 72); // exec fronts
  hwall('glass', 20, 2, 9, [7], 72);           // boardroom
  vwall('glass', 10, 20, 27, [23], 72);
  hwall('glass', 9, 30, 37, [], 72);           // Cirrus
  vwall('glass', 30, 9, 15, [12], 72);
  hwall('glass', 15, 31, 37, [], 72);          // Cirrus/Stratus shared
  vwall('glass', 30, 16, 21, [18], 72);        // Stratus
  hwall('glass', 21, 31, 37, [], 72);

  // ---- server room
  fix('rack', 3, 2, 4, 1, { h: 78 });
  fix('rack', 3, 4, 4, 1, { h: 78, walkable: false });
  fix('crac', 7, 2, 1, 1, { h: 70 });
  S.server = [{ x: 4.5, y: 3.5, fx: 0, fy: -1 }, { x: 6.5, y: 3.5, fx: 0, fy: -1 }, { x: 5.5, y: 5.4, fx: 0, fy: -1 }];

  // ---- exec offices
  const exec = (name, title, x0, x1) => {
    const cx = (x0 + x1 + 1) / 2;
    fix('execdesk', Math.floor(cx) - 1, 3, 2, 1, { h: 24 });
    const own = seat(Math.floor(cx), 2.55, 0, 1, { kind: 'exec', color: '#5b3a29' });
    const g1 = seat(Math.floor(cx) - 0.5, 4.6, 0, -1, { color: '#7a8b99' });
    const g2 = seat(Math.floor(cx) + 0.5, 4.6, 0, -1, { color: '#7a8b99' });
    fix('bookshelf', x1, name === 'execC' ? 4 : 5, 1, 1, { h: 60 });
    plants.push(fix('plant', x0, 6, 1, 1, { h: 50, variant: 0, water: rnd(0.5, 1) }));
    rooms[name] = { id: name, name: title, kind: 'office', x0, y0: 2, x1: x1 + 1, y1: 7, seats: [g1, g2], own, bookings: [] };
  };
  exec('execA', 'COO\'s office', 26, 28);
  exec('execB', 'CTO\'s office', 30, 32);
  exec('execC', 'CEO\'s office', 34, 37);
  fix('sofa', 36, 6, 2, 1, { h: 22, dir: 'n', color: '#6d4c41' });

  // ---- lobby & reception
  fix('reception', 9, 9, 3, 1, { h: 30 });
  S.reception = seat(10.5, 10.45, 0, -1, { kind: 'reception', color: '#2b2f3a' });
  S.receptionVisitor = { x: 10.5, y: 8.4, fx: 0, fy: 1 };
  S.parcels = { x: 11.6, y: 8.4 };
  fix('sofa', 22, 9, 3, 1, { h: 22, dir: 'n', color: '#3b6fd8' });
  S.waiting = [{ x: 22.5, y: 9.45, fx: 0, fy: -1 }, { x: 23.5, y: 9.45, fx: 0, fy: -1 }, { x: 24.5, y: 9.45, fx: 0, fy: -1 }];
  plants.push(fix('plant', 8, 10, 1, 1, { h: 70, variant: 1, water: rnd(0.5, 1) }));
  plants.push(fix('plant', 25, 10, 1, 1, { h: 70, variant: 2, water: rnd(0.5, 1) }));
  S.elevators = [15.5, 17.5, 19.5].map((x, i) => ({ id: i, x, door: { x, y: 7.35 }, wait: { x: x + (i === 1 ? 0.7 : i === 0 ? -0.6 : 0.6), y: 8.4 }, open: 0, openT: 0, calls: [], arrivals: [], floor: 1 + Math.floor(Math.random() * 30), target: null }));
  S.restroom = { M: { x: 9.5, y: 7.4 }, F: { x: 12.5, y: 7.4 } };
  S.stairs = { x: 23.5, y: 7.4 };

  // ---- kitchen
  fix('fridge', 2, 7, 1, 1, { h: 76 });
  fix('counter', 2, 8, 1, 1, { h: 30, item: 'sink' });
  const coffee = fix('coffee', 2, 9, 1, 1, { h: 30 });
  fix('counter', 2, 10, 1, 1, { h: 30, item: 'fruit' });
  fix('microwave', 2, 11, 1, 1, { h: 30 });
  fix('counter', 2, 12, 1, 1, { h: 30, item: 'snacks' });
  fix('counter', 2, 13, 1, 1, { h: 30, item: 'dish' });
  fix('watercooler', 7, 7, 1, 1, { h: 44 });
  fix('bar', 5, 7, 2, 1, { h: 30 });
  fix('table', 4, 11, 2, 2, { h: 22, color: '#f5f0e6' });
  fix('bins', 7, 13, 1, 1, { h: 26 });
  S.coffee = { machine: coffee, serve: { x: 3.45, y: 9.5, fx: -1, fy: 0 }, queue: [[4.3, 9.6], [5.1, 9.7], [5.9, 9.8], [6.6, 10.2], [7.3, 10.6]].map(([x, y]) => ({ x, y })) };
  S.fridge = { x: 3.45, y: 7.5, fx: -1, fy: 0 };
  S.microwave = { serve: [{ x: 3.4, y: 11.35, fx: -1, fy: 0 }, { x: 3.4, y: 11.8, fx: -1, fy: 0 }], queue: [[3.6, 12.6], [3.7, 13.4], [4.6, 13.6]].map(([x, y]) => ({ x, y })) };
  S.snacks = { x: 3.45, y: 12.5, fx: -1, fy: 0 };
  S.water = { x: 7.5, y: 8.35, fx: 0, fy: -1 };
  S.cooler = [{ x: 8.3, y: 8.0, fx: -1, fy: 0 }, { x: 7.7, y: 9.0, fx: 0, fy: -1 }, { x: 6.8, y: 8.8, fx: 1, fy: -1 }];
  const kSeats = [
    seat(5.5, 8.4, 0, -1, { kind: 'stool', color: '#e0a030' }), seat(6.5, 8.4, 0, -1, { kind: 'stool', color: '#e0a030' }),
    seat(4.5, 10.45, 0, 1), seat(5.5, 10.45, 0, 1), seat(4.5, 13.5, 0, -1), seat(5.5, 13.5, 0, -1),
  ];
  for (const s of kSeats) s.kitchen = true;
  S.kitchenSeats = kSeats;

  // ---- lounge
  fix('tv', 2, 15, 1, 3, { h: 50 });
  fix('sofa', 5, 15, 1, 3, { h: 22, dir: 'w', color: '#8e6bbf' });
  fix('ctable', 3, 16, 1, 1, { h: 12 });
  fix('pingpong', 7, 17, 2, 1, { h: 22 });
  fix('arcade', 2, 19, 1, 1, { h: 58 });
  fix('beanbag', 8, 14, 1, 1, { h: 14, color: '#ff7043', walkable: true });
  fix('beanbag', 3, 14, 1, 1, { h: 14, color: '#26a69a', walkable: true });
  plants.push(fix('plant', 9, 19, 1, 1, { h: 60, variant: 0, water: rnd(0.5, 1) }));
  S.loungeSeats = [
    seat(5.45, 15.5, -1, 0, { kind: 'sofa' }), seat(5.45, 16.5, -1, 0, { kind: 'sofa' }), seat(5.45, 17.5, -1, 0, { kind: 'sofa' }),
    seat(8.5, 14.5, 0, 1, { kind: 'beanbag' }), seat(3.5, 14.5, 0, 1, { kind: 'beanbag' }),
  ];
  S.pingpong = [{ x: 6.55, y: 17.5, fx: 1, fy: 0 }, { x: 9.45, y: 17.5, fx: -1, fy: 0 }];
  S.arcade = { x: 3.4, y: 19.5, fx: -1, fy: 0 };
  S.allHands = [];
  for (let y = 14.6; y < 19.5; y += 0.8) for (let x = 6.6; x < 9.8; x += 0.75) S.allHands.push({ x: x + rnd(-0.1, 0.1), y: y + rnd(-0.1, 0.1), fx: -1, fy: 0 });
  S.allHandsPresenter = { x: 3.0, y: 18.3, fx: 1, fy: -0.3 };

  // ---- meeting rooms
  const mroom = (id, name, x0, y0, x1, y1, table, cap) => {
    fix('mtable', table[0], table[1], table[2], table[3], { h: 22, color: table[4] || '#e8e2d6' });
    const r = { id, name, kind: 'meeting', x0, y0, x1, y1, seats: [], bookings: [], cap };
    const [tx, ty, tw, th] = table;
    for (let i = 0; i < tw; i++) { r.seats.push(seat(tx + i + 0.5, ty - 0.45, 0, 1)); r.seats.push(seat(tx + i + 0.5, ty + th + 0.45, 0, -1)); }
    if (cap > tw * 2) { r.seats.push(seat(tx - 0.45, ty + th / 2, 1, 0)); r.seats.push(seat(tx + tw + 0.45, ty + th / 2, -1, 0)); }
    rooms[id] = r;
    return r;
  };
  const br = mroom('board', 'Boardroom “Cumulus”', 2, 21, 10, 28, [4, 23, 4, 2, '#5d4037'], 10);
  fix('tvwall', 2, 23, 1, 2, { h: 56, walkable: true, face: 'e' });
  rect(2, 23, 2, 24, null, 0);
  br.presenter = { x: 3.0, y: 22.35, fx: 0.4, fy: 1 };
  const ci = mroom('cirrus', 'Meeting room “Cirrus”', 31, 10, 38, 15, [32, 11, 4, 2], 8);
  fix('tvwall', 33, 9, 2, 1, { h: 56, walkable: true, face: 's' });
  ci.presenter = { x: 36.6, y: 10.4, fx: -0.6, fy: 0.6 };
  const st = mroom('stratus', 'Meeting room “Stratus”', 31, 16, 38, 21, [32, 17, 4, 2], 8);
  fix('tvwall', 33, 15, 2, 1, { h: 56, walkable: true, face: 's' });
  st.presenter = { x: 36.6, y: 16.4, fx: -0.6, fy: 0.6 };
  fix('roundtable', 34, 26, 1, 1, { h: 22 });
  rooms.huddle = { id: 'huddle', name: 'Huddle table', kind: 'huddle', x0: 33, y0: 25, x1: 36, y1: 28, seats: [seat(33.5, 26.5, 1, 0), seat(35.5, 26.5, -1, 0)], bookings: [], cap: 2 };
  const booths = [fix('booth', 32, 23, 2, 2, { h: 76 }), fix('booth', 35, 23, 2, 2, { h: 76 })];
  S.booths = booths.map((b, i) => ({ id: i, fix: b, door: { x: b.x0 + 1, y: b.y1 + 0.35 }, inside: { x: b.x0 + 1, y: b.y0 + 1 }, occupant: null }));
  plants.push(fix('plant', 31, 22, 1, 1, { h: 60, variant: 2, water: rnd(0.5, 1) }));
  plants.push(fix('plant', 37, 27, 1, 1, { h: 70, variant: 1, water: rnd(0.5, 1) }));

  // ---- open plan pods
  let did = 0;
  for (const [key, d] of Object.entries(DEPTS)) {
    const [px, py] = d.pod;
    const pod = fix('pod', px, py, 3, 2, { h: 40, dept: key, desks: [] });
    for (let i = 0; i < 3; i++) {
      for (const side of ['n', 's']) {
        const st2 = side === 'n'
          ? seat(px + i + 0.5, py - 0.32, 0, 1, { kind: 'desk' })
          : seat(px + i + 0.5, py + 2.32, 0, -1, { kind: 'desk' });
        const desk = {
          id: did++, pod, dept: key, side, x: px + i, y: side === 'n' ? py : py + 1, seat: st2, owner: null,
          items: { mug: chance(0.6) ? pick(['#e53935', '#1e88e5', '#fdd835', '#ffffff', '#43a047']) : null, plant: chance(0.35), photo: chance(0.4), papers: chance(0.5), lamp: chance(0.25), duck: chance(0.06) },
        };
        st2.desk = desk;
        desks.push(desk); pod.desks.push(desk);
      }
    }
  }
  // ---- east collaboration strip
  fix('printer', 27, 11, 2, 1, { h: 34 });
  S.printer = { x: 27.6, y: 12.45, fx: 0, fy: -1 };
  fix('cabinet', 29, 11, 1, 1, { h: 40 });
  fix('whiteboard', 26, 15, 4, 1, { h: 60, walkable: true });
  rect(26, 15, 29, 15, null, 0);
  S.standup = [];
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + 0.8 * i / 8); S.standup.push({ x: 27.9 - Math.cos(a) * 1.9, y: 16.0 + Math.sin(a) * 1.7, fx: Math.cos(a) * 0.6, fy: -1 }); }
  S.standupLead = { x: 27.9, y: 16.3, fx: 0, fy: -1 };
  for (const [x, y, v] of [[11, 27, 0], [26, 27, 1], [29, 27, 2], [11, 10, 2], [29, 20, 0], [15, 27, 1], [20, 27, 2]]) plants.push(fix('plant', x, y, 1, 1, { h: 64, variant: v, water: rnd(0.4, 1) }));
  for (const [x, y] of [[15, 15], [20, 15], [15, 20], [20, 20], [25, 15], [25, 20]]) fix('bin', x, y, 1, 1, { h: 16, walkable: true, fill: rnd(0, 0.5) });
  fix('lockers', 27, 27, 2, 1, { h: 30 });
  fix('cabinet', 11, 20, 1, 1, { h: 30 });

  // windows to gaze out of
  S.windows = [[2.6, 21.5], [2.6, 26.5], [37.4, 23], [12.5, 27.4], [18.5, 27.4], [23.5, 27.4], [37.4, 26.6]].map(([x, y]) => ({ x, y, fx: x < 5 ? -1 : x > 35 ? 1 : 0, fy: y > 27 ? 1 : 0 }));
  S.windows.push({ x: 26.5, y: 2.6, fx: 0, fy: -1, exec: 'execA' });

  // lighting zones
  const Z = (id, x0, y0, x1, y1) => zones.push({ id, x0, y0, x1, y1, level: 0, last: -999 });
  Z('server', 2, 2, 8, 6); Z('lobby', 8, 7, 26, 10); Z('kitchen', 2, 7, 8, 14); Z('lounge', 2, 14, 10, 20); Z('board', 2, 21, 10, 28);
  Z('podsA', 10, 10, 26, 15); Z('podsB', 10, 15, 26, 20); Z('podsC', 10, 20, 26, 28); Z('east', 26, 8, 30, 28);
  Z('execA', 26, 2, 29, 7); Z('execB', 30, 2, 33, 7); Z('execC', 34, 2, 38, 7); Z('corr', 26, 8, 38, 9);
  Z('cirrus', 31, 10, 38, 15); Z('stratus', 31, 16, 38, 21); Z('booths', 30, 22, 38, 28);
}

export function zoneAt(x, y) {
  for (const z of zones) if (x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1) return z;
  return null;
}
export function roomAt(x, y) {
  for (const r of Object.values(rooms)) if (x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1) return r;
  return null;
}
export { MAP_H };
