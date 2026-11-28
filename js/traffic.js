// Street traffic: lights, cars, buses, bikes, taxis and the alley trucks.
import { G, LANE_W_Y, LANE_E_Y, PARK_N_Y, PARK_S_Y, STOP_W, STOP_E, L } from './config.js';
import { CAR_COLORS, FIRST, LAST } from './data.js';
import { rnd, rndi, pick, chance, clamp, uid, lerp } from './util.js';
import { W } from './clock.js';
import { log } from './store.js';

// ---------------------------------------------------------------- lights
const CYCLE = [
  ['green', 1.9], ['yellow', 0.25], ['allred', 0.12], ['walk', 0.85], ['flash', 0.3], ['allred2', 0.12],
];
export const TL = { i: 0, t: 0, phase: 'green' };
export function updateLights(dt) {
  TL.t += dt;
  while (TL.t >= CYCLE[TL.i][1]) { TL.t -= CYCLE[TL.i][1]; TL.i = (TL.i + 1) % CYCLE.length; }
  TL.phase = CYCLE[TL.i][0];
}
export const carGo = () => TL.phase === 'green';
export const carLight = () => (TL.phase === 'green' ? 'green' : TL.phase === 'yellow' ? 'yellow' : 'red');
export const pedWalk = () => TL.phase === 'walk';
export const pedLight = () => (TL.phase === 'walk' ? 'walk' : TL.phase === 'flash' ? 'flash' : 'stop');

// ---------------------------------------------------------------- parking
export const parking = [];
for (const x of [2.6, 5.3, 8.0, 10.7, 13.4, 16.1, 27.0, 29.7, 32.4, 35.1, 44.0, 46.7]) parking.push({ x, y: PARK_N_Y, side: 'N', car: null, reserved: null });
for (const x of [2.4, 15.6, 25.2, 27.9, 30.6, 33.3, 36.0, 38.7, 41.4, 44.1]) parking.push({ x, y: PARK_S_Y, side: 'S', car: null, reserved: null });

// ---------------------------------------------------------------- vehicles
const KINDS = {
  car:     { len: 1.9, wid: 0.92, h: 30, vmax: 11 },
  hatch:   { len: 1.6, wid: 0.9, h: 30, vmax: 10.5 },
  suv:     { len: 2.1, wid: 1.0, h: 36, vmax: 10.5 },
  taxi:    { len: 1.9, wid: 0.92, h: 30, vmax: 11.5 },
  van:     { len: 2.3, wid: 1.0, h: 40, vmax: 10 },
  police:  { len: 2.0, wid: 0.95, h: 30, vmax: 13 },
  bus:     { len: 3.6, wid: 1.05, h: 54, vmax: 9 },
  bike:    { len: 0.85, wid: 0.35, h: 34, vmax: 5.2 },
  scooter: { len: 0.95, wid: 0.4, h: 36, vmax: 8 },
  truck:   { len: 3.2, wid: 1.0, h: 52, vmax: 7 },
  garbage: { len: 3.2, wid: 1.05, h: 50, vmax: 6 },
  icecream:{ len: 2.3, wid: 1.0, h: 46, vmax: 7 },
  plow:    { len: 2.6, wid: 1.05, h: 46, vmax: 6.5 },
};
const plate = () => `${rndi(1, 9)}${String.fromCharCode(65 + rndi(0, 25))}${String.fromCharCode(65 + rndi(0, 25))}-${rndi(100, 999)}`;

export function makeVehicle(kind, lane, opts = {}) {
  const k = KINDS[kind];
  const dir = lane === 'E' ? 1 : -1;
  const y = lane === 'E' ? LANE_E_Y : lane === 'W' ? LANE_W_Y : 2.5;
  const x0 = lane === 'alley' ? 54 : dir > 0 ? -22 : 70;
  const v = {
    id: uid(), cls: 'vehicle', kind, lane, dir, x: opts.x ?? x0, y: opts.y ?? y, laneY: y,
    len: k.len, wid: k.wid, h: k.h, vmax: k.vmax * rnd(0.9, 1.1), speed: k.vmax * 0.8,
    color: opts.color || (kind === 'taxi' ? '#f6c90e' : kind === 'police' ? '#f4f6f8' : kind === 'bus' ? '#2f7fd6' : pick(CAR_COLORS)),
    state: 'drive', stopX: null, t: 0, wait: 0, honk: 0, plate: plate(),
    driver: `${pick(FIRST)} ${pick(LAST)}`, ...opts,
  };
  if (kind === 'bus') { v.route = lane === 'E' ? 12 : 7; v.passengers = rndi(4, 22); }
  if (kind === 'bike' || kind === 'scooter') v.rider = G.hooks.makeLook?.();
  G.vehicles.push(v);
  return v;
}

