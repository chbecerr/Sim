// Street life: pedestrians, bus stops, café patrons, park visitors, vendors and critters.
import { G, L } from './config.js';
import { rnd, rndi, pick, chance, dist, poisson, uid, inWindow } from './util.js';
import { Person, makeLook, addAgent, removeAgent, addDog, spawnCustomer, Customer, planDeparture } from './people.js';
import { props } from './world.js';
import { departParked, parking } from './traffic.js';
import { isOpen } from './store.js';
import { W } from './clock.js';

// ---------------------------------------------------------------- bus stops
G.busStops = {
  S: { side: 'S', x: L.busStopS + 0.5, waiting: [], doorY: 30.45, slot: () => ({ x: rnd(8.0, 11.0), y: rnd(30.5, 30.95) }) },
  N: { side: 'N', x: L.busStopN + 0.5, waiting: [], doorY: 25.5, slot: () => ({ x: rnd(38.0, 41.2), y: rnd(24.7, 25.25) }) },
};

G.hooks.busArrive = (v) => {
  if (v.kind !== 'bus') return;
  const stop = v.lane === 'E' ? G.busStops.S : G.busStops.N;
  const h = G.minute / 60;
  const rush = (h > 7 && h < 9.5) || (h > 16.5 && h < 19) ? 2 : 1;
  v.alight = Math.min(v.passengers, poisson(1.6 * rush));
  v.boarders = stop.waiting.filter((p) => !p.dead);
  stop.waiting = [];
  v.hold = true; v.alightT = 0; v.dwellT = 0; v.stop = stop;
};
G.hooks.busDwell = (v, dt) => {
  if (v.kind !== 'bus' || !v.hold) return;
  v.dwellT += dt; v.alightT += dt;
  const doorX = v.x + v.dir * (v.len / 2 - 0.5);
  if (v.alight > 0 && v.alightT > 0.08) {
    v.alightT = 0; v.alight--; v.passengers--;
    spawnAlighting(doorX, v.stop);
  }
  for (const p of v.boarders) {
    if (p.boarded || p.dead) continue;
    p.stepToward(doorX, v.stop.doorY, dt);
    p.status = `Boarding the ${v.route} bus`;
    if (dist(p.x, p.y, doorX, v.stop.doorY) < 0.15) { p.boarded = true; v.passengers++; }
  }
  const done = v.alight <= 0 && v.boarders.every((p) => p.boarded || p.dead);
  if ((done && v.dwellT > 0.4) || v.dwellT > 3) {
    v.hold = false; v.wait = 0;
    for (const p of v.boarders) if (!p.boarded && !p.dead) v.stop.waiting.push(p); // missed it — wait for the next one
  }
};

function spawnAlighting(x, stop) {
  const y = stop.doorY + (stop.side === 'S' ? 0.25 : -0.25);
  const h = G.hooks.alight?.(x, y);
  if (h === true) return;
  if (h !== 'ped' && isOpen() && chance(0.38)) {
    const c = new Customer({ x, y, origin: 'bus', exit: chance(0.6) ? 'bus' : 'walk' });
    c.think('Hopped off the bus.', '🚌');
    addAgent(c);
    return;
  }
  const p = new Ped({ x, y, side: stop.side });
  p.think('Off the bus.', '🚌');
  p.planWalk(chance(0.5) ? -1 : 1, true);
  addAgent(p);
}

// ---------------------------------------------------------------- pedestrians
const PED_TYPES = {
  commuter: { w: 5, speed: 2.2, hours: [6.5, 9.5, 16.5, 19.5] },
  stroller: { w: 3, speed: 1.6 },
  jogger: { w: 1, speed: 4.2, hours: [5.5, 9, 17, 20.5] },
  dogwalker: { w: 1.3, speed: 1.6 },
  tourist: { w: 1, speed: 1.3, hours: [10, 18] },
  student: { w: 1.5, speed: 2.0, hours: [7.5, 9, 14.5, 17] },
  elder: { w: 1.2, speed: 1.1, hours: [8, 17] },
  courier: { w: 0.8, speed: 2.6, hours: [9, 20] },
  nightowl: { w: 0.3, speed: 1.9 },
};
const PED_RATE = [0.12, 0.07, 0.05, 0.04, 0.06, 0.2, 0.8, 2.2, 2.6, 1.7, 1.4, 1.7, 2.3, 2.1, 1.7, 1.8, 2.1, 2.6, 2.3, 1.7, 1.2, 0.8, 0.5, 0.28];

