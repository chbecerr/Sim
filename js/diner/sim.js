// Lucky Star Diner: parties, servers, cooks, tickets, regulars, settings and rare events.
import { G } from '../config.js';
import { rnd, rndi, pick, chance, clamp, dist, weighted, clock, inWindow, uid, money, vrand } from '../util.js';
import { Person, makeLook, addAgent, removeAgent } from '../people.js';
import { initClock, updateCalendar, updateWeather, W, rollWeather } from '../clock.js';
import { updateTraffic, seedParked, parking, makeVehicle, freeSpot, departParked, spawnTruck } from '../traffic.js';
import { updateAmbient, initAmbient, warmPeds, resetAmbient } from '../ambient.js';
import { log } from '../store.js';
import { FIRST, LAST } from '../data.js';
import { logHighlights } from '../features.js';
import { tables, seats, DS, STATIONS, B } from './layout.js';
import { DN } from './state.js';

const MIN = (h, m = 0) => h * 60 + m;
const moment = (m) => G.hooks.moment?.(m);
const sfx = (n, x, y) => G.hooks.sfx?.(n, x, y);

// ---------------------------------------------------------------- menu
// name, price, cook minutes, station, emoji, course
export const MENU = [
  ['Buttermilk Pancakes', 11.95, 5, 'grill', '🥞', 'breakfast'], ['Two Eggs Any Style', 10.95, 4, 'grill', '🍳', 'breakfast'],
  ['Bacon & Eggs', 13.95, 5, 'grill', '🥓', 'breakfast'], ['Belgian Waffle', 12.5, 6, 'grill', '🧇', 'breakfast'],
  ['Denver Omelette', 15.5, 6, 'grill', '🍳', 'breakfast'], ['Cheeseburger Deluxe', 17.5, 8, 'grill', '🍔', 'lunch'],
  ['Patty Melt', 16.25, 8, 'grill', '🥪', 'lunch'], ['Club Sandwich', 15.5, 5, 'range', '🥪', 'lunch'],
  ['Grilled Cheese & Tomato Soup', 12.95, 5, 'range', '🧀', 'lunch'], ['Chicken Tenders', 15.25, 7, 'fryer', '🍗', 'lunch'],
  ['Meatloaf Dinner', 21.25, 6, 'oven', '🍖', 'dinner'], ['Chicken & Waffles', 19.95, 9, 'fryer', '🍗', 'dinner'],
  ['Bowl of Chili', 11.25, 3, 'range', '🌶️', 'dinner'], ['Chef Salad', 14.5, 4, 'prep', '🥗', 'lunch'],
];
const SIDES = [['Fries', 5.5, 4, 'fryer', '🍟'], ['Hash Browns', 5.25, 4, 'grill', '🥔'], ['Onion Rings', 6.95, 4, 'fryer', '🧅']];
const DESSERTS = [['Slice of Apple Pie', 7.5, 1, 'pie', '🥧'], ['Hot Fudge Sundae', 9.5, 3, 'prep', '🍨'], ['Chocolate Milkshake', 7.95, 2, 'soda', '🥤']];
const SONGS = ['“Blue Moon Over Main St.”', '“Jukebox Heart”', '“Cherry Pie Shuffle”', '“Highway 61 Nights”', '“Rockin’ the Counter”', '“Last Call Sweetheart”', '“Neon Rain”'];

// ---------------------------------------------------------------- state
export const D = {
  parties: [], tickets: [], pass: [], dishes: 0, pies: 8, tipsByServer: {},
  hours: { open: 0, close: 1440 }, servers: 3, cooks: 2, priceMult: 1, special: 'Meatloaf Dinner',
  today: null, yesterday: null, roster: [], regularsToday: new Set(),
};
function freshDay() { return { guests: 0, parties: 0, revenue: 0, tips: 0, waitSum: 0, waitN: 0, tkSum: 0, tkN: 0, turns: 0, refills: 0, pies: 0, moodSum: 0, moodN: 0, walkouts: 0, dishes: 0, comps: 0, hourly: new Array(24).fill(0), best: null, critic: null, celeb: null, grade: null, served: {} }; }
D.today = freshDay();
const hours24 = () => D.hours.open === 0 && D.hours.close === 1440;
function openNow(m = G.minute) { if (G.drill) return false; if (hours24()) return true; return m >= D.hours.open && m < D.hours.close; }
export const isOpen = openNow;

// ---------------------------------------------------------------- people
const REGULARS = [
  { name: 'Earl Whitaker', age: 79, t: MIN(6, 10), days: [0, 1, 2, 3, 4, 5, 6], kind: 'solo', order: 'Two Eggs Any Style', coffee: true, note: 'Retired mailman. Reads the paper cover to cover.' },
  { name: 'Lou Marchetti', age: 58, t: MIN(4, 30), days: [1, 2, 3, 4, 5, 6], kind: 'solo', order: 'Bowl of Chili', coffee: true, note: 'Night cab driver on his break.', needs24: true },
  { name: 'Officer Rosa Diaz', age: 41, t: MIN(2, 15), days: [0, 1, 2, 3, 4, 5, 6], kind: 'cops', order: 'Cheeseburger Deluxe', coffee: true, note: 'Graveyard patrol, always with her partner.', needs24: true },
  { name: 'Nurse Tamika Hale', age: 36, t: MIN(7, 40), days: [1, 2, 3, 4, 5], kind: 'nurses', order: 'Belgian Waffle', coffee: true, note: 'Comes in after a 12-hour night shift.' },
  { name: 'Professor Iris Lang', age: 63, t: MIN(15, 10), days: [1, 2, 3, 4], kind: 'solo', order: 'Slice of Apple Pie', coffee: true, note: 'Grades papers in booth 4 with pie and coffee.', booth: true },
  { name: 'Dale Thompson', age: 44, t: MIN(10, 0), days: [0, 6], kind: 'family', order: 'Buttermilk Pancakes', coffee: true, note: 'Weekend pancakes with the kids.' },
];
const KINDS = {
  solo: { size: [1, 1], label: 'Solo diner' }, couple: { size: [2, 2], label: 'Couple' }, family: { size: [3, 4], label: 'Family' },
  friends: { size: [3, 4], label: 'Group of friends' }, trucker: { size: [1, 1], label: 'Long-haul trucker' }, cops: { size: [2, 2], label: 'Cops on break' },
  nurses: { size: [2, 3], label: 'Nurses after a night shift' }, latenight: { size: [2, 4], label: 'Late-night crowd' }, critic: { size: [1, 1], label: 'Quiet solo diner' }, celebrity: { size: [2, 2], label: 'Celebrity & friend' },
};
const drop = (arr, x) => { const i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); };
const FRONT = new Set(['pie', 'soda']);
const RATE = [0.058, 0.065, 0.065, 0.036, 0.022, 0.029, 0.058, 0.101, 0.122, 0.108, 0.079, 0.079, 0.115, 0.108, 0.065, 0.058, 0.058, 0.079, 0.108, 0.101, 0.079, 0.072, 0.072, 0.072];

class Guest extends Person {
  constructor(o) {
    super({ kind: 'guest', x: o.x, y: o.y, look: o.look, name: o.name, speed: o.speed || rnd(1.5, 1.9), age: o.age });
    this.kind = 'guest'; this.party = o.party; this.indoor = false;
    this.status = 'On the way to the Lucky Star';
  }
  update(dt) { super.update(dt); }
}

function makeMember(party, i, x, y) {
  const kid = party.kind === 'family' && i >= 2;
  const age = kid ? rndi(5, 12) : party.kind === 'friends' || party.kind === 'latenight' ? rndi(19, 32) : rndi(22, 75);
  const look = makeLook({ age, scale: kid ? (age < 8 ? 0.62 : 0.74) : undefined });
  if (party.kind === 'cops') { Object.assign(look, { shirt: '#1f2f4a', pants: '#1a2333', hat: 'cap', hatColor: '#111a2b', badge: true, coat: null }); }
  if (party.kind === 'nurses') { Object.assign(look, { shirt: pick(['#4fc3f7', '#81c784', '#9575cd']), pants: '#4fc3f7', coat: null, hat: null }); look.pants = look.shirt; }
  if (party.kind === 'trucker') Object.assign(look, { hat: 'cap', hatColor: pick(['#c62828', '#1565c0', '#2e7d32']), beard: chance(0.6) ? 'full' : null, shirt: pick(['#6d4c41', '#37474f', '#c62828']) });
  if (party.kind === 'celebrity' && i === 0) Object.assign(look, { glasses: true, coat: '#c9a227', hat: 'hat', hatColor: '#111' });
  const name = i === 0 && party.leaderName ? party.leaderName : `${pick(FIRST)} ${i > 0 && party.family ? party.family : pick(LAST)}`;
  const g = new Guest({ x, y, look, name, party, age });
  g.order = null;
  return g;
}

function newParty(kind, opts = {}) {
  const k = KINDS[kind];
  const party = {
    id: uid(), kind, label: k.label, members: [], size: rndi(k.size[0], k.size[1]), state: 'arriving', t0: G.t, mood: rndi(68, 88),
    coffee: chance(kind === 'cops' || kind === 'trucker' || kind === 'nurses' ? 0.9 : G.minute < MIN(11) ? 0.7 : 0.35),
    table: null, ticket: null, claimed: null, refillT: G.t, payBy: chance(0.65) ? 'card' : 'cash', family: pick(LAST), dessert: null,
  };
  for (const k in opts) if (opts[k] !== undefined) party[k] = opts[k];
  D.parties.push(party);
  return party;
}

