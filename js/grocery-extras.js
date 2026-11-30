// Grocery scene: settings, rare events, recap data and ambient sound levels.
import { G, HOURS } from './config.js';
import { rnd, rndi, pick, chance, clamp, dist, money, clock, vrand } from './util.js';
import { lanes, kiosks, selfQ, deliQ, stats, log, isOpen, inv, ROSTER } from './store.js';
import { Customer, Person, addAgent, removeAgent, addKid, makeLook, spawnCustomer, planDeparture } from './people.js';
import { releaseClaims } from './staff.js';
import { randomPublicSpot } from './world.js';
import { W } from './clock.js';
import { logHighlights } from './features.js';

// ---------------------------------------------------------------- settings
export const SETTINGS = [
  { key: 'hours', label: 'Opening hours', def: '7-23', options: [['7-23', '7 AM – 11 PM'], ['6-24', '6 AM – midnight'], ['8-21', '8 AM – 9 PM'], ['0-24', 'Open 24 hours']] },
  { key: 'staff', label: 'Staffing level', def: 1, hint: 'Labor cost vs. lines and empty shelves', options: [[0, 'Lean'], [1, 'Normal'], [2, 'Extra help']] },
  { key: 'price', label: 'Price level', def: 100, hint: 'Pricier: bigger baskets, fewer & grumpier shoppers', options: [[85, 'Discount −15%'], [100, 'Normal'], [115, 'Premium +15%'], [130, 'Expensive +30%']] },
];
export const MANAGE_NOTE = 'Profit = 32% gross margin minus staff wages ($24/h). Watch the Store tab after changing things.';
export function applySetting(key, v, initial) {
  if (key === 'hours') {
    const [a, b] = String(v).split('-').map(Number);
    HOURS.open = a * 60; HOURS.close = b * 60;
    if (!initial) log(`🕒 New opening hours: ${a === 0 && b === 24 ? 'open 24 hours' : `${clock(HOURS.open)}–${b === 24 ? '24:00' : clock(HOURS.close)}`}`, 'store');
  } else if (key === 'staff') {
    G.staffLevel = +v;
    if (!initial) log(`👥 Staffing set to ${['lean', 'normal', 'extra help'][+v]} (takes effect at the next shift changes)`, 'store');
  } else if (key === 'price') {
    G.priceMult = +v / 100;
    if (!initial) log(`🏷️ Prices set to ${v}% of normal`, 'store');
  }
}

// ---------------------------------------------------------------- rare events
export const EVENTS = [
  { id: 'outage', icon: '⚡', label: 'Power outage', desc: 'The lights and registers go down for a while' },
  { id: 'drill', icon: '🚨', label: 'Fire drill', desc: 'Everyone evacuates to the sidewalk' },
  { id: 'celebrity', icon: '🌟', label: 'Celebrity visit', desc: 'A famous shopper causes a stir' },
  { id: 'lostkid', icon: '🧒', label: 'Lost child', desc: 'A kid wanders off from their parent' },
  { id: 'inspection', icon: '📋', label: 'Health inspection', desc: 'An inspector grades the store' },
];
const day = { events: [], biggest: null, longestWait: null, cashiers: {}, celeb: null, grade: null, scheduled: [] };
const moment = (m) => G.hooks.moment?.(m);
const sfx = (n, x, y) => G.hooks.sfx?.(n, x, y);

export function triggerEvent(id) {
  if (id === 'outage') startOutage();
  else if (id === 'drill') startDrill();
  else if (id === 'celebrity') startCelebrity();
  else if (id === 'lostkid') startLostKid();
  else if (id === 'inspection') startInspection();
}

function dequeue(c) {
  for (const l of lanes) { const i = l.queue.indexOf(c); if (i >= 0) l.queue.splice(i, 1); if (l.current === c) l.current = null; }
  const j = selfQ.queue.indexOf(c); if (j >= 0) selfQ.queue.splice(j, 1);
  for (const k of kiosks) if (k.current === c) k.current = null;
  const d = deliQ.waiting.indexOf(c); if (d >= 0) deliQ.waiting.splice(d, 1);
  c.kiosk = null; c.lane = null; c.atServe = false;
}