export class Ped extends Person {
  constructor(o) {
    const type = o.type || 'stroller';
    const age = type === 'student' ? rndi(15, 22) : type === 'elder' ? rndi(68, 88) : rndi(19, 66);
    super({ ...o, kind: 'ped', age, speed: (PED_TYPES[type]?.speed || 1.8) * rnd(0.85, 1.15) });
    this.type = type;
    this.side = o.side;
    this.occupation = { commuter: 'Commuter', stroller: 'Out for a walk', jogger: 'Jogger', dogwalker: 'Dog walker', tourist: 'Tourist', student: 'Student', elder: 'Retiree', courier: 'Courier', nightowl: 'Night owl', resident: 'Local resident', busker: 'Street musician', vendor: 'Hot dog vendor', driver: 'Driver' }[type] || 'Passer-by';
    if (type === 'jogger') { this.look.shirt = pick(['#ff5a5f', '#00c2a8', '#ffd23f', '#3a86ff', '#8338ec']); this.look.coat = null; this.look.bag = null; this.look.hat = chance(0.3) ? 'cap' : null; this.look.pants = '#222'; this.look.shorts = true; }
    if (type === 'tourist') { this.look.camera = true; this.look.hat = chance(0.5) ? 'hat' : this.look.hat; this.look.bag = 'backpack'; }
    if (type === 'student') this.look.bag = 'backpack';
    if (type === 'courier') { this.look.parcel = true; this.look.shirt = '#d35400'; this.look.hat = 'cap'; this.look.hatColor = '#7a3000'; }
    this.umbrella = W.rain > 0.25 && type !== 'jogger' && chance(0.85) ? pick(['#e63946', '#1d3557', '#2a9d8f', '#f4a261', '#222', '#8e44ad', '#ffb703']) : null;
    this.phone = chance(0.18);
    this.status = 'Walking down the street';
  }
  update(dt) {
    super.update(dt);
    if (this.umbrella === null && W.rain > 0.5 && !this.indoor && chance(dt * 0.3) && this.type !== 'jogger') this.umbrella = pick(['#e63946', '#1d3557', '#2a9d8f', '#222']);
    if (this.phone && this.moving && chance(dt * 0.1)) this.say('📱', 1);
  }

  // build a walk along the sidewalk with an optional activity
  planWalk(dir, fromHere = false) {
    const S = this.side === 'S';
    const band = S ? [30.45, 30.95] : [23.75, 25.25];
    const y = fromHere ? this.y : rnd(band[0], band[1]);
    const endX = dir > 0 ? 64 : -16;
    if (!fromHere) { this.x = dir > 0 ? -16 : 64; this.y = y; }
    const acts = [];
    const day = G.minute > 7 * 60 && G.minute < 20 * 60;
    const dry = W.rain < 0.2 && W.snow < 0.3;
    if (this.type === 'jogger' && chance(0.6)) return this.planJog();
    if (!S && day && dry && chance(0.12)) acts.push('cafe');
    if (!S && chance(0.06) && this.type !== 'courier') acts.push('window');
    if (!S && chance(0.04)) acts.push('cafeIn');
    if (S && dry && chance(this.type === 'elder' || this.type === 'stroller' ? 0.3 : 0.12)) acts.push('park');
    if (S && G.vendorOn && chance(0.08)) acts.push('hotdog');
    if (S && G.buskerOn && chance(0.12)) acts.push('tip');
    if (S && G.kioskOpen && chance(0.05)) acts.push('news');
    if (chance(0.09)) acts.push('bus');
    if (chance(0.12)) acts.push('cross');
    if (this.type === 'courier' && chance(0.4)) acts.push('deliver');
    const act = acts.length ? pick(acts) : null;
    this.doActivity(act, dir, y, endX);
  }