// spawn a party walking in from somewhere on the street
function spawnParty(kind, opts = {}) {
  const p = newParty(kind, opts);
  const from = opts.from || weighted(['walkL', 'walkR', 'far', 'car'], (f) => ({ walkL: 3, walkR: 3, far: 1.4, car: G.minute < MIN(6) || G.minute > MIN(21) ? 2.5 : 1.5 })[f]);
  if (from === 'car' && !opts.at) {
    const spot = freeSpot('N', 70, -1) || freeSpot('S', -22, 1);
    if (spot) {
      const v = makeVehicle(pick(['car', 'suv', 'hatch', kind === 'trucker' ? 'van' : 'car']), spot.side === 'N' ? 'W' : 'E');
      v.park = spot; spot.reserved = v; v.dinerParty = p; p.car = v; p.state = 'driving';
      return p;
    }
  }
  let x, y;
  if (opts.at) ({ x, y } = opts.at);
  else if (from === 'far') { x = chance(0.5) ? -10 : 58; y = rnd(30.5, 31); }
  else { x = from === 'walkL' ? -10 : 58; y = rnd(23.9, 25.1); }
  placeMembers(p, x, y);
  return p;
}
function placeMembers(p, x, y) {
  for (let i = 0; i < p.size; i++) {
    const g = makeMember(p, i, x - i * 0.45 * Math.sign(x - 20 || 1), y + (i % 2) * 0.3);
    p.members.push(g);
    addAgent(g);
    if (x < 0 || x > 47) g.line(x < 0 ? 0.5 : 46.5, g.y);
    g.go(DS.door.x + (i % 2) * 0.3, DS.door.y + Math.floor(i / 2) * 0.35, { fx: 0, fy: -1 });
    const w = DS.wait[i % DS.wait.length];
    g.go(DS.inside.x + rnd(-0.3, 0.3), DS.inside.y - i * 0.25);
    g.go(w.x, w.y, { fx: w.fx, fy: w.fy });
  }
  p.leader = p.members[0];
  if (p.regular) p.leader.think(`Back at the Lucky Star. ${p.regular.note}`, '👋');
}

// ---------------------------------------------------------------- staff
class Staff extends Person {
  constructor(r) {
    super({ kind: 'staff', staff: true, x: 0, y: 0, look: r.look, name: r.name, speed: rnd(1.8, 2.1) });
    this.kind = 'staff'; this.r = r; this.role = r.role; this.title = r.title; this.uniform = true;
    this.status = 'Arriving for the shift';
    this.served = 0; this.tips = 0;
  }
  onShift() { return inWindow(G.minute, this.r.start, this.r.end); }
  brain() {
    if (!this.started) {
      this.started = true;
      this.go(33.5, 14, { staff: true }).go(DS.backDoor.x, DS.backDoor.y, { staff: true }).wait(0.3, 'reach', { status: 'Tying an apron on' }).do(() => log(`${this.r.icon} ${this.name.split(' ')[0]} (${this.title}) started the shift`, 'staff'));
      return;
    }
    if (!this.onShift() && !this.busy()) return this.goHome();
    if (G.drill) return this.wait(0.5, 'idle');
    if (this.role === 'server') return this.serve();
    if (this.role === 'cook') return this.cook();
    if (this.role === 'dish') return this.dish();
    if (this.role === 'host') return this.hostDuty();
  }
  busy() { return D.parties.some((p) => p.claimed === this) || D.tickets.some((t) => t.cook === this || t.runner === this); }
  goHome() {
    if (this.going) { this.wait(0.3, 'idle').do(() => removeAgent(this)); return; }
    this.r.agent = null; this.carry = null;
    this.think('Shift\'s over. My feet hurt.', '👋');
    log(`${this.r.icon} ${this.name.split(' ')[0]} clocked out${this.tips ? ` with ${money(this.tips)} in tips` : ''}`, 'staff');
    this.go(DS.backDoor.x, DS.backDoor.y, { staff: true }).go(33.5, 14, { staff: true }).go(33.5, 23.6, { staff: true });
    const side = chance(0.5);
    this.go(side ? 0.5 : 46.5, 24.5).line(side ? -12 : 60, 24.5).do(() => removeAgent(this));
    this.going = true;
  }
  goTable(t) { const s = t.serve; return this.go(s.x + rnd(-0.1, 0.1), s.y, { fx: s.fx, fy: s.fy }); }

  // ---- servers juggle tables by priority
  serve() {
    const mine = (p) => !p.claimed || p.claimed === this || p.claimed.dead;
    const ready = D.tickets.find((t) => t.state === 'ready' && !t.runner);
    if (ready) return this.runFood(ready);
    // pick the most overdue table task (wait time + how much the step matters)
    const since = (p) => G.t - ({ seated: p.tSeated, ready: p.tMenu, done: (p.tEat || 0) + (p.eatFor || 0), paying: p.tCheck, atRegister: p.tReg, waiting: p.tWait }[p.state] ?? G.t);
    const cands = [
      ['register', (p) => p.state === 'atRegister' && (!D.hostOn || G.t - p.tReg > 1), 5],       ['check', (p) => p.state === 'done', 3], ['order', (p) => p.state === 'ready', 3], ['greet', (p) => p.state === 'seated', 3.5],
      ['seat', (p) => p.state === 'waiting' && !D.hostOn && G.t - p.tWait > 0.5 && !!pickTable(p), 2],
    ];
    let best = null, bs = -1e9;
    for (const [task, ok, bonus] of cands) for (const q of D.parties) {
      if (!ok(q) || !mine(q)) continue;
      const tt = q.state === 'atRegister' ? DS.register : q.table || DS.wait[0];
      const sc = since(q) + bonus - Math.hypot(tt.x - this.x, tt.y - this.y) * 0.25;
      if (sc > bs) { bs = sc; best = [task, q]; }
    }
    if (best) { best[1].claimed = this; return this[best[0]](best[1]); }
    const refill = D.parties.find((p) => p.coffee && (p.state === 'eating' || p.state === 'ordered') && G.t - p.refillT > 9 && mine(p));
    if (refill) { refill.claimed = this; return this.refill(refill); }
    const dirty = tables.find((t) => t.dirty && !t.busser);
    if (dirty) return this.bus(dirty);
    // side work
    const r = Math.random();
    if (r < 0.35) { const x = rnd(6, 16); this.go(x, 10.4, { fx: 0, fy: 1 }).wait(rnd(0.6, 1.4), 'sweep', { status: pick(['Wiping down the counter', 'Refilling ketchup bottles', 'Rolling silverware', 'Restocking sugar caddies']) }); }
    else if (r < 0.55) this.go(DS.coffee.x, DS.coffee.y, { fx: 0, fy: -1 }).wait(rnd(0.5, 1), 'reach', { status: 'Brewing a fresh pot of coffee' }).do(() => sfx('coffee', 5.5, 9.5));
    else if (r < 0.7) { const g = pick(G.agents.filter((a) => a.kind === 'guest' && a.seat && a.party?.state === 'eating')); if (g) this.go(g.seat.table.serve.x, g.seat.table.serve.y, g.seat.table.serve).wait(0.5, 'talk', { status: `Checking in on ${g.name.split(' ')[0]}` }).do(() => { this.say(pick(['😊', '👍'])); g.party.mood += 3; }); else this.wait(0.5, 'idle'); }
    else this.go(DS.register.x, DS.register.y, DS.register).wait(rnd(0.6, 1.5), 'idle', { status: 'Leaning on the counter' });
  }
  seat(p) {
    const t = pickTable(p);
    if (!t) { p.claimed = null; return this.wait(0.3, 'idle', { status: 'Looking for an open table' }); }
    this.go(DS.wait[0].x - 1, DS.wait[0].y + 0.8, { fx: 1, fy: 0 }).wait(0.25, 'talk', { status: `Seating ${p.leader.name.split(' ')[0]}'s party` }).do(() => { seatParty(p, t); p.claimed = null; });
    this.goTable(t).wait(0.2, 'reach').do(() => { p.menusDropped = true; });
  }
  greet(p) {
    const t = p.table;
    if (p.coffee) this.go(DS.coffee.x, DS.coffee.y, { fx: 0, fy: -1 }).do(() => { this.carry = { cup: true }; });
    this.goTable(t).wait(rnd(0.3, 0.6), 'talk', { status: `Greeting ${t.name}` }).do(() => {
      this.carry = null; p.state = 'menus'; p.tMenu = G.t; p.claimed = null; p.server = this;
      if (p.regular) { this.think(`Morning ${p.leader.name.split(' ')[0]}! The usual?`, '😊'); p.leader.think('You know it.', '☕'); }
      else if (chance(0.4)) this.say('👋');
    });
    if (p.regular || chance(0.55)) {
      // "Know what you'd like?" — order on the spot, saves a trip
      this.wait(rnd(0.5, 0.9), 'clipboard', { status: `Taking the order at ${t.name}` }).do(() => { if (p.state === 'menus' && p.table) { makeTicket(p); this.say('📝'); } });
      this.go(DS.passPick[0].x, DS.passPick[0].y, { fx: 0, fy: -1 }).wait(0.15, 'reach', { status: 'Clipping the ticket to the rail' });
    }
  }
  order(p) {
    this.goTable(p.table).wait(rnd(0.5, 1.0), 'clipboard', { status: `Taking the order at ${p.table.name}` }).do(() => { makeTicket(p); p.claimed = null; this.say('📝'); });
    this.go(DS.passPick[0].x, DS.passPick[0].y, { fx: 0, fy: -1 }).wait(0.15, 'reach', { status: 'Clipping the ticket to the rail' });
  }
  runFood(tk) {
    tk.runner = this; tk.tClaim = G.t;
    const sp = DS.passPick[tk.slot % DS.passPick.length];
    this.go(sp.x, sp.y, { fx: 0, fy: -1 }).wait(0.15, 'reach', { status: `Picking up the order for ${tk.party.table?.name || 'a table'}` }).do(() => {
      drop(D.pass, tk); this.carry = { tray: true };
    });
    this.custom(() => { if (tk.party.table) this.plan.unshift({ type: 'go', x: tk.party.table.serve.x, y: tk.party.table.serve.y, fx: tk.party.table.serve.fx, fy: tk.party.table.serve.fy }); return true; });
    this.wait(0.3, 'reach', { status: 'Serving food' }).do(() => deliver(tk, this));
  }
  check(p) { this.go(DS.register.x, DS.register.y, DS.register).wait(0.2, 'type').goTable(p.table).wait(0.25, 'reach', { status: `Dropping the check at ${p.table.name}` }).do(() => { p.state = 'paying'; p.tCheck = G.t; p.claimed = null; }); }
  card(p) {
    this.goTable(p.table).wait(0.25, 'reach', { status: 'Taking the card' }).do(() => { p.cardTaken = true; this.carry = { papers: true }; });
    this.go(DS.register.x, DS.register.y, DS.register).wait(0.35, 'type', { status: 'Running the card' }).do(() => sfx('register', 17.5, 11));
    this.goTable(p.table).wait(0.2, 'reach').do(() => { this.carry = null; settle(p, this); p.claimed = null; });
  }
  register(p) { this.go(DS.register.x, DS.register.y, DS.register).wait(0.4, 'type', { status: 'Ringing up at the register' }).do(() => { settle(p, this); p.claimed = null; sfx('register', 17.5, 11); }); }
  refill(p) {
    this.go(DS.coffee.x, DS.coffee.y, { fx: 0, fy: -1 }).do(() => { this.carry = { cup: true }; });
    this.goTable(p.table).wait(0.2, 'reach', { status: `Topping off coffee at ${p.table.name}` }).do(() => { this.carry = null; p.refillT = G.t; p.claimed = null; D.today.refills++; p.mood += 2; p.leader?.say('☕'); });
  }
  bus(t) {
    t.busser = this;
    this.goTable(t).wait(0.5, 'reach', { status: `Bussing ${t.name}` }).do(() => { this.carry = { cardboard: true }; const n = t.dirty; t.dirty = 0; t.busser = null; this.bussed = n; });
    this.go(DS.dishDrop.x, DS.dishDrop.y, { fx: 0, fy: -1, staff: true }).wait(0.2, 'reach', { status: 'Dropping dishes at the dish pit' }).do(() => { this.carry = null; D.dishes += this.bussed || 2; });
  }

