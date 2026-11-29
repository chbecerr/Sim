// Store state: inventory, checkouts, statistics, event log.
import { G, HOURS } from './config.js';
import { CATS } from './data.js';
import { clock, rndi } from './util.js';

export const inv = {};
for (const k in CATS) {
  const cap = { deli: 110, bakery: 100, flowers: 40, beer: 140 }[k] || 170;
  inv[k] = { shelf: cap * (0.6 + Math.random() * 0.35), cap, back: cap * 3, backCap: cap * 6, sold: 0, oos: 0 };
}
export const ratio = (k) => inv[k].shelf / inv[k].cap;

const col = (x, y0, n) => Array.from({ length: n }, (_, i) => ({ x, y: y0 - i }));
export const lanes = [0, 1, 2].map((i) => {
  const sx = 10.5 + i * 3;
  return {
    id: i, name: `Lane ${i + 1}`, express: i === 0,
    serve: { x: sx, y: 19.5, fx: -1, fy: 0 },
    cashierPos: { x: sx - 2, y: 19.5, fx: 1, fy: 0 },
    slots: [{ x: sx, y: 19.5 }, ...col(sx, 18.5, 8)],
    queue: [], cashier: null, closing: false, scanT: 0, beeps: 0, current: null,
  };
});
export const kiosks = [20, 22, 24].map((x, i) => ({ id: i, serve: { x: x + 0.5, y: 20.5, fx: 0, fy: -1 }, current: null, light: 0 }));
export const selfQ = {
  slots: [[21.5, 18.4], [22.5, 18.4], [23.5, 18.4], [24.5, 18.4], [25.4, 18.4], [25.5, 17.5], [26.5, 17.5], [27.5, 17.5], [28.5, 17.0]].map(([x, y]) => ({ x, y })),
  queue: [],
};
export const deliQ = { waiting: [] };

export const laneOpen = (l) => l.cashier && l.cashier.atStation && !l.closing;

export const stats = { today: null, yesterday: null, days: [] };
function freshDay() {
  return { labor: 0, revenue: 0, tx: 0, customers: 0, items: 0, mood: 0, moodN: 0, oos: 0, turnedAway: 0, hourly: new Array(24).fill(0), hourlyRev: new Array(24).fill(0), peakInside: 0, deliveries: 0 };
}
stats.today = freshDay();

export function rollDay() {
  const t = stats.today;
  G.hooks.dayEnd?.(t);
  if (t.tx > 0) {
    stats.days.push(t);
    log(`📊 Day closed: ${t.customers} shoppers, revenue $${t.revenue.toFixed(0)}, avg basket $${(t.revenue / Math.max(1, t.tx)).toFixed(2)}`, 'day');
  }
  stats.yesterday = t;
  stats.today = freshDay();
}

export function isOpen(min = G.minute) { return G.drill ? false : min >= HOURS.open && min < HOURS.close; }

export function log(msg, kind = 'info') {
  G.log.unshift({ t: G.minute, day: G.day, msg, kind });
  if (G.log.length > 120) G.log.pop();
  G.hooks.onLog?.();
}
G.hooks.log = log;
export const stamp = () => clock(G.minute);

// supplier deliveries arriving in the back alley
export const DELIVERIES = [
  { at: 5 * 60 + 40, name: 'Green Valley Farms', color: '#4caf50', cats: { fruit: 1, veg: 1, flowers: 0.6 } },
  { at: 6 * 60 + 25, name: 'Sunrise Bakery Supply', color: '#e8a33d', cats: { bakery: 0.8 } },
  { at: 7 * 60 + 50, name: 'Moo Dairy Co.', color: '#4a90d9', cats: { dairy: 1, frozen: 0.6 } },
  { at: 10 * 60 + 15, name: 'FizzCo Beverages', color: '#e0463a', cats: { drinks: 1, beer: 0.8 } },
  { at: 13 * 60 + 40, name: 'Metro Distribution', color: '#7a5cc7', cats: { pantry: 1, canned: 1, breakfast: 1, baking: 0.8, snacks: 1, candy: 0.7 } },
  { at: 6 * 60 + 50, name: 'Harbor Fresh Meats', color: '#b84a3a', cats: { deli: 1 } },
  { at: 16 * 60 + 10, name: 'Harbor Fresh Meats', color: '#b84a3a', cats: { deli: 1 } },
  { at: 15 * 60 + 20, name: 'Green Valley Farms', color: '#4caf50', cats: { fruit: 1, veg: 1, flowers: 0.4 } },
  { at: 21 * 60 + 30, name: 'Metro Distribution', color: '#7a5cc7', cats: { household: 1, personal: 1, pet: 1, baby: 1, snacks: 0.6, drinks: 0.5 } },
];

