// Store staff with shifts and jobs, delivery drivers, spills.
import { G, L, HOURS } from './config.js';
import { CATS } from './data.js';
import { rnd, rndi, pick, chance, dist, inWindow, clock } from './util.js';
import { spots, staffSpots, randomPublicSpot } from './world.js';
import { inv, ratio, lanes, kiosks, selfQ, deliQ, ROSTER, ROLE_INFO, DELIVERIES, receive, log, stats, isOpen } from './store.js';
import { Person, makeLook, UNIFORM, addAgent, removeAgent } from './people.js';
import { spawnTruck } from './traffic.js';
import { W } from './clock.js';

export function uniformLook(c, role) {
  const u = UNIFORM[role] || {};
  return { ...c, shirt: u.shirt || c.shirt, coat: null, scarf: null, bag: null, skirt: false, shorts: false,
    apron: u.apron || null, tie: u.tie || null, tag: !!u.tag, badge: !!u.badge, pants: u.pants || (c.pants === '#2b2b2b' ? c.pants : '#2f3e57'),
    hat: u.hat || (c.hat === 'scarf' ? 'scarf' : null), hatColor: u.hatColor || c.hatColor };
}

G.spills = [];
G.signs = [];
G.wetMarks = [];
G.pallets = [];
const claimed = new Set();
export function releaseClaims() { claimed.clear(); }

export class Staff extends Person {
  constructor(r, o = {}) {
    super({ kind: 'staff', staff: true, x: o.x ?? -18, y: o.y ?? 24.4, speed: rnd(1.8, 2.1), look: makeLook({ female: r.female }), name: r.name + ' ' + pick(['A.', 'B.', 'C.', 'D.', 'F.', 'G.', 'H.', 'K.', 'M.', 'P.', 'R.', 'S.', 'T.', 'V.', 'W.']) });
    this.role = r.role; this.r = r;
    this.title = r.title || ROLE_INFO[r.role].title;
    this.uniform = false;
    this.mood = rndi(65, 95);
    this.tasksDone = 0;
    this.breakTaken = false;
    this.status = 'Commuting to work';
    this.goingHome = false;
    this.breakAt = this.shiftLen() * rnd(0.4, 0.6);
    this.casual = this.look;
  }
  wear(on) {
    this.uniform = on;
    this.look = on ? uniformLook(this.casual, this.role) : this.casual;
  }
  onShift() { return inWindow(G.minute, this.r.start, this.r.end); }
  shiftLeft() { return ((this.r.end - G.minute) + 1440) % 1440; }
  shiftDone() { return ((G.minute - this.r.start) + 1440) % 1440; }
  shiftLen() { return ((this.r.end - this.r.start) + 1440) % 1440; }

  clockIn() {
    const lk = pick(staffSpots.lockers);
    this.go(33.5, 14).go(L.loadDoor[1] + 0.5, 5.5).go(lk.x, lk.y, { fx: 0, fy: -1 });
    this.wait(0.35, 'reach', { status: 'Changing into uniform' }).do(() => {
      this.wear(true); this.clockedIn = true;
      this.think(`Clocked in at ${clock(G.minute)}.`, '⏱️');
      log(`${ROLE_INFO[this.role].icon} ${this.name.split(' ')[0]} (${this.title}) clocked in`, 'staff');
    });
  }
  goHome() {
    this.goingHome = true;
    this.carry = null;
    if (this.lane) { this.lane.cashier = null; this.lane.closing = false; this.atStation = false; this.lane = null; }
    const lk = pick(staffSpots.lockers);
    this.go(lk.x, lk.y, { fx: 0, fy: -1, staff: true }).wait(0.3, 'reach', { status: 'Clocking out' }).do(() => {
      this.wear(false);
      log(`${ROLE_INFO[this.role].icon} ${this.name.split(' ')[0]} clocked out`, 'staff');
      this.think('Shift over. Home time!', '🏠');
    });
    this.go(L.loadDoor[1] + 0.5, 5.5).go(33.5, 14).go(33.5, 23.6);
    const side = chance(0.5) ? -1 : 1, y = rnd(23.8, 25.2);
    this.go(side < 0 ? 0.5 : 46.5, y).line(side < 0 ? -20 : 68, y).do(() => { this.r.agent = null; removeAgent(this); });
  }