function startOutage() {
  if (G.outage) return;
  G.outage = { until: G.t + rnd(8, 18) };
  log('⚡ Power outage! Registers and lights are down.', 'event');
  day.events.push('Power outage');
  moment({ x: 17, y: 15, title: 'Power outage — the store goes dark', icon: '⚡', weight: 4 });
  for (const a of G.agents) if (a.indoor && a.cls === 'person' && chance(0.5)) a.think(pick(['Whoa, the power\'s out!', 'Who turned off the lights?', 'Guess I\'ll wait…']), pick(['😱', '🔦', '😬']));
}

function startDrill() {
  if (G.drill) return;
  G.drill = { until: G.t + rnd(8, 12) };
  log('🚨 Fire drill! Everyone out to the sidewalk.', 'event');
  day.events.push('Fire drill');
  sfx('alarm', 17, 15);
  moment({ x: 17, y: 22, title: 'Fire drill — everybody out!', icon: '🚨', weight: 5 });
  releaseClaims();
  for (const s of G.spills) s.claimed = null;
  for (const l of lanes) { l.queue = []; l.current = null; l.cashier = null; l.closing = false; }
  selfQ.queue = []; deliQ.waiting = [];
  for (const k of kiosks) { k.current = null; k.help = false; }
  for (const a of G.agents) {
    if (a.dead || !a.indoor || !(a.kind === 'customer' || a.kind === 'staff')) continue;
    dequeue(a);
    a.clearPlan();
    if (a.kind === 'staff') { a.lane = null; a.atStation = false; a.carry = null; a.fixing = null; }
    if (a.kind === 'customer') { a.cartRef = null; a.wasPhase = a.phase; }
    const x = rnd(3, 15), y = rnd(23.8, 25.2);
    a.go(17.5, 21.3).go(17.4, 23.6).go(x, y, { fx: 0, fy: -1 });
    a.until(() => !G.drill, 'idle', 30, { status: 'Fire drill — waiting outside' });
    a.drilled = true;
    if (chance(0.4)) a.think(pick(['Is this real?!', 'Just a drill, folks.', 'Leaving my cart behind…']), '🚨');
  }
}
function endDrill() {
  G.drill = null;
  log('✅ Fire drill over — doors are open again.', 'event');
  for (const a of G.agents) {
    if (!a.drilled || a.dead) continue;
    a.drilled = false;
    a.clearPlan();
    if (a.kind === 'customer') {
      if (a.wasPhase === 'shop' && chance(0.5)) { a.phase = 'shop'; a.go(17.5, 21.2); a.useCart = false; a.basket = true; a.think('Back to shopping.', '🛒'); }
      else { a.phase = 'gone'; a.think('Forget it, I\'ll come back later.', '🙄'); planDeparture(a, a.exit); }
    }
  }
}

const CELEBS = [['Vivian Sterling', 'Pop star'], ['Marco Valente', 'Film actor'], ['Remy Okafor', 'TV chef'], ['Jules Arden', 'Olympic sprinter'], ['DJ Nova', 'Radio host']];
function startCelebrity() {
  const [name, role] = pick(CELEBS);
  const c = new Customer({ x: chance(0.5) ? -12 : 60, y: 24.4, origin: 'walkN', exit: 'taxi', persona: 'chef', name });
  c.name = name; c.occupation = `Celebrity (${role})`; c.celeb = true;
  Object.assign(c.look, { glasses: true, hat: 'hat', hatColor: '#111', coat: '#c9a227', scarf: '#ffffff' });
  c.mood = 90;
  c.line(c.x < 0 ? 0.5 : 46.5, 24.4);
  addAgent(c);
  day.celeb = `${name} (${role})`;
  log(`🌟 Is that ${name}?! The ${role.toLowerCase()} is heading into FreshMart.`, 'event');
  day.events.push(`Celebrity visit: ${name}`);
  moment({ agent: c, title: `${name} (${role.toLowerCase()}) is shopping here!`, icon: '🌟', weight: 4 });
}
function fans(dt) {
  const c = G.agents.find((a) => a.celeb && !a.dead);
  if (!c || !chance(dt * 1.2)) return;
  const pool = G.agents.filter((a) => !a.celeb && !a.fan && (a.kind === 'customer' || a.kind === 'ped') && !a.hidden && dist(a.x, a.y, c.x, c.y) < 5 && a.indoor === c.indoor);
  const f = pick(pool);
  if (!f) return;
  f.fan = true;
  f.plan.unshift(
    { type: 'go', x: c.x + rnd(-0.8, 0.8), y: c.y + rnd(0.3, 0.9) },
    { type: 'wait', t: rnd(0.4, 0.9), anim: 'reach', status: `Asking ${c.name.split(' ')[0]} for a selfie 📸` },
    { type: 'do', fn: () => { f.say('📸'); sfx('camera', f.x, f.y); f.mood += 10; f.think(`Got a selfie with ${c.name}!!`, '🤩'); c.say(pick(['😎', '✌️', '😊'])); } },
  );
  f.cur = null;
}