export function receive(cats, frac) {
  for (const k in cats) {
    const it = inv[k];
    it.back = Math.min(it.backCap, it.back + it.cap * cats[k] * frac * 3);
  }
}

// staff roster: role, name, shift [start,end) in minutes
const hm = (h, m = 0) => h * 60 + m;
export const ROSTER = [
  { role: 'baker', name: 'Marguerite', start: hm(4, 0), end: hm(12, 0) },
  { role: 'stocker', name: 'Dmitri', start: hm(5, 30), end: hm(14, 0) },
  { role: 'produce', name: 'Rosa', start: hm(5, 45), end: hm(14, 15) },
  { role: 'manager', name: 'Dana', start: hm(6, 30), end: hm(15, 30), title: 'Store Manager' },
  { role: 'cashier', name: 'Tyrell', start: hm(6, 45), end: hm(15, 0), lane: 0 },
  { role: 'deli', name: 'Sal', start: hm(7, 30), end: hm(15, 30) },
  { role: 'cashier', name: 'Priyanka', start: hm(9, 0), end: hm(17, 30), lane: 1 , tier: 1 },
  { role: 'porter', name: 'Benny', start: hm(9, 0), end: hm(17, 0) },
  { role: 'guard', name: 'Officer Kowalczyk', start: hm(9, 30), end: hm(21, 30) },
  { role: 'cashier', name: 'Jade', start: hm(11, 0), end: hm(19, 30), lane: 2 , tier: 1 },
  { role: 'stocker', name: 'Luis', start: hm(13, 30), end: hm(22, 0) },
  { role: 'stocker', name: 'Tomasz', start: hm(9, 30), end: hm(18, 0) , tier: 1 },
  { role: 'produce', name: 'Femi', start: hm(13, 0), end: hm(21, 30) , tier: 1 },
  { role: 'baker', name: 'Pierre', start: hm(11, 30), end: hm(19, 30) },
  { role: 'deli', name: 'Keiko', start: hm(14, 0), end: hm(21, 0) , tier: 1 },
  { role: 'manager', name: 'Marcus', start: hm(14, 30), end: hm(23, 30), title: 'Assistant Manager' },
  { role: 'cashier', name: 'Hannah', start: hm(14, 45), end: hm(23, 15), lane: 0 },
  { role: 'cashier', name: 'Oscar', start: hm(16, 0), end: hm(21, 30), lane: 1 , tier: 1 },
  { role: 'cashier', name: 'Rohan', start: hm(8, 0), end: hm(14, 30), lane: 2, tier: 2 },
  { role: 'cashier', name: 'Ines', start: hm(15, 0), end: hm(22, 30), lane: 2, tier: 2 },
  { role: 'stocker', name: 'Kofi', start: hm(11, 0), end: hm(19, 30), tier: 2 },
  { role: 'stocker', name: 'Wendell', start: hm(22, 0), end: hm(6, 30), night: true },
  { role: 'cleaner', name: 'Imani', start: hm(22, 30), end: hm(6, 0), night: true },
  { role: 'stocker', name: 'Gus', start: hm(23, 0), end: hm(7, 0), night: true },
];
export const ROLE_INFO = {
  baker: { title: 'Baker', icon: '🥖' }, stocker: { title: 'Stock Clerk', icon: '📦' }, produce: { title: 'Produce Clerk', icon: '🥬' },
  manager: { title: 'Manager', icon: '📋' }, cashier: { title: 'Cashier', icon: '🧾' }, deli: { title: 'Deli Clerk', icon: '🥩' },
  porter: { title: 'Day Porter', icon: '🧹' }, guard: { title: 'Security', icon: '🛡️' }, cleaner: { title: 'Night Cleaner', icon: '🧽' },
  driver: { title: 'Delivery Driver', icon: '🚚' },
};

export function price(item) { return item[1]; }
export function qtyFor() { return Math.random() < 0.8 ? 1 : rndi(2, 3); }