  brain() {
    if (!this.clockedIn) return this.clockIn();
    if (this.goingHome) return;
    if (!this.onShift()) {
      if (this.lane) return this.closeLaneThen(() => this.goHome());
      return this.goHome();
    }
    // one break per shift
    if (!this.breakTaken && this.shiftDone() > this.breakAt && this.role !== 'guard') {
      this.breakTaken = true;
      if (this.role === 'cashier' && this.lane) return this.closeLaneThen(() => this.takeBreak());
      return this.takeBreak();
    }
    const fn = this['b_' + this.role];
    if (fn) fn.call(this); else this.wait(1, 'idle');
  }

  takeBreak() {
    const seat = pick(staffSpots.breakSeats);
    this.go(staffSpots.coffee.x, staffSpots.coffee.y, { fx: 0, fy: -1 }).wait(0.25, 'reach', { status: 'Getting coffee' }).do(() => this.say('☕', 1));
    this.go(seat.x, seat.y, { fx: seat.fx, fy: seat.fy }).wait(rnd(10, 15), 'sit', { status: 'On break' }).do(() => this.think('Break\'s over.', null));
  }

  closeLaneThen(next) {
    const l = this.lane;
    l.closing = true;
    this.until(() => l.queue.length === 0, 'idle', 20, { status: `Closing ${l.name} — finishing the line` }).do(() => {
      log(`🔴 ${l.name} closed`, 'lane');
      l.cashier = null; l.closing = false; this.atStation = false; this.lane = null;
      next();
    });
  }

  // ---------------- cashier
  b_cashier() {
    if (!this.lane) {
      const pref = lanes[this.r.lane ?? 0];
      const l = !pref.cashier ? pref : lanes.find((x) => !x.cashier);
      if (!l) return this.b_stocker();
      this.lane = l; l.cashier = this;
      this.go(l.cashierPos.x, l.cashierPos.y, { fx: 1, fy: 0 }).do(() => {
        this.atStation = true;
        log(`🟢 ${l.name} opened (${this.name.split(' ')[0]})`, 'lane');
      });
      return;
    }
    const l = this.lane;
    this.until(() => {
      this.status = l.queue.length ? `Ringing up customers (${l.queue.length} in line)` : 'Waiting for customers';
      if (l.current) this.anim = 'scan';
      return !this.onShift() || (!this.breakTaken && this.shiftDone() > this.breakAt);
    }, 'idle', 2, { fx: 1, fy: 0 });
  }