// lost child: wanders off, PA announcement, staff finds them, reunion at the front
let lost = null;
function startLostKid() {
  if (lost) return;
  let parent = G.agents.find((a) => a.kind === 'customer' && a.kid && a.indoor && a.phase === 'shop' && !a.kid.dead);
  if (!parent) {
    parent = spawnCustomer('walkN');
    if (!parent) return;
    if (!parent.kid) addKid(parent);
    lost = { parent, kid: parent.kid, phase: 'arriving', t: G.t };
    return;
  }
  beginLost(parent);
}
function beginLost(parent) {
  const kid = parent.kid;
  lost = { parent, kid, phase: 'lost', t: G.t };
  kid.lost = true; kid.plan = []; kid.cur = null;
  wanderKid(kid);
  dequeue(parent);
  parent.clearPlan();
  parent.go(...Object.values(randomPublicSpot())).wait(1.5, 'idle', { status: `Searching for ${kid.name.split(' ')[0]}! 😟` });
  parent.until(() => lost?.phase === 'found', 'idle', 30, { status: `Searching for ${kid.name.split(' ')[0]}! 😟` });
  parent.think(`Where did ${kid.name.split(' ')[0]} go?!`, '😟');
  day.events.push(`Lost child: ${kid.name.split(' ')[0]}`);
  moment({ agent: kid, title: `${kid.name.split(' ')[0]} wandered off from ${parent.name.split(' ')[0]}…`, icon: '🧒', weight: 4 });
}
function wanderKid(kid) {
  for (let i = 0; i < 4; i++) {
    const s = randomPublicSpot();
    kid.plan.push({ type: 'go', x: s.x, y: s.y }, { type: 'wait', t: rnd(0.5, 1.5), anim: 'idle', status: 'Lost and looking for a grown-up 😢' });
  }
  kid.say('😢', 2);
}
function updateLost(dt) {
  if (!lost) return;
  const { parent, kid } = lost;
  if (parent.dead || kid.dead) { if (kid && !kid.dead) kid.lost = false; lost = null; return; }
  if (lost.phase === 'arriving') { if (parent.indoor && parent.phase === 'shop') beginLost(parent); else if (G.t - lost.t > 30) lost = null; return; }
  if (kid.lost && !kid.plan.length && !kid.cur) wanderKid(kid);
  if (lost.phase === 'lost' && G.t - lost.t > 1.5) {
    lost.phase = 'search';
    log(`📢 "Attention shoppers: we have a lost child named ${kid.name.split(' ')[0]}. Staff, please help!"`, 'event');
    const staff = G.agents.filter((a) => a.kind === 'staff' && a.uniform && a.indoor && a.role !== 'cashier' && a.role !== 'driver' && !a.goingHome);
    const r = staff.sort((a, b) => (a.role === 'guard' ? -1 : 0) - (b.role === 'guard' ? -1 : 0))[0];
    if (!r) { lost.phase = 'found'; kid.lost = false; return; }
    lost.helper = r;
    r.clearPlan(); r.carry = null;
    r.custom((me, d) => { const at = r.stepToward(kid.x, kid.y + 0.4, d); r.status = `Looking for ${kid.name.split(' ')[0]}`; return at || dist(r.x, r.y, kid.x, kid.y) < 0.7; });
    r.do(() => { kid.lost = false; kid.plan = []; kid.cur = null; kid.leader = r; r.followers.push(kid); r.think(`Found you, ${kid.name.split(' ')[0]}! Let's find your grown-up.`, '🤝'); kid.say('🥹'); lost.phase = 'escort'; });
    r.go(16.8, 20.6, { fx: 0, fy: 1 });
    r.until(() => lost?.phase === 'found' || !lost, 'idle', 15, { status: 'Waiting at the front with a lost child' });
  }
  if (lost.phase === 'escort') {
    lost.phase = 'meet';
    parent.clearPlan();
    parent.go(17.8, 20.8, { fx: -1, fy: 0 });
    parent.until(() => lost?.phase === 'found', 'idle', 20, { status: `Hurrying to meet ${kid.name.split(' ')[0]}` });
  }
  if (lost.phase === 'meet' && dist(parent.x, parent.y, 17.8, 20.8) < 0.6 && lost.helper && dist(lost.helper.x, lost.helper.y, 16.8, 20.6) < 0.8) reunite();
  if (lost && G.t - lost.t > 25) reunite();
}
function reunite() {
  const { parent, kid, helper } = lost;
  if (helper) helper.followers = helper.followers.filter((k) => k !== kid);
  kid.lost = false; kid.leader = parent;
  if (!parent.followers.includes(kid)) parent.followers.push(kid);
  lost.phase = 'found';
  parent.mood = clamp(parent.mood + 5, 0, 100);
  parent.think(`Oh thank goodness, ${kid.name.split(' ')[0]}! Never wander off again!`, '🥹');
  log(`💛 ${kid.name.split(' ')[0]} is back with ${parent.name.split(' ')[0]}.`, 'event');
  moment({ agent: parent, title: `Reunited: ${kid.name.split(' ')[0]} and ${parent.name.split(' ')[0]}`, icon: '💛', weight: 4 });
  lost = null;
}