  // ---- cooks work the ticket rail
  cook() {
    const tk = D.tickets.find((t) => t.state === 'queued');
    if (!tk) {
      const r = Math.random();
      if (r < 0.55) this.go(rnd(7.5, 9.5), 6.4, { fx: 0, fy: -1 }).wait(rnd(0.8, 1.6), 'sweep', { status: 'Scraping down the flat-top' });
      else if (r < 0.9) this.go(STATIONS.prep[0].x, STATIONS.prep[0].y, { fx: 0, fy: -1 }).wait(rnd(1, 2), 'slice', { status: pick(['Prepping onions', 'Cracking eggs for the rush', 'Portioning hash browns', 'Making a batch of chili']) });
      else this.go(DS.walkin.x, DS.walkin.y, { fx: 0, fy: -1 }).wait(rnd(0.5, 1), 'reach', { status: 'Grabbing stock from the walk-in' });
      return;
    }
    tk.state = 'cooking'; tk.cook = this; tk.tStart = G.t;
    // pie and soda are grabbed by the server out front; the line cooks the rest
    const hot = tk.items.filter((i) => !FRONT.has(i[3]));
    const st = hot[0][3];
    const opts = STATIONS[st] || STATIONS.grill;
    const spot = opts.reduce((a, b) => (Math.hypot(b.x - this.x, b.y - this.y) < Math.hypot(a.x - this.x, a.y - this.y) ? b : a));
    const time = Math.max(...hot.map((i) => i[2])) * 0.8 + hot.length * 0.35;
    this.go(spot.x, spot.y, { fx: 0, fy: -1, staff: true });
    this.custom((me, dt, s) => {
      s.t = (s.t || 0) + (G.outage ? 0 : dt);
      this.anim = 'slice'; this.status = G.outage ? 'Waiting for the power — the grill is cold' : `Cooking ${tk.items.map((i) => i[4]).join(' ')} for ${tk.party.table?.name || 'a table'}`;
      for (const it of tk.items) DN.cooking[it[3]] = (DN.cooking[it[3]] || 0) + 1;
      if (!G.outage && vrand() < dt * 0.6) sfx('sizzle', spot.x, spot.y);
      return s.t >= time;
    });
    let slot = 0;
    DS.passDrop.forEach((d, i) => { if (Math.abs(d.x - spot.x) < Math.abs(DS.passDrop[slot].x - spot.x)) slot = i; });
    const drop = DS.passDrop[slot];
    this.go(drop.x, drop.y, { fx: 0, fy: 1, staff: true }).wait(0.15, 'reach', { status: 'Plating up' }).do(() => {
      tk.state = 'ready'; tk.slot = slot; tk.tReady = G.t; D.pass.push(tk);
      this.say('🔔'); sfx('ding', drop.x, 9);
      if (chance(0.15)) this.think(`Order up, ${tk.party.table?.name || 'table'}!`, '🔔');
    });
  }
  dish() {
    const dirty = tables.filter((t) => t.dirty && !t.busser);
    if (dirty.length && (D.dishes < 12 || dirty.length > 2)) return this.bus(dirty[0]);
    if (D.dishes > 0) {
      const sp = pick(DS.sink);
      this.go(sp.x, sp.y, { fx: 0, fy: -1, staff: true });
      this.custom((me, dt, s) => { this.anim = 'scan'; DN.washing = true; this.status = `Washing dishes (${Math.ceil(D.dishes)} left)`; s.t = (s.t || 0) + dt; if (s.t > 0.22) { s.t = 0; if (D.dishes > 0) { D.dishes = Math.max(0, D.dishes - 1); D.today.dishes++; } } return D.dishes <= 0 || chance(dt * 0.05); });
      this.do(() => { DN.washing = false; });
      return;
    }
    if (chance(0.15)) {
      this.go(DS.backDoor.x, DS.backDoor.y, { staff: true }).do(() => { this.carry = { trash: true }; }).go(28.9, 2.5, { fx: 0, fy: -1, staff: true }).wait(0.3, 'reach', { status: 'Taking out the trash' }).do(() => { this.carry = null; G.dumpsterBump = G.t; });
      return;
    }
    this.go(rnd(15, 22), rnd(6.4, 8.3), { staff: true }).wait(rnd(1, 2), 'mop', { status: pick(['Mopping the kitchen floor', 'Restacking clean plates', 'Scrubbing a stockpot']) });
  }
  hostDuty() {
    const p = D.parties.filter((q) => q.state === 'waiting' && (!q.claimed || q.claimed === this) && pickTable(q)).sort((a, b) => a.t0 - b.t0)[0];
    if (p) {
      const t = pickTable(p);
      if (t) {
        p.claimed = this;
        this.go(DS.wait[0].x - 1.2, DS.wait[0].y + 0.9, { fx: 1, fy: 0 }).wait(0.2, 'talk', { status: `Seating a party of ${p.size}` }).do(() => { this.think(`Party of ${p.size}? Right this way!`, '🙋'); seatParty(p, t); });
        this.goTable(t).wait(0.2, 'reach').do(() => { p.claimed = null; });
        this.go(DS.host.x, DS.host.y, DS.host);
        return;
      }
    }
    const reg = D.parties.find((q) => q.state === 'atRegister' && (!q.claimed || q.claimed === this || q.claimed.dead));
    if (reg) { reg.claimed = this; this.go(DS.register.x, DS.register.y, DS.register).wait(0.4, 'type', { status: 'Ringing up at the register' }).do(() => { settle(reg, this); reg.claimed = null; sfx('register', 17.5, 11); }); return; }
    const plate = D.tickets.find((t) => t.state === 'ready' && !t.runner && G.t - t.tReady > 1.5);
    if (plate && !D.parties.some((q) => q.state === 'waiting')) return this.runFood(plate);
    const chk = D.parties.find((q) => q.state === 'done' && (!q.claimed || q.claimed.dead) && G.t - q.tEat - q.eatFor > 2);
    if (chk && !D.parties.some((q) => q.state === 'waiting')) { chk.claimed = this; return this.check(chk); }
    if (chance(0.3)) { const dirty = tables.find((t) => t.dirty && !t.busser); if (dirty) return this.bus(dirty); }
    this.go(DS.host.x, DS.host.y, DS.host).wait(rnd(0.6, 1.4), 'idle', { status: D.parties.some((q) => q.state === 'waiting') ? 'Waiting for a table to open up' : 'Greeting guests at the door' });
  }
}