  // ---------------- manager
  b_manager() {
    // open an extra lane if lines are long
    const longLine = lanes.some((l) => l.cashier && l.queue.length >= 4) || selfQ.queue.length >= 4;
    const free = lanes.find((l) => !l.cashier);
    if (longLine && free && isOpen()) {
      this.lane = free; free.cashier = this;
      this.think(`Lines are long — opening ${free.name}!`, '📣');
      log(`📣 Manager ${this.name.split(' ')[0]} opened ${free.name} to clear the lines`, 'lane');
      G.hooks.moment?.({ agent: this, title: `Lines are long — ${this.name.split(' ')[0]} opens ${free.name}`, icon: '📣', weight: 2 });
      this.go(free.cashierPos.x, free.cashierPos.y, { fx: 1, fy: 0 }).do(() => { this.atStation = true; });
      let calm = 0;
      this.until((me) => {
        const busy = lanes.some((l) => l.cashier && l.queue.length >= 2);
        calm = busy ? 0 : calm + 1;
        return calm > 180 || !this.onShift();
      }, 'scan', 40, { fx: 1, fy: 0, status: `Covering ${free.name}` });
      this.closeLaneThen(() => {});
      return;
    }
    const help = kiosks.find((k) => k.help);
    if (help) {
      this.go(help.serve.x + 0.8, help.serve.y, { fx: -1, fy: 0 }).wait(0.25, 'reach', { status: 'Helping at self-checkout' }).do(() => { help.help = false; this.say('👍'); });
      return;
    }
    const r = Math.random();
    if (r < 0.3) {
      this.go(staffSpots.office.x, staffSpots.office.y, { fx: 0, fy: -1 }).wait(rnd(3, 8), 'type', { status: pick(['Doing the schedule', 'Placing supplier orders', 'Reviewing sales reports', 'Answering emails']) });
    } else if (r < 0.75) {
      const s = randomPublicSpot();
      this.go(s.x, s.y).wait(rnd(0.4, 1.2), 'clipboard', { status: pick(['Checking displays', 'Walking the floor', 'Checking prices', 'Inspecting freshness']) });
    } else if (r < 0.9) {
      const l = pick(lanes.filter((x) => x.cashier && x.cashier !== this) || []);
      if (l) this.go(l.cashierPos.x, l.cashierPos.y - 1.0, { fx: 0, fy: 1 }).wait(0.5, 'talk', { status: `Checking in with ${l.cashier.name.split(' ')[0]}` });
      else this.wait(0.5, 'idle');
    } else {
      this.go(staffSpots.rack[3].x, staffSpots.rack[3].y, { fx: 0, fy: -1 }).wait(1, 'clipboard', { status: 'Counting inventory' });
    }
  }

  // ---------------- stock clerks
  pickRestock(cats, thresh) {
    const req = G.restockRequests;
    if (req) for (const k of req) if (cats.includes(k) && !claimed.has(k) && inv[k].back > 4) { req.delete(k); return k; }
    let best = null, br = thresh;
    for (const k of cats) {
      if (claimed.has(k) || inv[k].back < 4) continue;
      const r = ratio(k);
      if (r < br) { br = r; best = k; }
    }
    return best;
  }
  restock(cat, amount, fromWalkin) {
    claimed.add(cat);
    const src = fromWalkin ? staffSpots.walkin : pick(staffSpots.rack);
    const sp = pick(spots[cat]);
    this.go(src.x, src.y, { fx: 0, fy: -1 }).wait(0.35, 'reach', { status: `Fetching ${CATS[cat].name} from the back` }).do(() => {
      this.carry = { color: CATS[cat].color, cat, big: amount > 40 };
    });
    let moved = 0;
    const take = Math.min(amount, inv[cat].back);
    this.go(sp.x, sp.y, { fx: sp.fx, fy: sp.fy, status: `Restocking ${CATS[cat].name}` });
    this.custom((me, dt, s) => {
      this.setFace(sp.fx, sp.fy);
      this.anim = 'stock';
      this.status = `Restocking ${CATS[cat].name}`;
      const k = inv[cat];
      const d = Math.min(dt * 30, take - moved, k.cap - k.shelf, k.back);
      if (d > 0) { k.shelf += d; k.back -= d; moved += d; }
      return d <= 0.0001 || moved >= take - 0.01;
    });
    this.do(() => { this.carry = null; claimed.delete(cat); this.tasksDone++; if (chance(0.2)) this.think(`${CATS[cat].name} looks great now.`, '✅'); });
    if (chance(0.35)) this.go(staffSpots.baler.x, staffSpots.baler.y, { fx: 1, fy: 0 }).do(() => { this.carry = { cardboard: true }; }).wait(0.25, 'reach', { status: 'Baling cardboard' }).do(() => { this.carry = null; });
  }
  b_stocker() {
    const night = this.r.night;
    const pool = ['dairy', 'drinks', 'frozen', 'beer', 'pantry', 'canned', 'breakfast', 'baking', 'snacks', 'candy', 'household', 'personal', 'pet', 'baby'];
    if (!G.agents.some((a) => a.role === 'produce' && a.clockedIn && !a.goingHome)) pool.push('fruit', 'veg', 'flowers');
    const cat = this.pickRestock(pool, night ? 0.97 : 0.75);
    if (cat) return this.restock(cat, night ? 140 : 100, ['dairy', 'frozen', 'fruit', 'veg', 'beer', 'flowers'].includes(cat));
    // spills need attention
    if (this.handleSpill()) return;
    const r = Math.random();
    if (r < 0.5) {
      const k = pick(pool), sp = pick(spots[k]);
      this.go(sp.x, sp.y, { fx: sp.fx, fy: sp.fy }).wait(rnd(0.5, 1.2), 'stock', { status: `Facing shelves in ${CATS[k].name}` });
    } else if (r < 0.7 && G.pallets.length) {
      this.go(staffSpots.staging[0].x, staffSpots.staging[0].y + 0.6, { fx: 0, fy: -1 }).wait(0.8, 'reach', { status: 'Breaking down a pallet' }).do(() => { G.pallets.shift(); });
    } else {
      this.go(rnd(17, 23), 6.5, { fx: 0, fy: -1 }).wait(rnd(0.6, 1.5), 'clipboard', { status: 'Organizing the stockroom' });
    }
  }
  b_produce() {
    const cat = this.pickRestock(['fruit', 'veg', 'flowers'], 0.8);
    if (cat) return this.restock(cat, 90, true);
    const k = pick(['fruit', 'veg']), sp = pick(spots[k]);
    this.go(sp.x, sp.y, { fx: sp.fx, fy: sp.fy }).wait(rnd(0.5, 1.0), chance(0.5) ? 'mist' : 'stock', { status: chance(0.5) ? 'Misting the greens' : 'Culling bruised produce' });
  }