const front = (v) => v.x + v.dir * v.len / 2;
const rear = (v) => v.x - v.dir * v.len / 2;

function spawnClear(lane, x) {
  for (const v of G.vehicles) if (v.lane === lane && Math.abs(v.x - x) < 4) return false;
  return true;
}

const RATE = [0.06, 0.04, 0.03, 0.03, 0.04, 0.1, 0.22, 0.42, 0.52, 0.4, 0.3, 0.32, 0.38, 0.35, 0.32, 0.36, 0.46, 0.55, 0.5, 0.38, 0.3, 0.22, 0.15, 0.09];
let busTimer = { E: 3, W: 9 };
let nextPolice = 0;

export function seedParked() {
  for (const p of parking) {
    if (chance(0.55)) {
      const v = makeVehicle(pick(['car', 'car', 'hatch', 'suv', 'van']), p.side === 'N' ? 'W' : 'E', { x: p.x, y: p.y, state: 'parked', spot: p, ambient: true });
      v.speed = 0; p.car = v;
    }
  }
}

export function updateTraffic(dt) {
  updateLights(dt);
  const hour = Math.floor(G.minute / 60);
  let rate = RATE[hour] * (G.weekend ? (hour < 10 ? 0.5 : 0.9) : 1);
  for (const lane of ['W', 'E']) {
    if (chance(rate * dt)) {
      const r = Math.random();
      const kind = r < 0.5 ? 'car' : r < 0.62 ? 'hatch' : r < 0.74 ? 'suv' : r < 0.84 ? 'taxi' : r < 0.9 ? 'van' : r < (W.rain > 0.3 || W.snow > 0.3 ? 0.9 : 0.96) ? 'bike' : 'scooter';
      const x = lane === 'E' ? -22 : 70;
      if (spawnClear(lane, x)) {
        const v = makeVehicle(kind, lane);
        // ambient parking: some cars look for a spot, the driver walks off
        if (['car', 'hatch', 'suv', 'van'].includes(kind) && chance(0.12)) {
          const spot = freeSpot(lane === 'W' ? 'N' : 'S', v.x, v.dir);
          if (spot) { spot.reserved = v; v.park = spot; v.ambient = true; }
        }
      }
    }
    // buses
    busTimer[lane] -= dt;
    if (busTimer[lane] <= 0) {
      const night = G.minute < 5 * 60 + 30 || G.minute > 23 * 60 + 30;
      busTimer[lane] = night ? rnd(28, 36) : rnd(10, 15);
      const x = lane === 'E' ? -22 : 70;
      if (spawnClear(lane, x)) {
        const v = makeVehicle('bus', lane);
        v.stopAt = lane === 'E' ? L.busStopS + 0.5 : L.busStopN + 0.5;
        v.bayY = lane === 'E' ? PARK_S_Y : PARK_N_Y;
      }
    }
  }
  if (G.t > nextPolice) {
    nextPolice = G.t + rnd(120, 300);
    if (G.t > 5) { const lane = chance(0.5) ? 'E' : 'W'; const v = makeVehicle('police', lane); v.siren = chance(0.4); if (v.siren) v.vmax *= 1.3; }
  }
  if (W.snowCover > 0.25 && chance(dt * 0.025)) { const v = makeVehicle('plow', chance(0.5) ? 'E' : 'W', { color: '#f39c12' }); v.driver = 'City Public Works'; }
  // ice cream truck on warm afternoons
  if (W.temp > 18 && G.minute > 13 * 60 && G.minute < 18 * 60 && chance(dt * 0.004)) makeVehicle('icecream', 'E');

  for (const v of G.vehicles) stepVehicle(v, dt);
  for (let i = G.vehicles.length - 1; i >= 0; i--) {
    const v = G.vehicles[i];
    if (v.state === 'drive' && ((v.dir > 0 && v.x > 72) || (v.dir < 0 && v.x < -24))) {
      if (G.selected === v) G.selected = null;
      G.vehicles.splice(i, 1);
    }
  }
}

export function freeSpot(side, fromX, dir) {
  const c = parking.filter((p) => p.side === side && !p.car && !p.reserved && (p.x - fromX) * dir > 4);
  if (!c.length) return null;
  return pick(c);
}

function leaderGap(v) {
  let best = Infinity, who = null;
  for (const o of G.vehicles) {
    if (o === v || o.lane !== v.lane) continue;
    if (o.state === 'parked' || Math.abs(o.y - v.laneY) > 0.6) continue;
    const g = (rear(o) - front(v)) * v.dir;
    if (g > -0.3 && g < best && (o.x - v.x) * v.dir > 0) { best = g; who = o; }
  }
  return [best, who];
}