  doActivity(act, dir, y, endX) {
    const S = this.side === 'S';
    const finish = (yy = y) => this.line(endX, yy).do(() => removeAgent(this));
    switch (act) {
      case 'cafe': {
        const seat = freeCafeSeat();
        if (!seat) return finish();
        seat.taken = this;
        this.line(seat.x - dir * 1.2, 24.1).line(seat.x, seat.y, { fx: seat.fx, fy: 0 }).do(() => { this.think('Coffee time.', '☕'); this.cup = true; });
        this.wait(rnd(6, 25), 'sit', { status: 'Sipping coffee at the café', fx: seat.fx, fy: 0.2 }).do(() => { seat.taken = null; this.cup = false; });
        this.line(seat.x + dir * 0.8, 24.2);
        return finish(24.2);
      }
      case 'cafeIn': {
        this.line(39.6, 23.3, { fx: 0, fy: -1 }).do(() => { removeAgent(this); G.later.push({ t: G.t + rnd(4, 14), fn: () => cafeLeaver() }); });
        return;
      }
      case 'window': {
        const x = rnd(6, 30);
        if ((x - this.x) * dir < 0) return finish();
        this.line(x, 23.45, { fx: 0, fy: -1 }).wait(rnd(0.2, 0.5), 'idle', { status: 'Peeking in the store window' }).do(() => this.say(pick(['👀', '🤔', '🍎'])));
        return finish(rnd(23.8, 25.2));
      }
      case 'park': {
        const b = freeBench();
        if (!b) return finish();
        b.taken = this;
        this.go(b.x, b.y - 0.05, { fx: 0, fy: 1 }).wait(rnd(5, 25), 'sit', { status: pick(['Enjoying the park', 'Reading a book on a bench', 'Feeding pigeons', 'People-watching']) }).do(() => { b.taken = null; });
        const ex = dir > 0 ? 46.5 : 0.5;
        this.go(ex, rnd(30.5, 30.95));
        return finish(this.y);
      }
      case 'hotdog': {
        if ((30.3 - this.x) * dir < 0) return finish();
        this.line(30.3 - dir * 0.6, 30.7, { fx: dir, fy: 0 }).wait(0.4, 'reach', { status: 'Buying a hot dog' }).do(() => { this.think('Mmm, hot dog!', '🌭'); this.hotdog = true; });
        return finish();
      }
      case 'tip': {
        if ((25.5 - this.x) * dir < 0) return finish();
        this.line(25.5 - dir * 0.9, 30.6, { fx: dir, fy: 0.5 }).wait(rnd(0.3, 1.2), 'idle', { status: 'Listening to the street musician' }).do(() => { if (chance(0.6)) { this.say('🪙'); G.buskerTips = (G.buskerTips || 0) + rnd(0.25, 2); } });
        return finish();
      }
      case 'news': {
        if ((15 - this.x) * dir < 0) return finish();
        this.line(15, 30.7, { fx: 0, fy: 1 }).wait(0.3, 'reach', { status: 'Buying a newspaper' }).do(() => { this.say('📰'); this.paper = true; });
        return finish();
      }
      case 'bus': {
        const stop = G.busStops[S ? 'S' : 'N'];
        const sp = stop.slot();
        this.line(sp.x, sp.y, { fx: 0, fy: S ? -1 : 1 }).do(() => { stop.waiting.push(this); this.think(`Waiting for the ${S ? 12 : 7} bus.`, '🚏'); });
        this.until(() => this.boarded, 'idle', 90, { status: 'Waiting for the bus', onTimeout: () => { const i = stop.waiting.indexOf(this); if (i >= 0) stop.waiting.splice(i, 1); this.think('Forget it, I\'ll walk.', '😤'); } });
        this.do(() => { if (this.boarded) removeAgent(this); });
        return finish(this.y);
      }
      case 'cross': {
        const cx = rnd(20.3, 21.7);
        if ((cx - this.x) * dir < 0) return finish();
        const toY = S ? rnd(23.8, 25.2) : rnd(30.45, 30.95);
        this.line(cx, S ? 30.45 : 25.55).line(cx + rnd(-0.2, 0.2), S ? 25.55 : 30.45, { status: 'Crossing the street' }).do(() => { this.side = S ? 'N' : 'S'; });
        this.line(cx + dir * 0.6, toY);
        return finish(toY);
      }
      case 'deliver': {
        this.line(45.6, 23.3, { fx: 0, fy: -1 }).wait(0.4, 'reach', { status: 'Dropping off a parcel' }).do(() => { this.look.parcel = false; this.say('📦'); });
        return finish(rnd(23.8, 25.2));
      }
    }
    finish();
  }

  planJog() {
    const pts = [[-20, 34.5], [12.5, 34.5], [12.5, 40.5], [36.5, 40.5], [36.5, 34.5], [68, 34.5]];
    if (chance(0.5)) pts.reverse();
    this.x = pts[0][0]; this.y = pts[0][1];
    for (const p of pts.slice(1)) this.line(p[0] + rnd(-0.15, 0.15), p[1] + rnd(-0.15, 0.15), { status: 'Jogging through the park' });
    this.do(() => removeAgent(this));
  }
}