  // ---------------- deli & bakery
  b_deli() {
    const w = deliQ.waiting.filter((c) => !c.dead);
    deliQ.waiting = w;
    if (w.length) {
      const c = w[0];
      const sy = Math.min(14.5, Math.max(11.5, c.y));
      this.go(5.5, sy, { fx: 1, fy: 0 }).do(() => { this.say('🙋'); c.think(`"What can I get you?" — ${this.name.split(' ')[0]}`, null); });
      this.wait(rnd(0.5, 1.1), 'slice', { status: `Slicing for ${c.name.split(' ')[0]}` }).do(() => {
        c.deliDone = true; deliQ.waiting.splice(deliQ.waiting.indexOf(c), 1); this.say('✅', 0.6);
      });
      return;
    }
    const sp = pick(staffSpots.deli);
    this.go(sp.x, sp.y, { fx: 1, fy: 0 }).wait(rnd(0.4, 1.0), 'slice', { status: pick(['Prepping cold cuts', 'Roasting chickens', 'Wiping the counter', 'Restocking the display']) }).do(() => {
      const k = inv.deli; const d = Math.min(14, k.back, k.cap - k.shelf); if (d > 0) { k.shelf += d; k.back -= d; }
    });
  }
  b_baker() {
    if (ratio('bakery') < 0.95) {
      this.go(5.5, 18.55, { fx: 0, fy: 1 }).wait(rnd(1.4, 2.2), 'bake', { status: 'Baking fresh bread' }).do(() => {
        this.carry = { tray: true }; G.ovenGlow = 1; this.say('🥖');
      });
      const sp = pick(staffSpots.bakery);
      this.go(sp.x, sp.y, { fx: 1, fy: 0 }).wait(0.4, 'stock', { status: 'Shelving warm loaves' }).do(() => {
        this.carry = null; const k = inv.bakery; k.shelf = Math.min(k.cap, k.shelf + 24);
      });
    } else {
      const sp = pick(staffSpots.bakery);
      this.go(sp.x, sp.y, { fx: 1, fy: 0 }).wait(rnd(0.8, 1.6), 'knead', { status: pick(['Kneading dough', 'Glazing donuts', 'Decorating a cake']) });
    }
  }