// ---------------------------------------------------------------- tables, tickets, money
function pickTable(p) {
  const free = tables.filter((t) => !t.party && !t.dirty && t.cap >= p.size);
  if (!free.length) return null;
  const pref = (t) => {
    let s = t.cap - p.size;
    if (p.size === 1 && t.kind === 'counter') s -= 2;
    if (p.kind === 'family' && t.kind === 'booth') s -= 1.5;
    if (p.regular?.booth && t.name === 'Booth 4') s -= 5;
    if (p.kind === 'celebrity' && t.kind === 'booth') s -= 3;
    return s + vrandSeedless();
  };
  return free.sort((a, b) => pref(a) - pref(b))[0];
}
const vrandSeedless = () => Math.random() * 0.4;
function seatParty(p, t) {
  if (t.party || t.dirty) { t = pickTable(p); if (!t) { p.claimed = null; return false; } }
  p.table = t; t.party = p; p.state = 'seating'; p.tSeat = G.t;
  const wait = G.t - p.tWait;
  D.today.waitSum += wait; D.today.waitN++;
  if (wait > 8) p.mood -= Math.min(20, (wait - 8) * 1.5);
  p.members.forEach((g, i) => {
    const s = t.seats[i % t.seats.length];
    g.clearPlan();
    g.go(s.x, s.y, { fx: s.fx, fy: s.fy }).do(() => { g.seat = s; s.occupant = g; g.chair = false; g.setFace(s.fx, s.fy); g.seated = true; });
  });
}
function makeTicket(p, dessert = false) {
  const items = [];
  const m = G.minute;
  for (const g of p.members) {
    let it;
    if (dessert) it = pick(DESSERTS);
    else if (p.regular && g === p.leader) it = [...MENU, ...DESSERTS].find((x) => x[0] === p.regular.order) || pick(MENU);
    else {
      const course = m < MIN(11) || m > MIN(23) || m < MIN(5) ? (chance(0.7) ? 'breakfast' : 'lunch') : m < MIN(16) ? (chance(0.65) ? 'lunch' : 'breakfast') : (chance(0.55) ? 'dinner' : chance(0.5) ? 'lunch' : 'breakfast');
      const pool = MENU.filter((x) => x[5] === course);
      it = chance(0.22) ? MENU.find((x) => x[0] === D.special) || pick(pool) : pick(pool);
      if (g.age < 13) it = pick(MENU.filter((x) => ['Buttermilk Pancakes', 'Chicken Tenders', 'Grilled Cheese & Tomato Soup'].includes(x[0])));
    }
    g.order = it;
    items.push(it);
    if (!dessert && chance(0.35)) items.push(pick(SIDES));
  }
  const tk = { id: uid(), party: p, items, state: 'queued', t0: G.t, dessert };
  D.tickets.push(tk);
  if (items.every((i) => FRONT.has(i[3]))) { tk.state = 'ready'; tk.slot = DS.passPick.length - 1; tk.tReady = G.t; D.pass.push(tk); }
  p.ticket = tk;
  p.state = 'ordered'; p.tOrder = G.t;
  p.bill = (p.bill || 0) + items.reduce((s, i) => s + i[1], 0) * D.priceMult + (p.coffee && !dessert ? p.size * 3.25 : 0);
  if (dessert) D.today.pies += items.filter((i) => i[3] === 'pie').length;
  for (const it of items) if (it[3] === 'pie') D.pies = Math.max(0, D.pies - 1);
}
function deliver(tk, server) {
  const p = tk.party;
  server.carry = null;
  if (tk.state === 'delivered' || tk.runner !== server) return;
  tk.state = 'delivered'; tk.runner = null;
  drop(D.tickets, tk);
  if (p.state === 'gone' || !p.table) return;
  const wait = G.t - tk.t0;
  D.today.tkSum += wait; D.today.tkN++;
  if (wait > 14) p.mood -= Math.min(18, (wait - 14) * 1.5); else p.mood += 3;
  p.state = 'eating'; p.tEat = G.t; p.eatFor = (tk.dessert ? rnd(5, 9) : rnd(12, 26)) * (p.size === 1 ? 0.8 : 1);
  p.server = p.server || server;
  if (!tk.dessert) p.checkDropped = true;
  for (const g of p.members) g.say(g.order?.[4] || '😋', 1.4);
  if (p.critic && !tk.dessert) p.leader.think('Hmm. Taking notes.', '📝');
}
function settle(p, server) {
  if (p.paid) return;
  p.paid = true;
  const bill = Math.round((p.bill || 0) * 100) / 100;
  const mood = clamp(p.mood, 0, 100);
  const tipPct = clamp(0.08 + (mood - 40) / 300 + (p.regular ? 0.05 : 0) + (D.priceMult > 1.1 ? -0.03 : 0), 0.05, 0.3);
  const tip = Math.round(bill * tipPct * 100) / 100;
  D.today.revenue += bill; D.today.tips += tip; D.today.parties++;
  D.today.moodSum += mood; D.today.moodN++;
  const s = p.server || server;
  if (s) { s.tips = (s.tips || 0) + tip; s.served = (s.served || 0) + p.size; D.today.served[s.name] = (D.today.served[s.name] || 0) + p.size; }
  if (!D.today.best || bill > D.today.best.bill) D.today.best = { name: p.leader.name, bill, size: p.size };
  p.leader.think(`Paid ${money(bill)} + ${money(tip)} tip (${Math.round(tipPct * 100)}%).`, '💵');
  if (p.critic) review(p);
  p.state = 'leaving';
  leave(p, mood > 70 ? pick(['Best pancakes in town.', 'We\'ll be back!', 'Great service.']) : mood < 40 ? pick(['That took forever.', 'Not coming back for a while…']) : 'Not bad.');
}
function review(p) {
  const tk = D.today.tkN ? D.today.tkSum / D.today.tkN : 10;
  const stars = clamp(Math.round((p.mood / 20 + (tk < 12 ? 1 : 0)) * 2) / 2, 1, 5);
  D.today.critic = `${p.leader.name}: ${'★'.repeat(Math.floor(stars))}${stars % 1 ? '½' : ''} (${stars}/5)`;
  log(`📰 That quiet solo diner was ${p.leader.name}, food critic for the City Ledger — ${stars}/5 stars!`, 'event');
  moment({ agent: p.leader, title: `The food critic gives the Lucky Star ${stars}/5 stars`, icon: '📰', weight: 4 });
}
function leave(p, line2) {
  const t = p.table;
  if (t) { t.party = null; t.dirty = Math.max(1, p.size); }
  D.today.turns++;
  D.today.guests += p.size;
  p.leader?.think(line2, line2.includes('back') || line2.includes('Best') ? '😊' : '🙂');
  for (const g of p.members) {
    if (g.dead) continue;
    if (g.seat) { g.seat.occupant = null; g.seat = null; }
    g.seated = false;
    g.clearPlan();
    g.go(DS.inside.x + rnd(-0.3, 0.3), DS.inside.y).go(DS.door.x + rnd(-0.3, 0.3), DS.door.y);
    if (p.car && g === p.leader) { const v = p.car; g.go(v.x - 0.3, v.spot?.side === 'S' ? 30.65 : 25.35).wait(0.2, 'reach').do(() => { departParked(v); for (const m of p.members) removeAgent(m); }); }
    else if (p.car) g.go(p.car.x + rnd(-0.6, 0.6), p.car.spot?.side === 'S' ? 30.7 : 25.3);
    else { const side = chance(0.5); g.go(side ? 0.5 : 46.5, rnd(23.9, 25.1)).line(side ? -10 : 58, g.y).do(() => removeAgent(g)); }
  }
  p.state = 'gone';
}
function walkout(p, why) {
  D.today.walkouts++; (D.today.why ||= {})[why] = (D.today.why[why] || 0) + 1;
  log(`🚪 A party of ${p.size} gave up waiting and left (${why}).`, 'event');
  moment({ agent: p.leader, title: `${p.leader.name.split(' ')[0]}'s party walked out — ${why}`, icon: '🚪', weight: 2 });
  p.leader.think('Forget it, we\'ll go somewhere else.', '😤');
  if (p.table) { p.table.party = null; p.table.dirty = 0; p.table = null; }
  leave(p, 'Too long a wait.');
  D.today.guests -= p.size; D.today.turns--;
}