function cafeLeaver() {
  const p = new Ped({ x: 39.6, y: 23.35, side: 'N', type: pick(['commuter', 'stroller', 'student']) });
  p.cup = true; p.think('Got my latte.', '☕');
  p.planWalk(chance(0.5) ? -1 : 1, true);
  addAgent(p);
}

const cafeSeats = [];
const benches = [];
export function initAmbient() {
  cafeSeats.length = 0; benches.length = 0;
  for (const p of props) {
    if (p.type === 'cafetable') { cafeSeats.push({ x: p.x - 0.42, y: p.y + 0.08, fx: 1, taken: null }, { x: p.x + 0.42, y: p.y + 0.08, fx: -1, taken: null }); }
    if (p.type === 'bench' && p.park) { benches.push({ x: p.x - 0.25, y: p.y + 0.35, taken: null }, { x: p.x + 0.25, y: p.y + 0.35, taken: null }); }
  }
  G.later = [];
  G.critters = [];
  for (let i = 0; i < 9; i++) G.critters.push(makePigeon(rnd(14, 34), rnd(31.6, 32.8)));
  for (let i = 0; i < 6; i++) G.critters.push(makePigeon(rnd(18, 28), rnd(34.2, 35.6)));
  G.cat = { id: uid(), cls: 'critter', kind: 'cat', name: 'Alley Cat "Smudge"', x: 29.5, y: 2.6, tx: 29.5, ty: 2.6, fx: 1, fy: 0, t: 0, walkPhase: 0, moving: false };
  G.critters.push(G.cat);
}
const freeCafeSeat = () => { const f = cafeSeats.filter((s) => !s.taken || s.taken.dead); return f.length ? pick(f) : null; };
const freeBench = () => { const f = benches.filter((s) => !s.taken || s.taken.dead); return f.length ? pick(f) : null; };

function makePigeon(x, y) {
  return { id: uid(), cls: 'critter', kind: 'pigeon', name: 'Pigeon', x, y, z: 0, hx: x, hy: y, fx: chance(0.5) ? 1 : -1, fy: 0, state: 'peck', t: rnd(0, 3), walkPhase: rnd(0, 6), tone: pick(['#8a8f9c', '#9ea3ad', '#6f7480', '#b3a79a']) };
}

function updateCritters(dt) {
  for (const c of G.critters) {
    c.t -= dt;
    if (c.kind === 'pigeon') {
      if (c.state === 'peck') {
        c.walkPhase += dt * 20;
        if (c.t < 0) { c.t = rnd(0.3, 1.5); c.tx = c.hx + rnd(-1.2, 1.2); c.ty = c.hy + rnd(-0.5, 0.5); c.state = 'hop'; }
        for (const a of G.agents) if (!a.indoor && Math.abs(a.x - c.x) < 0.9 && Math.abs(a.y - c.y) < 0.9 && a.moving) { c.state = 'fly'; c.vx = (c.x - a.x) * 4 + rnd(-2, 2); c.vy = (c.y - a.y) * 2 + rnd(-1, 1); c.t = rnd(0.6, 1.2); break; }
      } else if (c.state === 'hop') {
        const d = dist(c.x, c.y, c.tx, c.ty);
        if (d < 0.05) { c.state = 'peck'; c.t = rnd(0.4, 2); }
        else { const s = Math.min(d, dt * 0.8); c.fx = Math.sign(c.tx - c.x) || c.fx; c.x += (c.tx - c.x) / d * s; c.y += (c.ty - c.y) / d * s; c.walkPhase += dt * 30; }
      } else if (c.state === 'fly') {
        c.x += c.vx * dt; c.y += c.vy * dt; c.z = Math.min(60, c.z + dt * 120); c.fx = Math.sign(c.vx) || 1; c.walkPhase += dt * 80;
        if (c.t < 0) { c.state = 'land'; c.hx = rnd(12, 36); c.hy = chance(0.5) ? rnd(31.6, 32.8) : rnd(34.2, 35.6); }
      } else if (c.state === 'land') {
        const d = dist(c.x, c.y, c.hx, c.hy);
        const s = Math.min(d, dt * 5);
        if (d > 0.05) { c.x += (c.hx - c.x) / d * s; c.y += (c.hy - c.y) / d * s; c.fx = Math.sign(c.hx - c.x) || c.fx; }
        c.walkPhase += dt * 80;
        c.z = Math.max(0, c.z - dt * 60);
        if (d < 0.1 && c.z <= 0) { c.state = 'peck'; c.t = rnd(0.5, 2); }
      }
    } else if (c.kind === 'cat') {
      const night = G.minute < 6 * 60 || G.minute > 20 * 60;
      c.hidden = !night && !(G.minute > 6 * 60 && G.minute < 7 * 60);
      const d = dist(c.x, c.y, c.tx, c.ty);
      if (d > 0.05) { const s = Math.min(d, dt * 1.3); c.fx = (c.tx - c.x) / d; c.fy = (c.ty - c.y) / d; c.x += c.fx * s; c.y += c.fy * s; c.moving = true; c.walkPhase += s * 10; c.status = 'Prowling the alley'; }
      else { c.moving = false; c.status = pick(['Sitting on a crate', 'Grooming', 'Watching the dumpsters']); }
      if (c.t < 0) { c.t = rnd(1, 5); const p = pick([[28.0, 2.6], [31.2, 2.5], [33.4, 6], [33.5, 12], [24, 2.7], [22.3, 1.7], [32.5, 2.2]]); c.tx = p[0]; c.ty = p[1]; }
    }
  }
}