  // ---------------- cleaning & security
  handleSpill() {
    const sp = G.spills.find((s) => !s.claimed);
    if (!sp) return false;
    sp.claimed = this;
    this.go(sp.x - 0.6, sp.y + 0.1, { fx: 1, fy: 0, status: 'Heading to a spill' }).do(() => {
      this.carry = { mop: true };
      G.signs.push({ x: sp.x + 0.2, y: sp.y + 0.55, until: G.t + 6 });
    });
    this.wait(rnd(1, 1.6), 'mop', { status: 'Mopping up a spill' }).do(() => {
      G.spills.splice(G.spills.indexOf(sp), 1);
      G.wetMarks.push({ x: sp.x, y: sp.y, t: G.t, r: 0.7 });
      this.carry = null; this.think('All clean!', '✨');
    });
    return true;
  }
  b_porter() {
    if (this.handleSpill()) return;
    const r = Math.random();
    if (r < 0.15) {
      this.go(staffSpots.baler.x - 1, staffSpots.baler.y).do(() => { this.carry = { trash: true }; });
      this.go(staffSpots.loadIn.x, staffSpots.loadIn.y).go(staffSpots.dumpster.x, staffSpots.dumpster.y, { fx: 0, fy: -1 }).wait(0.3, 'reach', { status: 'Taking out the trash' }).do(() => { this.carry = null; G.dumpsterBump = G.t; });
    } else if (r < 0.3) {
      // round up carts left near the entrance
      this.go(staffSpots.cartPick.x, staffSpots.cartPick.y + 0.0, { fx: 1, fy: 0 }).wait(0.6, 'reach', { status: 'Lining up carts' });
    } else {
      const s = randomPublicSpot();
      this.go(s.x, s.y).wait(rnd(0.6, 1.4), 'sweep', { status: pick(['Sweeping the floor', 'Dusting shelves', 'Wiping fingerprints off the coolers']) }).do(() => { this.carry = null; });
      this.do(() => { this.carry = { broom: true }; });
    }
  }
  b_cleaner() {
    if (this.handleSpill()) return;
    // serpentine mop across the sales floor rows
    if (!this.mopRow) this.mopRow = 0;
    const rows = [10, 17, 20.5, 21.3, 18.2, 16.6];
    const y = rows[this.mopRow % rows.length];
    const ltr = this.mopRow % 2 === 0;
    this.mopRow++;
    this.do(() => { this.carry = { mop: true, bucket: true }; });
    const xs = ltr ? [7.5, 30.2] : [30.2, 7.5];
    this.go(xs[0], y);
    this.custom((me, dt, s) => {
      s.prog = s.prog || 0;
      this.anim = 'mop'; this.status = 'Mopping the floor';
      const tx = xs[1];
      const arrived = this.stepToward(tx, y, dt * 0.45);
      if (chance(dt * 8)) G.wetMarks.push({ x: this.x, y: this.y, t: G.t, r: 0.45 });
      return arrived;
    });
    if (this.mopRow % rows.length === 0) this.go(staffSpots.coffee.x, staffSpots.coffee.y, { fx: 0, fy: -1 }).wait(rnd(2, 5), 'idle', { status: 'Refilling the mop bucket' });
  }
  b_guard() {
    if (G.minute > HOURS.close - 15 && G.minute < HOURS.close + 30) {
      this.go(16.5, 21.0, { fx: 0, fy: 1 }).wait(2, 'idle', { status: 'Seeing customers out' });
      return;
    }
    const p = chance(0.75) ? pick(staffSpots.guard) : randomPublicSpot();
    this.go(p.x, p.y, { fx: p.fx ?? 0, fy: p.fy ?? 1 }).wait(rnd(1.5, 4), 'idle', { status: pick(['Keeping an eye on things', 'Greeting customers', 'Watching the cameras', 'Patrolling']) }).do(() => {
      if (chance(0.3)) this.say(G.minute < 12 * 60 ? '👋' : '🙂');
    });
  }
}

