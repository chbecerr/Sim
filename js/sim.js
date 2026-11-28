// Simulation driver: stepping, warm start and time jumps.
import { G, STORE_OPEN, STORE_CLOSE } from './config.js';
import { chance, rnd, inWindow } from './util.js';
import { initClock, updateCalendar, updateWeather, W, rollWeather } from './clock.js';
import { updateTraffic, seedParked, parking } from './traffic.js';
import { updateStaffing, warmStaff, resetStaffing } from './staff.js';
import { arrivalRate, spawnCustomer, updateLanes, warmCustomers } from './people.js';
import { updateAmbient, initAmbient, warmPeds, resetAmbient } from './ambient.js';
import { inv, lanes, kiosks, selfQ, deliQ, stats, rollDay, isOpen, log } from './store.js';

const MAX_INSIDE = 48;

export function insideCount() {
  let n = 0;
  for (const a of G.agents) if (a.kind === 'customer' && a.indoor) n++;
  return n;
}

export function step(dt) {
  const prevDay = G.day;
  G.t += dt;
  updateCalendar();
  if (G.day !== prevDay) rollDay();
  updateWeather(dt);
  updateTraffic(dt);
  updateStaffing();
  // customers
  let rate = arrivalRate();
  if (!isOpen()) rate = inWindow(G.minute, STORE_OPEN - 25, STORE_OPEN) ? 0.35 : 0.03;
  if (insideCount() < MAX_INSIDE && chance(rate * dt)) spawnCustomer();
  updateAmbient(dt);
  for (const a of G.agents) if (!a.dead) a.update(dt);
  if (G.agents.some((a) => a.dead)) G.agents = G.agents.filter((a) => !a.dead);
  updateLanes(dt);
  const inside = insideCount();
  if (inside > stats.today.peakInside) stats.today.peakInside = inside;
}

export function advance(simMinutes) {
  // fixed-size sub steps keep things stable at high speed
  let left = simMinutes;
  while (left > 1e-6) {
    const d = Math.min(0.05, left);
    step(d);
    left -= d;
  }
}

function clearDynamic() {
  G.agents = [];
  G.vehicles = [];
  G.fx = [];
  G.spills.length = 0; G.signs.length = 0; G.wetMarks.length = 0; G.pallets.length = 0;
  G.selected = null; G.follow = false;
  for (const l of lanes) { l.queue = []; l.cashier = null; l.closing = false; l.current = null; }
  for (const k of kiosks) { k.current = null; k.help = false; }
  selfQ.queue = []; deliQ.waiting = [];
  for (const p of parking) { p.car = null; p.reserved = null; }
  G.restockRequests?.clear?.();
}

function stockForTime() {
  // shelves are full after the night crew and drain through the day
  const m = G.minute;
  const base = m < 7 * 60 ? 0.97 : m < 12 * 60 ? 0.85 : m < 18 * 60 ? 0.72 : 0.6;
  for (const k in inv) {
    const it = inv[k];
    it.shelf = it.cap * Math.min(1, base + rnd(-0.15, 0.1));
    it.back = it.backCap * rnd(0.3, 0.6);
  }
}

export function startAt(minuteOfDay, date) {
  clearDynamic();
  if (date) initClock(date, 0);
  const day = G.day;
  G.t = day * 1440 + minuteOfDay - 20;
  if (G.t < 0) G.t += 1440;
  updateCalendar();
  resetStaffing();
  resetAmbient();
  stockForTime();
  seedParked();
  warmStaff();
  warmPeds();
  if (isOpen()) warmCustomers(Math.round(arrivalRate() * 16));
  // run a short warm-up so the store is already lively
  const quiet = G.paused;
  advance(20);
  G.paused = quiet;
  G.hooks.onLog?.();
}

export function jumpTo(minuteOfDay) {
  const cur = G.minute;
  let day = G.day;
  if (minuteOfDay <= cur) { day += 1; rollDay(); }
  clearDynamic();
  G.t = day * 1440 + minuteOfDay - 20;
  updateCalendar();
  resetStaffing();
  resetAmbient();
  stockForTime();
  seedParked();
  warmStaff();
  warmPeds();
  if (isOpen()) warmCustomers(Math.round(arrivalRate() * 16));
  if (chance(0.3)) rollWeather();
  advance(20);
  log(`⏩ Skipped ahead to ${String(Math.floor(minuteOfDay / 60)).padStart(2, '0')}:${String(minuteOfDay % 60).padStart(2, '0')}`, 'info');
}

export function initSim(startDate, minute) {
  initClock(startDate, minute);
  initAmbient();
  startAt(minute);
}

export function setWeather(type) {
  if (type === 'auto') { W.next = G.t + 1; return; }
  W.type = type; W.next = G.t + 600;
  if (type === 'snow' && W.temp > 1) W.tempOffset = (W.tempOffset || 0) - (W.temp - 0);
  log(`🌦️ Weather override: ${type}`, 'weather');
}