function stepVehicle(v, dt) {
  v.t += dt;
  v.honk = Math.max(0, v.honk - dt);
  if (v.state === 'parked') return;
  if (v.state === 'parking') {
    v.pt += dt / 0.45;
    v.y = lerp(v.laneY, v.spot.y, Math.min(1, v.pt));
    v.x += v.dir * v.speed * dt * 0.3;
    v.speed *= 0.9;
    if (v.pt >= 1) {
      v.y = v.spot.y; v.state = 'parked'; v.speed = 0; v.x = v.spot.x;
      v.spot.car = v; v.spot.reserved = null;
      G.hooks.onParked?.(v);
    }
    return;
  }
  if (v.state === 'leaving') {
    // wait for a gap in the lane
    if (v.pt === 0) {
      for (const o of G.vehicles) if (o !== v && o.lane === v.lane && o.state === 'drive') {
        const rel = (v.x - o.x) * v.dir;
        if (rel > -3 && rel < 7) return;
      }
      if (v.spot) { v.spot.car = null; v.spot = null; }
    }
    v.pt += dt / 0.5;
    v.y = lerp(v.fromY, v.laneY, Math.min(1, v.pt));
    v.speed = Math.min(v.vmax * 0.5, v.speed + dt * 10);
    v.x += v.dir * v.speed * dt;
    if (v.pt >= 1) { v.state = 'drive'; v.y = v.laneY; }
    return;
  }
  if (v.state === 'dwell') {
    v.wait -= dt;
    G.hooks.onDwell?.(v, dt);
    if (v.wait <= 0 && !v.hold) {
      if (v.kind === 'bus' || v.kind === 'taxi' && v.bayY) { v.state = 'leaving'; v.fromY = v.y; v.pt = 0; v.stopAt = null; }
      else { v.state = 'drive'; v.stopAt = null; }
      G.hooks.onDepart?.(v);
    }
    return;
  }
  // ---- driving
  let [gap, lead] = leaderGap(v);
  const f = front(v);
  if (v.lane !== 'alley') {
    const line = v.dir < 0 ? STOP_W : STOP_E;
    const dLine = v.dir < 0 ? f - line : line - f;
    if (dLine > -0.05 && dLine < 7) {
      const L2 = carLight();
      const mustStop = L2 === 'red' || (L2 === 'yellow' && dLine > 1.2);
      if (mustStop && !(v.siren)) gap = Math.min(gap, dLine);
    }
  }
  // targeted stop (bus stop, parking spot, drop-off, alley dock)
  let target = null, wantT = Infinity;
  if (v.park) target = v.park.x;
  if (v.stopAt != null) target = v.stopAt;
  if (target != null) {
    const d = (target - v.x) * v.dir;
    if (d < -0.5 && v.park) { v.park.reserved = null; v.park = null; }
    else if (d < 0.08) {
      v.x = target;
      if (v.park) { v.state = 'parking'; v.spot = v.park; v.park = null; v.pt = 0; return; }
      if (v.kind === 'bus' || v.bayY) { v.state = 'parking-bay'; }
      else { v.state = 'dwell'; v.speed = 0; v.wait = v.dwell ?? 0.5; G.hooks.onArrive?.(v); return; }
    } else wantT = Math.max(1.2, v.vmax * clamp(d / 3, 0, 1));
  }
  if (v.state === 'parking-bay') {
    v.y = lerp(v.y, v.bayY, Math.min(1, dt * 5));
    v.speed = 0;
    if (Math.abs(v.y - v.bayY) < 0.03) { v.y = v.bayY; v.state = 'dwell'; v.wait = v.kind === 'bus' ? 0.8 : 0.5; G.hooks.onArrive?.(v); }
    return;
  }
  let want = Math.min(wantT, v.vmax * clamp((gap - 0.45) / 3.5, 0, 1));
  if (W.snowCover > 0.4) want *= 0.75;
  if (want < v.speed) v.speed = Math.max(want, v.speed - dt * 80);
  else v.speed = Math.min(want, v.speed + dt * 18);
  v.x += v.dir * v.speed * dt;
  if (v.speed < 0.3) {
    v.wait += dt;
    if (v.wait > 0.45 && lead && (lead.state === 'dwell') && chance(dt * 4)) { v.honk = 0.25; }
  } else v.wait = 0;
}

// called when a parked car's owner returns
export function departParked(v) {
  if (v.state !== 'parked') return;
  v.state = 'leaving'; v.fromY = v.y; v.pt = 0; v.speed = 0;
}

// alley: deliveries & garbage
export function spawnTruck(kind, opts) {
  const v = makeVehicle(kind, 'alley', opts);
  v.vmax = KINDS[kind].vmax;
  return v;
}

export function logVehicle(msg) { log(msg, 'street'); }