// --------------------------------------------------------------- delivery drivers
class Driver extends Person {
  constructor(truck, del) {
    super({ kind: 'staff', staff: true, x: truck.x - truck.len / 2 + 0.3, y: 3.5, speed: 1.8 });
    this.role = 'driver'; this.title = `Driver · ${del.name}`;
    this.uniform = true; this.look = uniformLook(this.look, 'driver'); this.truck = truck; this.del = del;
    this.trips = rndi(3, 5);
    this.clockedIn = true;
    this.status = 'Unloading the truck';
    const rearX = truck.x + truck.len / 2 + 0.35;
    for (let i = 0; i < this.trips; i++) {
      const st = staffSpots.staging[i % staffSpots.staging.length];
      this.go(rearX, 3.5, { fx: -1, fy: 0 }).wait(0.25, 'reach', { status: 'Grabbing a pallet' }).do(() => { this.carry = { pallet: true, color: del.color }; });
      this.go(st.x, st.y, { slow: 0.7 }).wait(0.2, 'reach', { status: 'Dropping off stock' }).do(() => {
        this.carry = null;
        receive(del.cats, 1 / this.trips);
        G.pallets.push({ x: st.x, y: st.y, color: del.color, t: G.t });
        if (G.pallets.length > 6) G.pallets.shift();
      });
    }
    this.go(rearX - 0.8, 3.5).do(() => { this.say('📝'); }).wait(0.3, 'clipboard', { status: 'Getting the invoice signed' });
    this.go(truck.x - truck.len / 2 + 0.3, 3.5).do(() => {
      truck.hold = false; truck.wait = 0;
      log(`🚚 ${del.name} delivery complete`, 'delivery');
      removeAgent(this);
    });
  }
}

G.hooks.truckArrive = (v) => {
  if (v.kind === 'truck' && v.del && !v.unloading) {
    v.unloading = true; v.hold = true; v.wait = 9999;
    log(`🚚 ${v.del.name} truck at the loading dock`, 'delivery');
    stats.today.deliveries++;
    addAgent(new Driver(v, v.del));
  }
  if (v.kind === 'garbage') { v.hold = true; v.wait = 9999; v.liftT = 0; log('🗑️ Garbage truck emptying the dumpsters', 'street'); }
};
G.hooks.onDwell = (v, dt) => {
  if (v.kind === 'garbage' && v.hold) {
    v.liftT += dt;
    if (v.liftT > 1.6) { v.hold = false; v.wait = 0; }
  }
  G.hooks.busDwell?.(v, dt);
};

// --------------------------------------------------------------- spills
export function areaName(x, y) {
  if (x >= 25) return 'produce';
  if (x < 8 && y < 19) return y < 15 ? 'the deli' : 'the bakery';
  if (y < 11) return x > 23 ? 'frozen foods' : 'the cooler aisle';
  if (y >= 17) return 'the front end';
  const a = Math.max(1, Math.min(5, Math.round((x - 11) / 3) + 1));
  return `aisle ${a}`;
}
G.hooks.spill = (x, y, who) => {
  if (G.spills.length > 3) return;
  const kinds = [['milk', '#f4f6f8'], ['juice', '#f5a623'], ['pasta sauce', '#c0392b'], ['soda', '#6b3a1e'], ['honey', '#e0a030']];
  const [what, color] = pick(kinds);
  G.spills.push({ x, y, color, what, t: G.t, claimed: null });
  who?.think(`Oops! Dropped a jar of ${what}…`, '😳', 2);
  log(`📢 "Clean-up on ${areaName(x, y)}, please!" (${what} spill)`, 'event');
  G.hooks.moment?.({ x, y, agent: who, title: `Clean-up on ${areaName(x, y)}! (${what} spill)`, icon: '💦', weight: 2 });
};