// ---------------------------------------------------------------- busker & vendor
let busker = null, vendor = null;
function updateFixedPeople() {
  const m = G.minute;
  const dry = W.rain < 0.25 && W.snow < 0.3;
  G.buskerOn = dry && inWindow(m, 14 * 60, 19 * 60 + 30) && !G.weekend || dry && G.weekend && inWindow(m, 11 * 60, 20 * 60);
  G.vendorOn = inWindow(m, 10 * 60 + 30, 16 * 60) && W.rain < 0.6;
  G.kioskOpen = inWindow(m, 6 * 60, 15 * 60);
  if (G.buskerOn && !busker) {
    busker = new Ped({ x: -20, y: 31.0, side: 'S', type: 'stroller' });
    busker.type = 'busker'; busker.occupation = 'Street musician'; busker.name = 'Juniper "Junie" Blue';
    busker.look.hat = 'hat'; busker.look.hatColor = '#3a2a1a'; busker.look.guitar = true;
    busker.line(25.5, 31.05, { fx: 0, fy: 1 }).do(() => { busker.playing = true; busker.think('Time to play some tunes.', '🎸'); });
    busker.until(() => !G.buskerOn, 'guitar', 9999, { fx: 0, fy: 1, status: 'Playing guitar for tips' }).do(() => { busker.playing = false; busker.think(`Made $${(G.buskerTips || 0).toFixed(2)} today.`, '💰'); });
    busker.line(68, 30.8).do(() => { removeAgent(busker); busker = null; });
    addAgent(busker);
  }
  if (G.vendorOn && !vendor) {
    vendor = new Ped({ x: 68, y: 31.15, side: 'S', type: 'stroller' });
    vendor.type = 'vendor'; vendor.occupation = 'Hot dog vendor'; vendor.name = 'Big Lou';
    vendor.look.hat = 'paper'; vendor.look.apron = '#ffffff'; vendor.pushCart = true;
    vendor.line(30.9, 31.15, { fx: -1, fy: 0 }).do(() => { vendor.pushCart = false; G.hotdogCart = { x: 30.3, y: 31.0 }; });
    vendor.until(() => !G.vendorOn, 'idle', 9999, { fx: -1, fy: 0.4, status: 'Selling hot dogs ($3)' }).do(() => { G.hotdogCart = null; vendor.pushCart = true; });
    vendor.line(-20, 31.15).do(() => { removeAgent(vendor); vendor = null; });
    addAgent(vendor);
  }
  if (busker?.dead) busker = null;
  if (vendor?.dead) vendor = null;
}

// ambient drivers walking to / from parked cars
G.hooks.ambientDriver = (v) => {
  const p = new Ped({ x: v.x + 0.3, y: v.spot.side === 'N' ? 25.35 : 30.6, side: v.spot.side, type: 'commuter' });
  p.think('Parked. Now where was I going…', '🅿️');
  p.occupation = 'Driver';
  p.planWalk(chance(0.5) ? -1 : 1, true);
  addAgent(p);
  v.owner = p.name;
};

export function resetAmbient() {
  busker = null; vendor = null; G.hotdogCart = null;
  G.busStops.S.waiting = []; G.busStops.N.waiting = [];
  for (const s of cafeSeats) s.taken = null;
  for (const b of benches) b.taken = null;
}