// ---------------------------------------------------------------- party state machine
function updateParties(dt) {
  for (let i = D.parties.length - 1; i >= 0; i--) {
    const p = D.parties[i];
    if (p.state === 'gone') { if (p.members.every((g) => g.dead)) D.parties.splice(i, 1); continue; }
    if (p.members.some((g) => g.dead) && p.state !== 'leaving') { p.state = 'gone'; if (p.table) { p.table.party = null; p.table = null; } continue; }
    const L = p.leader;
    switch (p.state) {
      case 'arriving': {
        if (L && !L.plan.length && !L.cur && dist(L.x, L.y, DS.inside.x, DS.inside.y) < 5) {
          if (!openNow()) { L.think(G.drill ? 'Fire alarm?! We\'ll come back.' : 'Closed. Darn.', '🔒'); p.state = 'leaving'; leave(p, 'Closed.'); D.today.guests -= p.size; D.today.turns--; break; }
          p.state = 'waiting'; p.tWait = G.t; p.patience = rnd(14, 32) * (p.regular ? 1.8 : 1);
          sfx('chime', 20.9, 22);
          D.today.hourly[Math.floor(G.minute / 60)] += p.size;
          L.think(D.hostOn ? 'Waiting to be seated.' : 'Seat yourself? Don\'t mind if I do.', '🙋');
          if (!D.hostOn) { const t = pickTable(p); if (t) seatParty(p, t); }
        }
        break;
      }
      case 'waiting':
        if ((!D.hostOn ? G.t - p.tWait > 0.4 : G.t - p.tWait > 3) && !p.claimed) { const t = pickTable(p); if (t) { if (D.hostOn) L.think('Sign says seat yourself. Grab that one!', '🪑'); seatParty(p, t); } }
        if (G.t - p.tWait > p.patience) walkout(p, 'no free tables');
        for (const g of p.members) g.status = 'Waiting for a table';
        break;
      case 'seating':
        if (p.members.every((g) => g.seated)) { p.state = 'seated'; p.tSeated = G.t; for (const g of p.members) g.status = 'Settling into the seat'; }
        break;
      case 'seated': case 'menus': case 'ready': case 'ordered': case 'eating': case 'done': case 'paying': {
        if (p.state === 'menus' && G.t - p.tMenu > rnd(2, 5)) { p.state = 'ready'; L.say('🙋', 1.5); }
        if (p.state === 'eating' && G.t - p.tEat > p.eatFor) {
          if (!p.ticket.dessert && chance(0.33)) { makeTicket(p, true); L.think('Can\'t say no to pie.', '🥧'); }
          else if (p.checkDropped) { p.state = 'paying'; p.tCheck = G.t; L.say('🧾', 1.5); }
          else { p.state = 'done'; L.say('💳', 1.5); }
        }
        if (p.state === 'paying' && !p.toRegister) {
          p.toRegister = true;
          for (const g of p.members) {
            g.clearPlan();
            if (g.seat) { g.seat.occupant = null; g.seat = null; }
            g.seated = false;
            if (g !== L) g.go(DS.inside.x + rnd(-0.8, 0.8), DS.inside.y - rnd(0.2, 1.2)).wait(30, 'idle', { status: `Waiting for ${L.name.split(' ')[0]} to pay` });
          }
          if (p.table) { p.table.party = null; p.table.dirty = Math.max(1, p.size); p.table = null; }
          L.go(DS.registerGuest.x, DS.registerGuest.y, DS.registerGuest).do(() => { p.state = 'atRegister'; p.tReg = G.t; });
        }
        if (['seated', 'ready', 'ordered', 'done'].includes(p.state)) { const waited = G.t - (p.state === 'seated' ? p.tSeated : p.state === 'ready' ? p.tMenu : p.state === 'ordered' ? p.tOrder : p.tEat + p.eatFor); if (waited > 8) p.mood -= dt * 1.2; }
        if (p.state === 'seated' && G.t - p.tSeated > (p.patience || 15) + 14 && !p.claimed) { walkout(p, 'nobody came to the table'); break; }
        statusFor(p);
        break;
      }
      case 'atRegister':
        if (L) L.status = 'Paying at the register';
        break;
    }
  }
}
function statusFor(p) {
  const m = { seated: 'Waiting for the server', menus: 'Reading the menu', ready: 'Ready to order', ordered: 'Waiting for food', eating: 'Eating', done: 'Waiting for the check', paying: 'Settling up' }[p.state];
  for (const g of p.members) {
    g.status = p.state === 'eating' && g.order ? `Eating ${g.order[0]}` : m;
    g.anim = g.seated ? (p.state === 'eating' ? 'siteat' : p.state === 'menus' ? 'sitread' : 'sittalk') : g.anim;
  }
}

// ---------------------------------------------------------------- staffing
const NAMES = {};
function staffName(role, i) { const k = role + i; if (!NAMES[k]) NAMES[k] = `${pick(FIRST)} ${pick(LAST)}`; return NAMES[k]; }
const ROLE = { server: { title: 'Server', icon: '🍽️' }, cook: { title: 'Line Cook', icon: '👨‍🍳' }, dish: { title: 'Dishwasher', icon: '🧽' }, host: { title: 'Host', icon: '🛎️' } };
function uniform(role, look) {
  look.coat = null; look.scarf = null; look.bag = null; look.umbrella = null;
  if (role === 'server') Object.assign(look, { shirt: '#e57373', apron: '#ffffff', tag: true, hat: null, skirt: false });
  if (role === 'cook') Object.assign(look, { shirt: '#ffffff', apron: '#eeeeee', hat: 'paper', tag: true, pants: '#37474f' });
  if (role === 'dish') Object.assign(look, { shirt: '#90a4ae', apron: '#546e7a', hat: 'cap', hatColor: '#37474f' });
  if (role === 'host') Object.assign(look, { shirt: '#ffffff', tie: '#c62828', pants: '#2b2d42', tag: true });
  return look;
}
export function buildRoster() {
  const shifts = hours24() ? [[MIN(5, 30), MIN(13, 30)], [MIN(11), MIN(19)], [MIN(16, 30), MIN(0, 30)], [MIN(23, 30), MIN(7, 30)]]
    : D.hours.close <= MIN(16) ? [[D.hours.open - 30, MIN(11)], [MIN(10), D.hours.close + 30]]
      : [[D.hours.open - 30, MIN(13, 30)], [MIN(11), MIN(19)], [MIN(16, 30), D.hours.close + 30]];
  const R = [];
  shifts.forEach(([s, e], si) => {
    const grave = hours24() && si === 3;
    const ns = grave ? Math.max(1, Math.ceil(D.servers / 2)) : D.servers;
    const nc = grave ? Math.max(1, Math.ceil(D.cooks / 2)) : D.cooks;
    for (let i = 0; i < ns; i++) R.push({ role: 'server', start: (s + i * 10 + 1440) % 1440, end: (e + 1440) % 1440, shift: si, i });
    for (let i = 0; i < nc; i++) R.push({ role: 'cook', start: (s + 1440) % 1440, end: (e + 1440) % 1440, shift: si, i });
    if (!grave) R.push({ role: 'dish', start: (s + 30 + 1440) % 1440, end: (e + 1440) % 1440, shift: si, i: 0 });
    if (si === 0 || (!hours24() && si === 2)) R.push({ role: 'host', start: (s + 30 + 1440) % 1440, end: (e - 30 + 1440) % 1440, shift: si, i: 0 });
  });
  for (const r of R) {
    const key = `${r.role}${r.shift}-${r.i}`;
    const old = D.roster.find((o) => o.key === key);
    r.key = key;
    r.name = r.role === 'host' && r.shift === 0 ? 'Gus Kostopoulos' : staffName(r.role, `${r.shift}-${r.i}`);
    r.title = r.role === 'host' && r.shift === 0 ? 'Owner & host' : ROLE[r.role].title;
    r.icon = ROLE[r.role].icon;
    r.look = old?.look || uniform(r.role, makeLook({ age: r.name.startsWith('Gus') ? 62 : rndi(19, 55) }));
    r.agent = old?.agent || null;
  }
  // keep agents of shifts that disappeared until they finish
  D.roster = R;
}
function staffTick() {
  const m = Math.floor(G.minute);
  for (const r of D.roster) {
    if (r.agent && r.agent.dead) r.agent = null;
    if (!r.agent && inWindow(m, (r.start - 8 + 1440) % 1440, (r.end - 5 + 1440) % 1440)) {
      const a = new Staff(r);
      const side = chance(0.5);
      a.x = side ? -10 : 58; a.y = rnd(23.9, 25.1);
      a.line(side ? 0.5 : 46.5, a.y);
      r.agent = addAgent(a);
    }
  }
  D.hostOn = G.agents.some((a) => a.role === 'host' && a.started && !a.going && !a.dead && a.cur?.type !== 'line');
  DN.hostOn = D.hostOn;
}