// --------------------------------------------------------------- scheduling
let lastMinute = -1;
const delDone = new Set();
export function updateStaffing(force = false) {
  const m = Math.floor(G.minute);
  if (m === lastMinute && !force) return;
  lastMinute = m;
  stats.today.labor += G.agents.filter((a) => a.kind === 'staff' && a.uniform && a.role !== 'driver').length * 24 / 60;
  for (const r of ROSTER) {
    if (r.agent && r.agent.dead) r.agent = null;
    const commute = 12;
    if (!r.agent && (r.tier || 0) <= (G.staffLevel ?? 1) && inWindow(m, (r.start - commute + 1440) % 1440, (r.end - 5 + 1440) % 1440)) {
      r.agent = addAgent(new Staff(r, { x: chance(0.5) ? -18 : 66, y: rnd(23.8, 25.2) }));
      const side = r.agent.x < 0 ? 0.5 : 46.5;
      r.agent.line(side, r.agent.y);
    }
  }
  // deliveries
  for (const d of DELIVERIES) {
    const key = G.day + ':' + d.at;
    if (delDone.has(key)) continue;
    if (m >= d.at && m < d.at + 30) {
      delDone.add(key);
      spawnTruck('truck', { del: d, color: '#f4f4f4', stopAt: 25.6, logo: d.name, stripe: d.color });
    }
  }
  const gkey = G.day + ':garbage';
  if (!delDone.has(gkey) && m >= 5 * 60 + 5 && m < 5 * 60 + 30) {
    delDone.add(gkey);
    spawnTruck('garbage', { color: '#3c8d4f', stopAt: 30.4 });
  }
  if (m === HOURS.open && HOURS.open > 0) log('🔓 FreshMart is now OPEN — good morning!', 'store');
  if (HOURS.close < 1440 && m === HOURS.close - 15) log('📢 "Attention shoppers: the store closes in 15 minutes."', 'store');
  if (HOURS.close < 1440 && m === HOURS.close) log('🔒 Doors locked. Last shoppers are finishing up.', 'store');
}

// Teleport currently-on-shift staff straight to work (used on warm start)
export function warmStaff() {
  for (const r of ROSTER) {
    if (r.agent || (r.tier || 0) > (G.staffLevel ?? 1) || !inWindow(G.minute, r.start, (r.end - 5 + 1440) % 1440)) continue;
    const s = new Staff(r, { x: 20, y: 6.5 });
    s.clockedIn = true; s.wear(true); s.status = 'Working';
    const lk = staffSpots.lockers[0];
    s.x = lk.x; s.y = lk.y;
    if (r.role === 'cashier') {
      const l = lanes[r.lane] && !lanes[r.lane].cashier ? lanes[r.lane] : lanes.find((x) => !x.cashier);
      if (l) { s.lane = l; l.cashier = s; s.atStation = true; s.x = l.cashierPos.x; s.y = l.cashierPos.y; }
    } else if (r.role === 'deli') { s.x = 5.5; s.y = 12.5; }
    else if (r.role === 'baker') { s.x = 5.5; s.y = 16.5; }
    else if (r.role === 'guard') { s.x = 15.4; s.y = 20.6; }
    else if (r.role !== 'manager') { const p = randomPublicSpot(); s.x = p.x; s.y = p.y; }
    if (s.shiftDone() > s.shiftLen() * 0.6) s.breakTaken = true;
    r.agent = addAgent(s);
  }
}

export function resetStaffing() {
  for (const r of ROSTER) r.agent = null;
  claimed.clear();
  lastMinute = -1;
  for (const k of [...delDone]) delDone.delete(k);
  // mark already-passed deliveries today as done so warm-start doesn't spawn a backlog
  for (const d of DELIVERIES) if (G.minute > d.at + 30) delDone.add(G.day + ':' + d.at);
  if (G.minute > 5 * 60 + 30) delDone.add(G.day + ':garbage');
}

export const sim = { W, CATS };