function startInspection() {
  if (G.agents.some((a) => a.inspector && !a.dead)) return;
  const p = new Person({ kind: 'staff', staff: true, x: chance(0.5) ? -12 : 60, y: 24.5, speed: 1.6, name: `Inspector ${pick(['Halvorsen', 'Mbeki', 'Lindqvist', 'Ortega', 'Park'])}` });
  p.inspector = true; p.title = 'City health inspector'; p.uniform = false; p.role = 'inspector';
  Object.assign(p.look, { shirt: '#ffffff', coat: '#1f3b57', glasses: true, bag: 'tote', bagColor: '#333' });
  p.status = 'Arriving for a surprise inspection';
  p.line(p.x < 0 ? 0.5 : 46.5, 24.5);
  const stops = [[17.5, 21.2, 'Checking the entrance'], [7.6, 12.5, 'Checking deli temperatures'], [7.6, 16.5, 'Inspecting the bakery'], [15, 10.5, 'Reading cooler thermometers'], [28.5, 13.5, 'Looking over the produce'], [20.5, 6.5, 'Inspecting the back room'], [12.5, 13.5, 'Checking expiry dates']];
  for (const [x, y, s] of stops) p.go(x, y).wait(rnd(0.8, 1.6), 'clipboard', { status: s });
  p.do(() => {
    const empty = Object.values(inv).filter((k) => k.shelf / k.cap < 0.15).length;
    const score = clamp(Math.round(100 - G.spills.length * 8 - empty * 4 - (G.wetMarks.length > 6 ? 3 : 0) - rnd(0, 6)), 55, 100);
    const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : 'C';
    day.grade = `${grade} (${score}/100)`;
    p.think(`Final score: ${score}/100 — grade ${grade}.`, '📋');
    log(`📋 Health inspection complete: grade ${grade} (${score}/100)${empty ? `, ${empty} near-empty shelves noted` : ''}`, 'event');
    day.events.push(`Health inspection: ${grade}`);
    moment({ agent: p, title: `Health inspection result: grade ${grade} (${score}/100)`, icon: '📋', weight: 3 });
  });
  p.go(17.5, 21.2).go(17.4, 23.6).go(46.5, 24.4).line(60, 24.4).do(() => removeAgent(p));
  addAgent(p);
  log(`📋 A health inspector just walked in for a surprise visit.`, 'event');
  moment({ agent: p, title: 'Surprise health inspection!', icon: '📋', weight: 3 });
}