// ---------------------------------------------------------------- hooks shared with street life
G.hooks.onParked = (v) => {
  if (v.dinerParty) { const p = v.dinerParty; p.state = 'arriving'; placeMembers(p, v.x + 0.4, v.spot.side === 'N' ? 25.4 : 30.6); p.leader.think(`Parked the car (${v.plate}).`, '🅿️'); v.owner = p.leader.name; }
  else if (v.ambient) G.hooks.ambientDriver?.(v);
};
G.hooks.onArrive = (v) => {
  if (v.kind === 'taxi' && v.dropoff) { v.dropoff = false; spawnParty(pick(['couple', 'solo', 'latenight']), { at: { x: v.x, y: 25.5 } }); }
  if (v.kind === 'taxi' && v.pickup) { v.pickup.boarded = true; v.pickup = null; }
  G.hooks.busArrive?.(v);
  if (v.kind === 'truck' && v.dinerDel && !v.unloading) startDelivery(v);
  if (v.kind === 'garbage') { v.hold = true; v.wait = 9999; v.liftT = 0; }
};
G.hooks.onDwell = (v, dt) => {
  if (v.kind === 'garbage' && v.hold) { v.liftT += dt; if (v.liftT > 1.6) { v.hold = false; v.wait = 0; } }
  G.hooks.busDwell?.(v, dt);
};
G.hooks.alight = (x, y) => { if (openNow() && chance(0.06)) { spawnParty(chance(0.7) ? 'solo' : 'couple', { at: { x, y } }); return true; } return 'ped'; };

function startDelivery(v) {
  v.unloading = true; v.hold = true; v.wait = 9999;
  log(`🚚 ${v.logo} is unloading at the back door`, 'delivery');
  const d = new Person({ kind: 'staff', staff: true, x: v.x - 1.3, y: 3.5, speed: 1.8 });
  d.title = `Driver · ${v.logo}`; d.role = 'driver'; d.uniform = true;
  Object.assign(d.look, { shirt: '#8a5a2b', hat: 'cap', hatColor: '#5a3a1b', coat: null });
  for (let i = 0; i < 3; i++) {
    d.go(v.x + v.len / 2 + 0.35, 3.5).wait(0.25, 'reach', { status: 'Grabbing cases of food' }).do(() => { d.carry = { pallet: true, color: v.stripe }; });
    d.go(DS.walkin.x, DS.walkin.y, { staff: true }).wait(0.25, 'reach', { status: 'Stocking the walk-in' }).do(() => { d.carry = null; D.pies = Math.min(8, D.pies + (v.logo.includes('Pie') ? 3 : 0)); });
  }
  d.go(v.x - 1.3, 3.5).do(() => { v.hold = false; v.wait = 0; removeAgent(d); log(`🚚 ${v.logo} delivery done`, 'delivery'); });
  addAgent(d);
}

// ---------------------------------------------------------------- settings & events
export const SETTINGS = [
  { key: 'hours', label: 'Opening hours', def: '0-24', options: [['0-24', 'Open 24 hours'], ['6-22', '6 AM – 10 PM'], ['6-15', 'Breakfast & lunch (6–3)']] },
  { key: 'servers', label: 'Servers per shift', def: 3, hint: 'More servers: faster service, higher wages', options: [[1, '1'], [2, '2'], [3, '3'], [4, '4']] },
  { key: 'cooks', label: 'Cooks per shift', def: 2, hint: 'More cooks: shorter ticket times', options: [[1, '1'], [2, '2'], [3, '3']] },
  { key: 'price', label: 'Menu prices', def: 100, hint: 'Cheaper: busier and better tips. Pricier: fewer guests', options: [[85, 'Bargain −15%'], [100, 'Normal'], [115, 'Upscale +15%'], [130, 'Fancy +30%']] },
  { key: 'special', label: "Today's special", def: 'Meatloaf Dinner', options: MENU.filter((m) => ['Meatloaf Dinner', 'Chicken & Waffles', 'Bowl of Chili', 'Buttermilk Pancakes', 'Patty Melt'].includes(m[0])).map((m) => [m[0], `${m[4]} ${m[0]}`]) },
];
export const MANAGE_NOTE = 'Wages: servers $8/h plus tips, cooks $20/h, dish and host $15/h. Food cost is about 32% of sales. Watch ticket times and walkouts in the Diner tab.';
export function applySetting(key, v, initial) {
  if (key === 'hours') { const [a, b] = String(v).split('-').map(Number); D.hours = { open: a * 60, close: b * 60 }; DN.hours24 = hours24(); }
  else if (key === 'servers') D.servers = +v;
  else if (key === 'cooks') D.cooks = +v;
  else if (key === 'price') D.priceMult = +v / 100;
  else if (key === 'special') { D.special = v; DN.special = v; }
  if (['hours', 'servers', 'cooks'].includes(key) && !initial) buildRoster();
  if (!initial) log(`🗂️ ${SETTINGS.find((s) => s.key === key).label}: ${SETTINGS.find((s) => s.key === key).options.find((o) => String(o[0]) === String(v))?.[1]}`, 'info');
}
export const EVENTS = [
  { id: 'outage', icon: '⚡', label: 'Power outage', desc: 'The grill goes cold; candles come out' },
  { id: 'fire', icon: '🔥', label: 'Grease fire scare', desc: 'Alarm! Everyone out to the sidewalk' },
  { id: 'celebrity', icon: '🌟', label: 'Celebrity visit', desc: 'A famous face grabs a booth' },
  { id: 'critic', icon: '📰', label: 'Food critic', desc: 'An undercover critic orders dinner' },
  { id: 'lostkid', icon: '🧒', label: 'Wandering kid', desc: 'A kid slips away from their family' },
  { id: 'inspection', icon: '📋', label: 'Health inspection', desc: 'An inspector checks the kitchen' },
];
export function triggerEvent(id) {
  if (id === 'outage' && !G.outage) {
    G.outage = { until: G.t + rnd(10, 20) };
    log('⚡ Power outage! The grill goes cold — Gus lights candles on every table.', 'event');
    moment({ x: 12, y: 15, title: 'Power outage — candlelit diner', icon: '🕯️', weight: 4 });
  } else if (id === 'fire' && !G.drill) {
    G.drill = { until: G.t + rnd(6, 9) };
    log('🔥 Grease flare-up on the flat-top! Alarm sounds — everybody out.', 'event');
    sfx('alarm', 8, 6);
    moment({ x: 8.5, y: 6, title: 'Grease fire scare! Everyone evacuates', icon: '🔥', weight: 5 });
    for (const p of D.parties) if (p.state !== 'gone' && p.state !== 'leaving') { if (p.bill) D.today.comps++; p.comped = true; p.state = 'leaving'; leave(p, 'What a night!'); D.today.guests -= p.size; D.today.turns--; }
    D.tickets.length = 0; D.pass.length = 0;
    for (const a of G.agents) if (a.kind === 'staff' && !a.dead && a.started && !a.going) {
      a.clearPlan(); a.carry = null;
      if (a.role === 'cook') a.go(8.5, 6.4, { fx: 0, fy: -1, staff: true }).wait(0.6, 'mist', { status: 'Smothering the flames with the extinguisher!' });
      a.go(DS.inside.x, DS.inside.y).go(rnd(8, 18), rnd(23.9, 25.1)).until(() => !G.drill, 'idle', 20, { status: 'Waiting outside for the all-clear' });
    }
  } else if (id === 'celebrity') {
    const [n, r] = pick([['Vivian Sterling', 'pop star'], ['Marco Valente', 'film actor'], ['Remy Okafor', 'TV chef'], ['Big Earl Jones', 'country singer']]);
    const p = spawnParty('celebrity', { leaderName: n, from: 'walkL', size: 2 });
    p.celeb = `${n} (${r})`; D.today.celeb = p.celeb;
    log(`🌟 ${n}, the ${r}, just walked into the Lucky Star!`, 'event');
    if (p.leader) moment({ agent: p.leader, title: `${n} (${r}) is here for a late bite!`, icon: '🌟', weight: 4 });
  } else if (id === 'critic') {
    const p = spawnParty('critic', { from: 'walkR', leaderName: `${pick(FIRST)} ${pick(LAST)}` });
    p.critic = true;
  } else if (id === 'lostkid') startLostKid();
  else if (id === 'inspection') startInspection();
}
let lost = null;
function startLostKid() {
  const p = D.parties.find((q) => q.kind === 'family' && ['menus', 'ordered', 'eating', 'seated'].includes(q.state) && q.members.length > 2);
  if (!p) { spawnParty('family', { from: 'walkL', size: 4, lostSoon: true }); return; }
  const kid = p.members[p.members.length - 1];
  lost = { p, kid, t: G.t, phase: 'lost' };
  if (kid.seat) { kid.seat.occupant = null; }
  kid.seated = false;
  kid.clearPlan();
  for (const [x, y] of [[22.4, 14.5], [19.5, 12.3], [6, 13.2], [21, 20]]) kid.go(x, y).wait(rnd(0.6, 1.2), 'reach', { status: pick(['Pressing jukebox buttons', 'Exploring the diner', 'Staring at the pie case', 'Looking at the gumball machine']) });
  kid.say('😈'); p.leader.think(`Wait — where did ${kid.name.split(' ')[0]} go?!`, '😟');
  log(`🧒 ${kid.name.split(' ')[0]} slipped away from the table to explore…`, 'event');
  moment({ agent: kid, title: `${kid.name.split(' ')[0]} is on the loose in the diner`, icon: '🧒', weight: 3 });
}
function updateLost() {
  if (!lost) return;
  const { p, kid } = lost;
  if (kid.dead || p.state === 'gone' || p.state === 'leaving') { lost = null; return; }
  if (lost.phase === 'lost' && G.t - lost.t > 2.5) {
    lost.phase = 'fetch';
    const s = G.agents.find((a) => a.role === 'server' && a.started && !a.going && !a.dead) || G.agents.find((a) => a.role === 'host' && !a.dead);
    const seat = kid.seat;
    if (s) { s.clearPlan(); s.go(kid.x + 0.5, kid.y + 0.3).wait(0.4, 'talk', { status: `Walking ${kid.name.split(' ')[0]} back to the table` }).do(() => { s.think('Come on, kiddo — let\'s get you back.', '🙂'); }); }
    kid.clearPlan();
    kid.until(() => !s || dist(s.x, s.y, kid.x, kid.y) < 1.2 || !lost || G.t - lost.t > 6, 'idle', 8);
    if (seat) kid.go(seat.x, seat.y, { fx: seat.fx, fy: seat.fy }).do(() => { kid.seat = seat; seat.occupant = kid; kid.seated = true; p.leader.think(`Stay in your seat, ${kid.name.split(' ')[0]}!`, '😮‍💨'); log(`💛 ${kid.name.split(' ')[0]} is back at the table.`, 'event'); moment({ agent: kid, title: `${kid.name.split(' ')[0]} is safely back at the table`, icon: '💛', weight: 2 }); lost = null; });
  }
}
function startInspection() {
  const p = new Person({ kind: 'staff', staff: true, x: -10, y: 24.4, speed: 1.6, name: `Inspector ${pick(['Halvorsen', 'Mbeki', 'Lindqvist', 'Ortega'])}` });
  p.title = 'City health inspector'; p.role = 'inspector';
  Object.assign(p.look, { coat: '#1f3b57', glasses: true });
  p.line(0.5, 24.4).go(DS.inside.x, DS.inside.y);
  for (const [x, y, s] of [[8.5, 6.4, 'Checking grill temperatures'], [11, 6.4, 'Inspecting the fryer oil'], [DS.walkin.x, DS.walkin.y, 'Reading the walk-in thermometer'], [18.5, 6.4, 'Testing dishwasher sanitizer'], [12, 13.2, 'Looking under the counter'], [19.5, 12.2, 'Checking the restrooms']]) p.go(x, y, { staff: true }).wait(rnd(0.8, 1.5), 'clipboard', { status: s });
  p.do(() => {
    const dirty = tables.filter((t) => t.dirty).length;
    const score = clamp(Math.round(100 - dirty * 3 - Math.max(0, D.dishes - 6) * 1.5 - rnd(0, 7)), 60, 100);
    const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : 'C';
    D.today.grade = `${grade} (${score}/100)`;
    p.think(`Score: ${score}. Grade ${grade}.`, '📋');
    log(`📋 Health inspection: grade ${grade} (${score}/100) — ${grade === 'A' ? 'Gus proudly tapes it to the window' : 'a few things to tidy up'}`, 'event');
    moment({ agent: p, title: `Health inspection: grade ${grade}`, icon: '📋', weight: 3 });
  });
  p.go(DS.inside.x, DS.inside.y).go(DS.door.x, DS.door.y).go(46.5, 24.4).line(58, 24.4).do(() => removeAgent(p));
  addAgent(p);
  log('📋 A health inspector walked in unannounced.', 'event');
  moment({ agent: p, title: 'Surprise health inspection', icon: '📋', weight: 3 });
}