let carLeaveT = 0;
export function updateAmbient(dt) {
  const h = Math.floor(G.minute / 60);
  let rate = PED_RATE[h] * (G.weekend ? 1.15 : 1);
  if (W.rain > 0.3) rate *= 0.6;
  if (W.type === 'storm') rate *= 0.5;
  if (W.snow > 0.3) rate *= 0.7;
  const peds = G.agents.reduce((n, a) => n + (a.kind === 'ped'), 0);
  if (peds < 70 && chance(rate * dt)) spawnPed();
  // apartment residents
  if (chance(dt * 0.03 * (PED_RATE[h] / 2))) {
    const p = new Ped({ x: 45.6, y: 23.3, side: 'N', type: 'resident' });
    p.occupation = 'Local resident';
    p.think('Out of the apartment.', '🏢');
    if (chance(0.25)) addDog(p);
    p.planWalk(chance(0.5) ? -1 : 1, true);
    addAgent(p);
  }
  // ambient parked cars occasionally get collected
  carLeaveT -= dt;
  if (carLeaveT < 0) {
    carLeaveT = rnd(4, 12);
    const cands = parking.filter((s) => s.car && s.car.ambient && s.car.state === 'parked');
    if (cands.length) {
      const s = pick(cands), v = s.car;
      const fromL = chance(0.5);
      const y = s.side === 'N' ? 25.35 : 30.6;
      const p = new Ped({ x: fromL ? -20 : 68, y: s.side === 'N' ? 24.5 : 30.7, side: s.side, type: 'commuter' });
      p.occupation = 'Driver';
      v.ambient = 'claimed';
      p.line(v.x - 0.3, y, { status: 'Walking to their car' }).wait(0.15, 'reach').do(() => { departParked(v); removeAgent(p); });
      addAgent(p);
    }
  }
  updateFixedPeople();
  updateCritters(dt);
  for (let i = G.later.length - 1; i >= 0; i--) if (G.t >= G.later[i].t) { const l = G.later.splice(i, 1)[0]; l.fn(); }
}

export function spawnPed(o = {}) {
  const h = G.minute / 60;
  const type = o.type || pickType(h);
  const side = o.side || (chance(0.55) ? 'N' : 'S');
  const p = new Ped({ x: 0, y: 0, side, type });
  if (type === 'dogwalker') addDog(p);
  if (type === 'jogger' && chance(0.6)) { p.planJog(); addAgent(p); return p; }
  p.planWalk(o.dir || (chance(0.5) ? 1 : -1));
  addAgent(p);
  // couples
  if (chance(0.12) && type !== 'jogger') {
    const q = new Ped({ x: p.x, y: p.y, side, type: 'stroller' });
    q.speed = p.speed; q.x = p.x - (p.plan[0]?.x > p.x ? 0.5 : -0.5); q.y = p.y + (side === 'S' ? 0.25 : 0.35);
    for (const st of p.plan) if (st.type === 'line') q.plan.push({ ...st, x: st.x, y: st.y + (side === 'S' ? 0.25 : 0.35), init: false });
    q.plan.push({ type: 'do', fn: () => removeAgent(q) });
    q.partner = p; p.partner = q;
    addAgent(q);
  }
  return p;
}
function pickType(h) {
  const ks = Object.keys(PED_TYPES);
  let tot = 0;
  const ws = ks.map((k) => {
    const t = PED_TYPES[k];
    let w = t.w;
    if (t.hours) { let on = false; for (let i = 0; i < t.hours.length; i += 2) if (h >= t.hours[i] && h < t.hours[i + 1]) on = true; w *= on ? 2.5 : 0.25; }
    if (k === 'nightowl') w *= h > 21 || h < 5 ? 12 : 0.1;
    tot += w; return w;
  });
  let r = Math.random() * tot;
  for (let i = 0; i < ks.length; i++) { r -= ws[i]; if (r <= 0) return ks[i]; }
  return 'stroller';
}

export function warmPeds() {
  // scatter some pedestrians already mid-walk
  const n = Math.round(PED_RATE[Math.floor(G.minute / 60)] * 6);
  for (let i = 0; i < n; i++) {
    const side = chance(0.55) ? 'N' : 'S';
    const p = new Ped({ x: rnd(-6, 52), y: side === 'S' ? rnd(30.45, 30.95) : rnd(23.75, 25.25), side, type: pickType(G.minute / 60) });
    if (p.type === 'dogwalker') addDog(p);
    p.planWalk(chance(0.5) ? 1 : -1, true);
    addAgent(p);
  }
}
export { planDeparture, spawnCustomer };