// ---------------------------------------------------------------- per-step upkeep
let lastDay = -1;
G.hooks.tick = (dt) => {
  if (G.day !== lastDay) {
    lastDay = G.day;
    day.scheduled = [];
    const open = HOURS.open, close = Math.min(HOURS.close, 1440);
    for (const [id, p] of [['outage', 0.06], ['drill', 0.05], ['celebrity', 0.12], ['lostkid', 0.2], ['inspection', 0.08]]) if (chance(p)) day.scheduled.push({ id, t: rndi(open + 60, close - 90) });
  }
  for (const s of day.scheduled) if (!s.done && G.minute >= s.t && G.minute < s.t + 30) { s.done = true; triggerEvent(s.id); }
  if (G.outage && G.t >= G.outage.until) { G.outage = null; log('💡 Power is back on.', 'event'); moment({ x: 17, y: 15, title: 'Power restored', icon: '💡', weight: 2 }); }
  if (G.drill && G.t >= G.drill.until) endDrill();
  fans(dt);
  updateLost(dt);
};
G.hooks.paid = (c) => {
  if (!day.biggest || c.spent > day.biggest.spent) day.biggest = { name: c.name, spent: c.spent };
  if (!day.longestWait || c.queueWait > day.longestWait.w) day.longestWait = { name: c.name, w: c.queueWait };
  if (c.spent > 160) G.hooks.moment?.({ agent: c, title: `${c.name.split(' ')[0]} just spent ${money(c.spent)}!`, icon: '💸', weight: 2 });
};
G.hooks.served = (c, cashier) => { if (cashier) day.cashiers[cashier.name] = (day.cashiers[cashier.name] || 0) + 1; };

// ---------------------------------------------------------------- recap
function build(t, dayIdx, date) {
  const sat = t.moodN ? t.mood / t.moodN : 0;
  const profit = t.revenue * 0.32 - t.labor;
  const best = Object.entries(day.cashiers).sort((a, b) => b[1] - a[1])[0];
  const standouts = [];
  if (best) standouts.push({ icon: '🧾', name: best[0], why: `rang up the most shoppers (${best[1]})` });
  if (day.biggest) standouts.push({ icon: '🛒', name: day.biggest.name, why: `biggest basket of the day, ${money(day.biggest.spent)}` });
  if (day.longestWait && day.longestWait.w > 3) standouts.push({ icon: '⏳', name: day.longestWait.name, why: `waited ${Math.round(day.longestWait.w)} minutes in line` });
  if (day.celeb) standouts.push({ icon: '🌟', name: day.celeb, why: 'dropped by and caused a stir' });
  if (day.grade) standouts.push({ icon: '📋', name: 'Health inspection', why: `grade ${day.grade}` });
  return {
    title: `FreshMart — ${date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`,
    kicker: `Day ${dayIdx + 1} recap`,
    kpis: [['Shoppers', t.customers], ['Revenue', money(t.revenue)], ['Avg basket', money(t.tx ? t.revenue / t.tx : 0)], ['Satisfaction', t.moodN ? `${Math.round(sat)}%` : '—'], ['Stock-outs', t.oos], ['Est. profit', money(profit)]],
    standouts, events: logHighlights(dayIdx),
  };
}
G.hooks.dayEnd = (t) => {
  if (!t.tx) return;
  const d = new Date(G.date); d.setDate(d.getDate() - 1);
  G.hooks.recap?.(build(t, G.day - 1, d));
  Object.assign(day, { biggest: null, longestWait: null, cashiers: {}, celeb: null, grade: null, events: [] });
};
export const recapNow = () => build(stats.today, G.day, G.date);

// ---------------------------------------------------------------- sound
let flashed = false;
export function soundLevels() {
  const moving = G.vehicles.filter((v) => v.state === 'drive' && v.speed > 1).length;
  const inside = G.agents.filter((a) => a.kind === 'customer' && a.indoor).length;
  const outside = G.agents.filter((a) => !a.indoor).length;
  if (W.flash > 0.8 && !flashed) { flashed = true; G.hooks.sfx?.('thunder'); } else if (W.flash < 0.2) flashed = false;
  const h = G.minute / 60;
  if (h > 5 && h < 10 && W.rain < 0.2 && vrand() < 0.02) G.hooks.sfx?.('bird', 23, 36);
  for (const v of G.vehicles) if (v.honk > 0.2 && !v.honked) { v.honked = true; G.hooks.sfx?.('honk', v.x, v.y); } else if (v.honk <= 0) v.honked = false;
  return { traffic: clamp(moving / 10, 0, 1), chatter: clamp(inside / 40 + outside / 120, 0, 1), rain: W.rain, wind: clamp(W.wind - 0.3, 0, 1) };
}
export { isOpen };