// ---------------------------------------------------------------- main step
let lastMinute = -1, lastDay = -1, songT = 0;
const sched = { events: [], deliveries: [] };
function minuteTick() {
  const m = Math.floor(G.minute);
  if (m === lastMinute) return;
  lastMinute = m;
  staffTick();
  // arrivals
  if (openNow()) {
    let rate = RATE[Math.floor(m / 60)] * Math.pow(D.priceMult, -1.6);
    if (G.weekend && m > MIN(8) && m < MIN(13)) rate *= 1.5;
    if ((G.dow === 5 || G.dow === 6) && (m < MIN(3) || m > MIN(22))) rate *= 1.6;
    if (W.rain > 0.3) rate *= 1.05;
    if (chance(rate) && D.parties.filter((p) => p.state !== 'gone').length < 22) {
      const h = m / 60;
      const kind = weighted(Object.keys(KINDS).filter((k) => !['critic', 'celebrity'].includes(k)), (k) => ({
        solo: 3, couple: 2.5, family: h > 7 && h < 20 ? 1.5 : 0.05, friends: h > 11 ? 1.3 : 0.3, trucker: h < 6 || h > 21 ? 1.2 : 0.3,
        cops: h < 5 || h > 22 ? 0.6 : 0.15, nurses: h > 6.5 && h < 9 ? 1 : 0.05, latenight: h < 4 || h > 22 ? 2.5 : 0,
      })[k]);
      spawnParty(kind);
    }
    // regulars
    for (const r of REGULARS) {
      if (D.regularsToday.has(r.name) || !r.days.includes(G.dow) || (r.needs24 && !hours24())) continue;
      if (m >= r.t && m < r.t + 25 && chance(0.15)) {
        D.regularsToday.add(r.name);
        if (!chance(0.88)) continue;
        const p = spawnParty(r.kind, { regular: r, leaderName: r.name, size: r.kind === 'solo' ? 1 : undefined, coffee: r.coffee });
        if (p.leader) moment({ agent: p.leader, title: `Regular ${r.name.split(' ')[0]} is here — "${r.note}"`, icon: '⭐', weight: 1.5 });
      }
    }
  }
  // deliveries & garbage in the alley
  for (const d of sched.deliveries) if (!d.done && m >= d.t && m < d.t + 20) { d.done = true; spawnTruck('truck', { dinerDel: true, color: '#f4f4f4', stopAt: 20.4, logo: d.name, stripe: d.color }); }
  for (const e of sched.events) if (!e.done && m >= e.t && m < e.t + 20) { e.done = true; triggerEvent(e.id); }
  // jukebox
  if (songT <= 0 && D.parties.some((p) => p.state === 'eating') && chance(0.08)) { DN.song = pick(SONGS); songT = 3; const g = pick(G.agents.filter((a) => a.kind === 'guest' && a.seated)); if (g) g.think(`Put ${DN.song} on the jukebox.`, '🎵'); }
  songT -= 1; if (songT < -6) DN.song = null;
  // labor
  D.today.labor = (D.today.labor || 0) + G.agents.filter((a) => a.kind === 'staff' && a.started && !a.going && a.role !== 'driver' && a.role !== 'inspector').reduce((s, a) => s + ({ cook: 20, server: 8, dish: 15, host: 15 }[a.role] ?? 15) / 60, 0);
}
function newDay() {
  D.regularsToday = new Set();
  sched.deliveries = [
    { t: MIN(5, 15), name: 'Valley Farm Eggs & Dairy', color: '#4a90d9' },
    { t: MIN(9, 40), name: 'Corner Bakery Pie Co.', color: '#e8a33d' },
    { t: MIN(14, 20), name: 'Harbor Fresh Meats', color: '#b84a3a' },
  ];
  sched.events = [];
  for (const [id, p] of [['outage', 0.05], ['fire', 0.04], ['celebrity', 0.1], ['critic', 0.12], ['lostkid', 0.15], ['inspection', 0.08]]) if (chance(p)) sched.events.push({ id, t: rndi(MIN(7), MIN(22)) });
  if (!hours24()) for (const e of sched.events) e.t = clamp(e.t, D.hours.open + 30, D.hours.close - 60);
}
export function step(dt) {
  const prevDay = G.day;
  G.t += dt;
  updateCalendar();
  if (G.day !== prevDay) rollDay();
  if (G.day !== lastDay) { lastDay = G.day; newDay(); }
  updateWeather(dt);
  updateTraffic(dt);
  minuteTick();
  updateAmbient(dt);
  DN.cooking = {};
  for (const a of G.agents) if (!a.dead) a.update(dt);
  if (G.agents.some((a) => a.dead)) G.agents = G.agents.filter((a) => !a.dead);
  updateParties(dt);
  // watchdog: staff who left mid-task hand their tickets back
  for (const tk of D.tickets) {
    if (tk.state === 'cooking' && (!tk.cook || tk.cook.dead || G.t - tk.tStart > 45)) { tk.state = 'queued'; tk.cook = null; }
    if (tk.runner && (tk.runner.dead || G.t - tk.tClaim > 40)) { tk.runner.carry = null; tk.runner = null; if (!D.pass.includes(tk)) D.pass.push(tk); tk.tReady = G.t; }
  }
  for (const q of D.parties) if (q.claimed?.dead) q.claimed = null;
  for (const t of tables) if (t.busser?.dead || (t.busser && !t.dirty)) t.busser = null;
  updateLost();
  if (G.outage && G.t >= G.outage.until) { G.outage = null; log('💡 Power is back. The flat-top sizzles to life.', 'event'); }
  if (G.drill && G.t >= G.drill.until) { G.drill = null; log('✅ All clear — the fire\'s out and the doors are open.', 'event'); }
  DN.pass = D.pass; DN.pies = D.pies; DN.dishes = D.dishes; DN.tickets = D.tickets.filter((t) => t.state !== 'ready').length;
  DN.open = openNow();
  if (D.pies < 3 && chance(dt * 0.02)) D.pies = 8;
}
export function advance(simMinutes) { const n = Math.round(simMinutes / 0.05); for (let k = 0; k < n; k++) step(0.05); }

function rollDay() {
  const t = D.today;
  if (t.parties) {
    log(`📊 Day closed: ${t.guests} guests, ${money(t.revenue)} in sales, ${money(t.tips)} in tips`, 'day');
    const d = new Date(G.date); d.setDate(d.getDate() - 1);
    G.hooks.recap?.(buildRecap(t, G.day - 1, d));
  }
  D.yesterday = t; D.today = freshDay();
}
export function buildRecap(t, dayIdx, date) {
  const best = Object.entries(t.served).sort((a, b) => b[1] - a[1])[0];
  const standouts = [];
  if (best) standouts.push({ icon: '🍽️', name: best[0], why: `served the most guests (${best[1]})` });
  if (t.best) standouts.push({ icon: '💵', name: t.best.name, why: `biggest check: ${money(t.best.bill)} for ${t.best.size}` });
  if (t.critic) standouts.push({ icon: '📰', name: 'Food critic', why: t.critic });
  if (t.celeb) standouts.push({ icon: '🌟', name: t.celeb, why: 'stopped by for a bite' });
  if (t.grade) standouts.push({ icon: '📋', name: 'Health inspection', why: `grade ${t.grade}` });
  const profit = t.revenue * 0.68 - (t.labor || 0);
  return {
    title: `Lucky Star Diner — ${date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`,
    kicker: `Day ${dayIdx + 1} recap`,
    kpis: [['Guests', t.guests], ['Sales', money(t.revenue)], ['Tips', money(t.tips)], ['Avg ticket time', t.tkN ? `${(t.tkSum / t.tkN).toFixed(1)} min` : '—'], ['Rating', t.moodN ? `${(t.moodSum / t.moodN / 20).toFixed(1)}★` : '—'], ['Est. profit', money(profit)]],
    standouts, events: logHighlights(dayIdx, ['event', 'visitor', 'delivery', 'staff']).filter((e) => !e.includes('started the shift') && !e.includes('clocked out')),
  };
}
export const recapNow = () => buildRecap(D.today, G.day, G.date);

// ---------------------------------------------------------------- start / jump
function clearAll() {
  G.agents = []; G.vehicles = []; G.fx = []; G.selected = null; G.follow = false;
  D.parties = []; D.tickets = []; D.pass = []; D.dishes = 0;
  for (const t of tables) { t.party = null; t.dirty = 0; t.busser = null; }
  for (const s of seats) s.occupant = null;
  for (const p of parking) { p.car = null; p.reserved = null; }
  for (const r of D.roster) r.agent = null;
  lastMinute = -1; lost = null; G.outage = null; G.drill = null;
}
function warm() {
  // put on-shift staff at their posts and fill a plausible number of tables
  for (const r of D.roster) {
    if (!inWindow(G.minute, r.start, (r.end - 5 + 1440) % 1440)) continue;
    const a = new Staff(r); a.started = true;
    const pos = r.role === 'cook' ? pick(STATIONS.grill) : r.role === 'dish' ? DS.sink[0] : r.role === 'host' ? DS.host : { x: rnd(7, 16), y: 10.4 };
    a.x = pos.x; a.y = pos.y; r.agent = addAgent(a);
  }
  if (!openNow()) return;
  const busy = RATE[Math.floor(G.minute / 60)];
  const n = Math.round(tables.length * clamp(busy * 5, 0.1, 0.75));
  for (const t of tables.slice().sort(() => Math.random() - 0.5).slice(0, n)) {
    const kind = t.kind === 'counter' ? 'solo' : t.cap === 4 ? pick(['family', 'friends', 'couple']) : 'couple';
    const p = newParty(kind);
    p.size = Math.min(p.size, t.cap);
    for (let i = 0; i < p.size; i++) { const s = t.seats[i]; const g = makeMember(p, i, s.x, s.y); g.indoor = true; g.seat = s; s.occupant = g; g.seated = true; g.setFace(s.fx, s.fy); p.members.push(g); addAgent(g); }
    p.leader = p.members[0]; p.table = t; t.party = p; p.tWait = G.t - 2; p.tSeated = G.t - rnd(1, 15);
    const st = pick(['menus', 'ordered', 'eating', 'eating', 'eating']);
    p.server = pick(G.agents.filter((a) => a.role === 'server')) || null;
    if (st === 'menus') { p.state = 'menus'; p.tMenu = G.t - rnd(0, 2); }
    else {
      makeTicket(p);
      const tk = p.ticket;
      if (st === 'ordered') { tk.t0 = p.tOrder = G.t - rnd(0, 6); }
      else { drop(D.tickets, tk); p.state = 'eating'; p.checkDropped = true; p.eatFor = rnd(10, 22); p.tEat = G.t - rnd(0, p.eatFor); }
    }
  }
  for (const t of tables) if (!t.party && chance(0.2)) t.dirty = 2;
}
export function startAt(minuteOfDay, dayOffset = 0) {
  clearAll();
  G.t = (G.day + dayOffset) * 1440 + minuteOfDay;
  updateCalendar();
  lastDay = G.day; newDay();
  for (const e of sched.events) if (e.t < minuteOfDay) e.done = true;
  for (const d of sched.deliveries) if (d.t < minuteOfDay - 10) d.done = true;
  resetAmbient();
  seedParked();
  warm();
  warmPeds();
  advance(2);
}
export function initDiner(startDate, minute) {
  G.spills = []; G.signs = []; G.wetMarks = []; G.pallets = [];
  G.building = { ...B };
  G.ad = { name: 'Lucky Star Diner', color: '#c62828', icons: '🥞🍔🥧' };
  G.aframe = ['Pie & coffee', '$7.50'];
  G.hooks.buildingLit = () => (openNow() || G.agents.some((a) => a.kind === 'staff' && a.started && !a.going) ? 1 : 0.15);
  G.hooks.extraLights = (add, k) => {
    add(28.5, 20.6, 170, 60, [255, 80, 80], 0.8 * k);
    add(14, 23.2, 70, 60, [255, 120, 90], 0.5 * k);
    if (G.outage) for (const t of tables) add(t.x, t.y, 24, 18, [255, 190, 90], 0.9);
  };
  G.hooks.extraBloom = (b, k) => { b(28.5, 20.6, 190, 24, [255, 210, 120], 0.5 * k); };
  initClock(startDate, minute);
  initAmbient();
  buildRoster();
  startAt(minute);
}
export function jumpTo(minuteOfDay) {
  const add = minuteOfDay <= G.minute ? 1 : 0;
  if (add) rollDay();
  startAt(minuteOfDay, add);
  if (chance(0.3)) rollWeather();
  log(`⏩ Skipped ahead to ${clock(minuteOfDay)}`, 'info');
}
export function setWeather(type) {
  if (type === 'auto') { W.next = G.t + 1; return; }
  W.type = type; W.next = G.t + 600;
  if (type === 'snow' && W.temp > 1) W.tempOffset = (W.tempOffset || 0) - W.temp;
  log(`🌦️ Weather override: ${type}`, 'weather');
}

// views the art reads
DN.tableView = (f) => {
  const t = tables.find((q) => q.fix === f);
  if (!t) return null;
  if (t.dirty) return { n: t.dirty, dirty: true, candle: !!G.outage };
  const p = t.party;
  if (!p) return G.outage ? { n: 0, candle: true } : null;
  const n = p.members.length;
  return { n, food: p.state === 'eating' ? '🍽️' : null, foods: p.members.map((g) => g.order?.[4]), menu: p.state === 'menus' || p.state === 'ready', water: ['ordered', 'seated'].includes(p.state), coffee: p.coffee && p.state !== 'seated', check: p.state === 'paying' || p.state === 'done', candle: !!G.outage };
};
DN.counterView = (x) => {
  const s = seats.find((q) => q.kind === 'stool' && Math.floor(q.x) === x);
  if (!s) return null;
  const t = s.table;
  if (t.dirty) return { dirty: true };
  const p = t.party;
  if (!p || !s.occupant) return null;
  return { food: p.state === 'eating' ? s.occupant.order?.[4] || '🍽️' : null, menu: p.state === 'menus' || p.state === 'ready', coffee: p.coffee && p.state !== 'seated' };
};

export function soundLevels() {
  const moving = G.vehicles.filter((v) => v.state === 'drive' && v.speed > 1).length;
  const inside = G.agents.filter((a) => a.kind === 'guest' && a.indoor).length;
  const cooking = Object.keys(DN.cooking).length;
  for (const v of G.vehicles) if (v.honk > 0.2 && !v.honked) { v.honked = true; sfx('honk', v.x, v.y); } else if (v.honk <= 0) v.honked = false;
  return { traffic: clamp(moving / 10, 0, 1) * 0.8, chatter: clamp(inside / 30, 0, 1), sizzle: clamp(cooking / 3, 0, 1) * (G.outage ? 0 : 1), rain: W.rain, wind: clamp(W.wind - 0.3, 0, 1) };
}
export { tables };
