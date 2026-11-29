// People: base agent with a small step-script runner, appearance, customers, kids and dogs.
import { G, L, HOURS } from './config.js';
import { CATS, PERSONAS, FIRST, LAST, SKIN, HAIR, SHIRT, PANTS, SHOES, THOUGHTS } from './data.js';
import { rnd, rndi, pick, chance, clamp, weighted, uid, dist, money, inWindow } from './util.js';
import { findPath, spots, staffSpots, inRoad } from './world.js';
import { inv, lanes, kiosks, selfQ, deliQ, laneOpen, stats, isOpen, log } from './store.js';
import { pedWalk, parking, departParked, makeVehicle, freeSpot } from './traffic.js';
import { W } from './clock.js';

// ---------------------------------------------------------------- looks
export function makeLook(o = {}) {
  const age = o.age ?? rndi(18, 70);
  const female = o.female ?? chance(0.5);
  const grey = age > 62 ? chance(0.8) : age > 50 ? chance(0.35) : false;
  const cold = W.temp < 9;
  let hairStyle = female
    ? pick(['long', 'bun', 'pony', 'bob', 'curly', 'long', 'afro', 'short'])
    : pick(['short', 'short', 'buzz', 'spiky', 'curly', 'bald', 'afro', 'short']);
  if (age > 60 && !female && chance(0.4)) hairStyle = 'bald';
  let hat = null;
  if (cold && chance(0.35)) hat = 'beanie';
  else if (chance(0.1)) hat = 'cap';
  else if (chance(0.03)) hat = 'hat';
  else if (female && chance(0.05)) hat = 'scarf';
  return {
    female, age,
    skin: pick(SKIN),
    hair: grey ? pick(['#d9d4cc', '#b8b8bd', '#eeeeee']) : pick(HAIR.slice(0, 8)),
    hairStyle, hat, hatColor: pick(SHIRT),
    shirt: pick(SHIRT), pants: female && chance(0.3) ? pick(SHIRT) : pick(PANTS), skirt: female && chance(0.3),
    shoes: pick(SHOES),
    coat: cold && chance(0.75) ? pick(['#4a4e69', '#22333b', '#7f5539', '#9a031e', '#386641', '#415a77', '#b08968', '#3d405b', '#d4a373']) : null,
    scarf: cold && chance(0.4) ? pick(SHIRT) : null,
    glasses: chance(age > 45 ? 0.45 : 0.15),
    beard: !female && age > 20 && chance(0.3) ? pick(['stubble', 'full', 'mustache']) : null,
    bag: chance(0.25) ? pick(['backpack', 'tote', 'handbag']) : null,
    bagColor: pick(SHIRT),
    scale: o.scale ?? (age < 10 ? 0.62 : age < 14 ? 0.78 : age < 17 ? 0.9 : rnd(0.95, 1.06)),
    wide: rnd(0.92, 1.12),
    cane: age > 78 && chance(0.4),
  };
}
G.hooks.makeLook = () => makeLook({});

export const UNIFORM = {
  cashier: { shirt: '#2e9e5b', apron: null, hat: null, tag: true },
  stocker: { shirt: '#2e9e5b', apron: '#1d5e3a', tag: true },
  produce: { shirt: '#2e9e5b', apron: '#8a5a2b', tag: true },
  manager: { shirt: '#f4f4f4', tie: '#2e9e5b', pants: '#2b2d42', tag: true },
  deli: { shirt: '#ffffff', apron: '#d64545', hat: 'paper', tag: true },
  baker: { shirt: '#ffffff', apron: '#f0e6d2', hat: 'toque', tag: true },
  porter: { shirt: '#5c6b73', apron: null, tag: true, hat: 'cap', hatColor: '#2e9e5b' },
  guard: { shirt: '#1f2f4a', pants: '#1a2333', hat: 'cap', hatColor: '#111a2b', badge: true },
  cleaner: { shirt: '#7d8a94', pants: '#5c6670', tag: true },
  driver: { shirt: '#8a5a2b', pants: '#4a3a2a', hat: 'cap', hatColor: '#5a3a1b' },
};

// ---------------------------------------------------------------- base person
export class Person {
  constructor(o) {
    this.id = uid();
    this.cls = 'person';
    this.kind = o.kind;
    this.x = o.x; this.y = o.y;
    this.fx = 1; this.fy = 0.2;
    this.speed = o.speed || 1.8;
    this.look = o.look || makeLook(o);
    this.name = o.name || `${pick(FIRST)} ${pick(LAST)}`;
    this.age = this.look.age;
    this.plan = [];
    this.cur = null;
    this.walkPhase = Math.random() * 6;
    this.moving = false;
    this.anim = null;
    this.bubble = null;
    this.thoughts = [];
    this.staff = !!o.staff;
    this.jx = rnd(-0.18, 0.18); this.jy = rnd(-0.18, 0.18);
    this.trail = [];
    this.followers = [];
    this.carry = null;
    this.mood = o.mood ?? rndi(62, 90);
    this.indoor = false;
    this.born = G.t;
    this.status = '';
  }
  think(msg, icon, dur = 1.6) {
    this.thoughts.unshift({ t: G.minute, msg });
    if (this.thoughts.length > 40) this.thoughts.pop();
    if (icon) this.bubble = { icon, until: G.t + dur };
  }
  say(icon, dur = 1.2) { this.bubble = { icon, until: G.t + dur }; }
  setFace(fx, fy) { if (fx || fy) { this.fx = fx; this.fy = fy; } }
  go(x, y, o = {}) { this.plan.push({ type: 'go', x, y, ...o }); return this; }
  line(x, y, o = {}) { this.plan.push({ type: 'line', x, y, ...o }); return this; }
  wait(t, anim, o = {}) { this.plan.push({ type: 'wait', t, anim, ...o }); return this; }
  until(cond, anim, max = 9999, o = {}) { this.plan.push({ type: 'until', cond, anim, max, ...o }); return this; }
  do(fn) { this.plan.push({ type: 'do', fn }); return this; }
  custom(fn, o = {}) { this.plan.push({ type: 'custom', fn, ...o }); return this; }
  clearPlan() { this.plan.length = 0; this.cur = null; }

  speedNow() {
    let s = this.speed;
    if (this.cartRef) s *= 0.88;
    if (!this.indoor) {
      if (W.rain > 0.3) s *= 1.12;
      if (W.snowCover > 0.3) s *= 0.85;
    }
    return s;
  }

  update(dt) {
    this.moving = false;
    this.anim = null;
    let guard = 0;
    while (guard++ < 6) {
      if (!this.cur) {
        if (!this.plan.length && this.brain) this.brain();
        this.cur = this.plan.shift() || null;
        if (!this.cur) break;
        this.cur.init = false;
      }
      if (this.runStep(this.cur, dt)) { this.cur = null; continue; }
      break;
    }
    // breadcrumbs for followers (kids, dogs)
    if (this.followers.length) {
      const last = this.trail[this.trail.length - 1];
      if (!last || dist(last[0], last[1], this.x, this.y) > 0.22) {
        this.trail.push([this.x, this.y]);
        if (this.trail.length > 30) this.trail.shift();
      }
    }
    this.indoor = this.y > L.store.y0 && this.y < L.store.y1 && this.x > L.store.x0 && this.x < L.store.x1;
    if (this.bubble && G.t > this.bubble.until) this.bubble = null;
  }

  runStep(s, dt) {
    switch (s.type) {
      case 'go':
      case 'line': {
        if (!s.init) {
          s.init = true;
          s.i = 0;
          if (s.type === 'line') s.path = [[s.x, s.y]];
          else {
            const p = findPath(this.x, this.y, s.x, s.y, this.staff || s.staff);
            if (!p) s.path = [[s.x, s.y]];
            else {
              p.shift();
              for (let k = 0; k < p.length - 1; k++) { p[k][0] += this.jx; p[k][1] += this.jy; }
              if (p.length) p[p.length - 1] = [s.x, s.y]; else p.push([s.x, s.y]);
              s.path = p;
            }
          }
        }
        const pt = s.path[s.i];
        if (!pt) return true;
        if (this.stepToward(pt[0], pt[1], dt * (s.slow || 1))) {
          s.i++;
          if (s.i >= s.path.length) {
            if (s.fx !== undefined) this.setFace(s.fx, s.fy);
            return true;
          }
        }
        return false;
      }
      case 'wait':
        if (s.fx !== undefined) this.setFace(s.fx, s.fy);
        this.anim = s.anim; s.t -= dt;
        if (s.status) this.status = s.status;
        return s.t <= 0;
      case 'until':
        if (s.fx !== undefined) this.setFace(s.fx, s.fy);
        this.anim = s.anim;
        if (s.status) this.status = s.status;
        if (s.cond(this)) return true;
        s.max -= dt;
        if (s.max <= 0) { s.onTimeout?.(this); return true; }
        return false;
      case 'do':
        s.fn(this); return true;
      case 'custom':
        return s.fn(this, dt, s);
    }
    return true;
  }

  // returns true when reached
  stepToward(tx, ty, dt) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    const step = this.speedNow() * dt;
    // wait at the kerb for the walk signal
    if (!G.noRoads && !inRoad(this.y) && d > 0.01) {
      const ny = this.y + (dy / d) * 0.45;
      if (inRoad(ny) && !pedWalk() && !this.jaywalk) { this.setFace(dx / d, dy / d); this.anim = 'idle'; this.status = this.status || 'Waiting to cross'; return false; }
    }
    if (d <= step || d < 1e-4) { this.x = tx; this.y = ty; this.moving = d > 1e-4; this.walkPhase += d * 6; return true; }
    this.x += (dx / d) * step; this.y += (dy / d) * step;
    this.fx = dx / d; this.fy = dy / d;
    this.moving = true;
    this.walkPhase += step * 6;
    return false;
  }
}

export function addAgent(a) { G.agents.push(a); return a; }
export function removeAgent(a) {
  a.dead = true;
  for (const f of a.followers) removeAgent(f);
  if (G.selected === a) G.selected = null;
}

// ---------------------------------------------------------------- followers
export class Follower extends Person {
  constructor(o) { super(o); this.leader = o.leader; this.lag = o.lag || 4; this.tied = false; }
  update(dt) {
    if (this.lost) { Person.prototype.update.call(this, dt); return; }
    this.moving = false; this.anim = null;
    if (this.bubble && G.t > this.bubble.until) this.bubble = null;
    if (this.leader.dead) { this.dead = true; return; }
    if (this.tied) { this.anim = 'sit'; this.status = 'Waiting patiently outside'; return; }
    const tr = this.leader.trail;
    let tx = this.leader.x, ty = this.leader.y;
    if (tr.length > this.lag) { const p = tr[tr.length - 1 - this.lag]; tx = p[0]; ty = p[1]; }
    const d = dist(this.x, this.y, tx, ty);
    if (d > 0.15) {
      const sp = Math.min(d, (this.leader.speedNow() * 1.15 + d * 0.8) * dt);
      this.fx = (tx - this.x) / d; this.fy = (ty - this.y) / d;
      this.x += this.fx * sp; this.y += this.fy * sp;
      this.moving = true; this.walkPhase += sp * (this.kind === 'dog' ? 9 : 7);
    } else if (this.kind === 'dog') this.anim = 'sit';
    this.indoor = this.leader.indoor;
    this.status = this.kind === 'dog' ? `Trotting along with ${this.leader.name.split(' ')[0]}` : `Tagging along with ${this.leader.name.split(' ')[0]}`;
  }
}
const DOG_NAMES = ['Biscuit', 'Luna', 'Max', 'Pepper', 'Mochi', 'Rex', 'Daisy', 'Waffles', 'Bean', 'Ziggy', 'Noodle', 'Scout'];
const DOG_COLORS = ['#c58a4a', '#2b2b2b', '#f3e2c7', '#8a5a3a', '#d9d9d9', '#e0b070'];
export function addDog(owner) {
  const d = new Follower({ kind: 'dog', x: owner.x - 0.4, y: owner.y, leader: owner, lag: 3, look: { scale: 1, color: pick(DOG_COLORS), spots: chance(0.3), breed: pick(['small', 'medium', 'big']), age: rndi(1, 12) } });
  d.name = pick(DOG_NAMES); d.age = d.look.age;
  owner.followers.push(d); owner.dog = d;
  return addAgent(d);
}
export function addKid(parent) {
  const age = rndi(4, 10);
  const k = new Follower({ kind: 'kid', x: parent.x - 0.3, y: parent.y + 0.2, leader: parent, lag: 5, look: makeLook({ age, scale: age < 7 ? 0.6 : 0.7 }) });
  k.name = `${pick(FIRST)} ${parent.name.split(' ')[1]}`;
  parent.followers.push(k); parent.kid = k;
  return addAgent(k);
}

// ---------------------------------------------------------------- customers
const ARRIVALS = [0, 0, 0, 0, 0, 0, 0, 0.75, 1.15, 1.0, 0.95, 1.05, 1.45, 1.25, 0.95, 0.95, 1.15, 1.6, 1.75, 1.45, 1.05, 0.75, 0.5, 0.3];
export function arrivalRate() {
  const h = Math.floor(G.minute / 60);
  let r = ARRIVALS[h] || (isOpen() ? 0.14 : 0);
  r *= Math.pow(G.priceMult || 1, -1.6);
  if (G.weekend) r *= h >= 10 && h <= 17 ? 1.3 : 0.9;
  if (W.type === 'storm') r *= 0.55; else if (W.rain > 0.3) r *= 0.75;
  if (W.snow > 0.3) r *= 0.72;
  if (G.festive) r *= 1.08;
  return r;
}

function pickPersona() {
  const h = G.minute / 60;
  return weighted(Object.keys(PERSONAS), (k) => {
    let w = 1;
    for (const [a, b, m] of PERSONAS[k].hours) if (h >= a && h < b) w += m;
    if (k === 'teen' && !G.weekend && h < 15) w *= 0.2;
    if (k === 'tourist') w *= 0.5;
    return w;
  });
}

function makeList(per, n) {
  const list = [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const cat = weighted(Object.keys(CATS), (k) => (per.likes[k] || 0.25) * (k === 'flowers' ? 0.4 : 1));
    const item = pick(CATS[cat].items);
    if (used.has(item[0])) continue;
    used.add(item[0]);
    list.push({ cat, item, qty: chance(0.82) ? 1 : rndi(2, 4), got: false, oos: false });
  }
  const add = (cat, item) => { if (!used.has(item[0])) { used.add(item[0]); list.push({ cat, item, qty: 1, got: false, oos: false }); } };
  if (G.festive && chance(0.2)) add('baking', ['Cranberry Sauce', 2.99, '🫙']);
  if (G.month === 11 && chance(0.2)) add('dairy', ['Eggnog', 4.49, '🥛']);
  if (G.month === 11 && chance(0.15)) add('bakery', ['Gingerbread Cookies', 5.99, '🍪']);
  if (W.temp < 5 && chance(0.25)) add('breakfast', ['Hot Cocoa Mix', 3.99, '☕']);
  if (W.temp < 3 && chance(0.2)) add('canned', ['Tomato Soup', 2.29, '🥣']);
  if (W.temp > 24 && chance(0.35)) add('frozen', ['Ice Cream Bars', 5.49, '🍦']);
  if (W.rain > 0.3 && chance(0.12)) add('household', ['Compact Umbrella', 9.99, '☂️']);
  if (W.snowCover > 0.3 && chance(0.15)) add('household', ['Ice Melt Salt', 7.99, '🧂']);
  return list;
}

export class Customer extends Person {
  constructor(o) {
    const pk = o.persona || pickPersona();
    const per = PERSONAS[pk];
    const age = rndi(per.age[0], per.age[1]);
    super({ ...o, kind: 'customer', age, speed: per.speed * rnd(0.85, 1.12) });
    this.persona = pk; this.per = per;
    this.occupation = per.label;
    const n = rndi(per.list[0], per.list[1]);
    this.list = makeList(per, n);
    this.useCart = this.list.length > 9 || !chance(per.basketP);
    this.budget = Math.round(rnd(per.budget[0], per.budget[1]));
    this.cart = [];
    this.spent = 0;
    this.patience = rnd(0.6, 1.4) * (pk === 'retiree' ? 1.3 : pk === 'teen' ? 0.7 : 1);
    this.pay = this.age > 70 && chance(0.5) ? 'cash' : weighted(['card', 'phone', 'cash'], (k) => ({ card: 5, phone: this.age < 40 ? 4 : 1.5, cash: 1.5 })[k]);
    this.origin = o.origin || 'walk';
    this.exit = o.exit || 'walk';
    this.phase = 'arrive';
    this.queueWait = 0;
    this.car = o.car || null;
    this.status = 'Heading to the store';
    this.mood = clamp(this.mood + (1 - (G.priceMult || 1)) * 60, 5, 100);
    if (pk === 'gig') { this.order = rndi(1000, 9999); this.phone = true; this.think(`New order #${this.order} — ${this.list.length} items for a customer nearby.`, '📱'); }
  }
  get items() { return this.cart.reduce((s, c) => s + c.qty, 0); }
  get total() { return this.cart.reduce((s, c) => s + c.qty * c.price, 0); }

  brain() {
    switch (this.phase) {
      case 'arrive': return this.pArrive();
      case 'enter': return this.pEnter();
      case 'shop': return this.pShop();
      case 'checkout': return this.pCheckout();
      case 'exit': return this.pExit();
      case 'gone': removeAgent(this); return;
    }
  }

  pArrive() {
    this.phase = 'enter';
    this.status = 'Walking to FreshMart';
    if (this.dog) {
      this.go(14.6, 23.95, { fx: 0, fy: -1 });
      this.wait(0.15, 'idle').do(() => { this.dog.tied = true; this.dog.x = 14.25; this.dog.y = 23.75; this.think(`Tied ${this.dog.name} up outside.`, '🐕'); });
    }
    this.go(17.5, 23.7, { fx: 0, fy: -1 });
  }

  pEnter() {
    if (!isOpen()) {
      const toOpen = (7 * 60 - G.minute + 1440) % 1440;
      if (toOpen < 20 && !this.waitedOpen) {
        this.waitedOpen = true;
        this.think('Doors open soon. I\'ll wait.', '⏰');
        this.go(16 + rnd(-1.5, 2.5), 23.6 + rnd(0, 0.9), { fx: 0, fy: -1 }).until(() => isOpen(), 'idle', 25, { status: 'Waiting for the store to open' });
        return;
      }
      if (!isOpen()) {
        this.think(pick(THOUGHTS.closed), '🔒');
        stats.today.turnedAway++;
        this.wait(0.3, 'idle', { status: 'Store is closed' });
        this.phase = 'exit'; this.paidDone = true;
        return;
      }
    }
    this.phase = 'shop';
    G.hooks.sfx?.('chime', 17.5, 22);
    stats.today.customers++;
    stats.today.hourly[Math.floor(G.minute / 60)]++;
    this.enteredAt = G.t;
    this.go(17.5, 21.2);
    this.do(() => this.think(pick(THOUGHTS.enter), null));
    if (this.useCart) {
      this.go(staffSpots.cartPick.x, staffSpots.cartPick.y, { fx: 1, fy: 0 }).wait(0.15, 'reach', { status: 'Grabbing a cart' }).do(() => { this.cartRef = { items: 0 }; this.think('Got a cart.', '🛒'); });
    } else {
      this.go(staffSpots.basketPick.x, staffSpots.basketPick.y, { fx: 1, fy: 0 }).wait(0.1, 'reach', { status: 'Grabbing a basket' }).do(() => { this.basket = true; });
    }
  }

  nextItem() {
    let best = null, bd = Infinity;
    for (const it of this.list) {
      if (it.got || it.oos || it.skip) continue;
      const cand = spots[it.cat];
      if (!cand || !cand.length) { it.skip = true; continue; }
      for (const s of cand) {
        const d = dist(this.x, this.y, s.x, s.y) + Math.random() * 2;
        if (d < bd) { bd = d; best = { it, s }; }
      }
    }
    return best;
  }

  pShop() {
    if (G.minute >= HOURS.close - 5 && !this.hurried) {
      this.hurried = true;
      for (const it of this.list) if (!it.got && !it.oos) it.skip = chance(0.6);
      this.think('Store\'s closing, better hurry!', '⏱️');
    }
    const nx = this.nextItem();
    if (!nx) {
      this.phase = 'checkout';
      if (!this.cart.length) { this.think('Nothing I needed… oh well.', '🤷'); this.phase = 'exit'; }
      return;
    }
    const { it, s } = nx;
    const cat = CATS[it.cat];
    this.status = `Looking for ${it.item[0]}`;
    this.go(s.x + rnd(-0.12, 0.12), s.y + rnd(-0.12, 0.12), { fx: s.fx, fy: s.fy });
    if (it.cat === 'deli' && !G.agents.some((a) => a.role === 'deli' && a.clockedIn && !a.goingHome)) {
      this.do(() => { it.skip = true; this.think('The deli counter is closed for the night.', '🚫'); });
      return;
    }
    if (it.cat === 'deli') {
      this.do(() => { deliQ.waiting.push(this); this.deliDone = false; this.think('Waiting at the deli counter.', '🎫'); });
      this.until(() => this.deliDone, 'idle', 6, {
        fx: -1, fy: 0, status: 'Waiting for the deli clerk',
        onTimeout: () => { const i = deliQ.waiting.indexOf(this); if (i >= 0) deliQ.waiting.splice(i, 1); this.mood -= 6; this.think('Nobody at the deli…', '😒'); },
      });
    } else this.wait(rnd(0.15, 0.55) * (this.persona === 'chef' ? 1.6 : 1), 'browse', { status: `Browsing ${cat.name}` });
    this.do(() => this.pick(it, s));
  }

  pick(it) {
    const stock = inv[it.cat];
    if (it.cat === 'deli' && !this.deliDone) { it.oos = true; return; }
    if (stock.shelf >= it.qty) {
      stock.shelf -= it.qty; stock.sold += it.qty;
      it.got = true;
      this.addToCart(it.item, it.qty);
      if (chance(0.2)) this.think(pick(THOUGHTS.browse), null);
      this.think(`Picked up ${it.qty > 1 ? it.qty + '× ' : ''}${it.item[0]}`, it.item[2], 1.2);
      // bumping into a neighbour
      if (chance(0.04)) {
        const o = G.agents.find((a) => a !== this && a.kind === 'customer' && a.indoor && !a.dead && dist(a.x, a.y, this.x, this.y) < 1.6);
        if (o) {
          this.think(`Bumped into ${o.name.split(' ')[0]} — chatted for a minute.`, '👋');
          o.think(`Ran into ${this.name.split(' ')[0]}. Small world!`, '👋');
          this.plan.unshift({ type: 'wait', t: rnd(0.4, 1.0), anim: 'talk', status: `Chatting with ${o.name.split(' ')[0]}` });
          this.mood += 4; o.mood += 3;
        }
      }
      // occasional accidents
      if (chance(0.006 * (this.kid ? 3 : 1))) G.hooks.spill?.(this.x + this.fx * 0.3, this.y + this.fy * 0.3, this);
      // kids nag for candy
      if (this.kid && chance(0.12)) {
        this.kid.say('🍭', 1.5);
        if (chance(0.5)) { this.addToCart(pick(CATS.candy.items), 1); this.think('Fine, ONE treat.', '🍭'); this.mood += 2; }
        else this.think('Not today, sweetie.', '🙅');
      }
      // impulse buys
      if (chance(0.07)) {
        const ic = pick(['candy', 'snacks', 'drinks', 'bakery', 'flowers']);
        if (inv[ic].shelf > 1) { inv[ic].shelf--; const item = pick(CATS[ic].items); this.addToCart(item, 1); this.think(`${pick(THOUGHTS.impulse)} (${item[0]})`, item[2]); this.mood += 3; }
      }
    } else {
      it.oos = true;
      stock.oos++; stats.today.oos++;
      this.mood -= 10;
      this.think(`${it.item[0]} — ${pick(THOUGHTS.oos)}`, '😤', 2);
      G.restockRequests = G.restockRequests || new Set();
      G.restockRequests.add(it.cat);
    }
    if (this.total > this.budget * 1.1 && chance(0.4)) {
      for (const x of this.list) if (!x.got) x.skip = true;
      this.think('That\'s my budget. Done!', '💸');
    }
  }

  addToCart(item, qty) {
    const ex = this.cart.find((c) => c.name === item[0]);
    if (ex) ex.qty += qty; else this.cart.push({ name: item[0], price: Math.round(item[1] * (G.priceMult || 1) * 100) / 100, emoji: item[2], qty });
    if (this.cartRef) this.cartRef.items = this.items;
  }

  chooseLane() {
    const n = this.items;
    const opts = [];
    for (const l of lanes) {
      if (!laneOpen(l)) continue;
      if (l.express && n > 10) continue;
      const load = l.queue.reduce((s, c) => s + 0.6 + c.items * 0.05, 0);
      opts.push({ l, score: load + rnd(0, 0.5) });
    }
    const selfOK = n <= 18 && !(this.persona === 'retiree' && opts.length);
    const kBusy = kiosks.filter((k) => k.current).length;
    const selfLoad = (selfQ.queue.length + kBusy) * (0.4 + 0.07 * 6) / 2 + n * 0.08 + (this.persona === 'retiree' ? 2 : 0);
    if (selfOK || !opts.length) opts.push({ self: true, score: selfLoad + rnd(0, 0.5) });
    opts.sort((a, b) => a.score - b.score);
    return opts[0];
  }

  pCheckout() {
    const ch = this.chooseLane();
    this.queueWait = 0;
    if (ch.self) {
      selfQ.queue.push(this);
      this.lane = null;
      this.think('Self-checkout it is.', '🖥️');
      const i = selfQ.queue.indexOf(this);
      const slot = selfQ.slots[Math.min(i, selfQ.slots.length - 1)];
      this.go(slot.x, slot.y);
      this.custom((me, dt) => this.selfQueueStep(dt));
    } else {
      const l = ch.l;
      l.queue.push(this);
      this.lane = l;
      const i = l.queue.indexOf(this);
      this.think(`Lining up at ${l.name}${i > 0 ? ` (${i} ahead)` : ''}.`, '🧾');
      const slot = l.slots[Math.min(i, l.slots.length - 1)];
      this.go(slot.x, slot.y + (i >= l.slots.length ? 0 : 0));
      this.custom((me, dt) => this.laneStep(dt));
    }
  }

  laneStep(dt) {
    const l = this.lane;
    const i = l.queue.indexOf(this);
    if (i < 0) { // served
      return this.paidDone;
    }
    const slot = l.slots[Math.min(i, l.slots.length - 1)];
    const extra = i >= l.slots.length ? (i - l.slots.length + 1) * 0.0 : 0;
    const arrived = this.stepToward(slot.x + (i ? this.jx * 0.5 : 0), slot.y - extra, dt);
    this.atServe = i === 0 && arrived;
    if (arrived) { this.anim = i === 0 ? 'pay' : 'idle'; this.setFace(i === 0 ? -1 : 0, i === 0 ? 0 : 1); if (i) this.setFace(0, 1); }
    this.status = i === 0 ? (l.current === this ? 'Being checked out' : 'Unloading groceries') : `In line at ${l.name} (${i} ahead)`;
    if (i > 0) {
      this.queueWait += dt;
      if (this.queueWait > 4 * this.patience) { this.mood -= dt * 2.5; if (chance(dt * 0.4)) this.think(pick(THOUGHTS.queueLong), '😩'); }
      // lane switching
      if (this.queueWait > 2 && chance(dt * 0.6)) {
        const better = lanes.find((o) => o !== l && laneOpen(o) && !(o.express && this.items > 10) && o.queue.length < i - 1);
        if (better) {
          l.queue.splice(i, 1);
          better.queue.push(this); this.lane = better;
          this.think(`Switching to ${better.name}!`, '🏃');
          this.queueWait *= 0.5;
          const ns = better.slots[Math.min(better.queue.length - 1, better.slots.length - 1)];
          this.plan.unshift({ type: 'go', x: ns.x, y: ns.y }, { type: 'custom', fn: (me, d2) => this.laneStep(d2) });
          return true;
        }
      }
      // cashier vanished? move to self checkout
      if (!laneOpen(l) && !l.cashier) {
        l.queue.splice(i, 1);
        this.think('Lane closed?! Fine, self-checkout.', '😑');
        this.cur = null; this.phase = 'checkout';
        selfQ.queue.push(this); this.lane = null;
        const ss = selfQ.slots[Math.min(selfQ.queue.length - 1, selfQ.slots.length - 1)];
        this.plan.unshift({ type: 'go', x: ss.x, y: ss.y }, { type: 'custom', fn: (me, dt2) => this.selfQueueStep(dt2) });
        return true;
      }
    }
    return false;
  }

  selfQueueStep(dt) {
    if (this.kiosk) return true;
    const i = selfQ.queue.indexOf(this);
    if (i < 0) return true;
    const slot = selfQ.slots[Math.min(i, selfQ.slots.length - 1)];
    const arrived = this.stepToward(slot.x, slot.y, dt);
    if (arrived) { this.anim = 'idle'; this.setFace(-1, 0); }
    this.status = `Waiting for self-checkout (${i} ahead)`;
    this.queueWait += dt;
    if (this.queueWait > 5 * this.patience) this.mood -= dt * 2;
    if (i === 0 && arrived) {
      const k = kiosks.find((kk) => !kk.current);
      if (k) {
        selfQ.queue.shift();
        k.current = this; this.kiosk = k;
        this.plan.unshift(
          { type: 'go', x: k.serve.x, y: k.serve.y, fx: 0, fy: -1 },
          { type: 'custom', fn: (me, d2) => this.kioskStep(d2) },
        );
        return true;
      }
    }
    return false;
  }

  kioskStep(dt) {
    if (G.outage) { this.status = 'Self-checkout is dark — waiting for power'; this.anim = 'idle'; return false; }
    const k = this.kiosk;
    this.anim = 'pay'; this.setFace(0, -1);
    if (!this.kT) { this.kT = 0; this.kScan = 0; this.think('Beep… beep… beep.', '🖥️'); }
    this.kT += dt;
    this.status = 'Scanning items at self-checkout';
    if (this.kHelp) {
      this.status = 'Waiting for staff: "Unexpected item in bagging area"';
      this.kHelp -= dt * (G.agents.some((a) => a.staff && a.uniform && dist(a.x, a.y, this.x, this.y) < 1.6) ? 8 : 1);
      if (this.kHelp > 0) return false;
    }
    const n = this.items;
    const scanned = Math.min(n, Math.floor(this.kT / 0.075));
    if (scanned > this.kScan) {
      this.kScan = scanned; k.light = 0.15;
      G.hooks.beep?.(k.serve.x, k.serve.y - 1);
      if (!this.kHelpDone && chance(0.05)) { this.kHelp = rnd(0.4, 1.0); this.kHelpDone = true; this.think('Unexpected item in bagging area?! 🙄', '⚠️'); this.mood -= 4; k.help = true; }
    }
    if (scanned >= n && this.kT > n * 0.075 + 0.35) {
      k.help = false;
      this.finishPayment(`self-checkout ${k.id + 1}`);
      k.current = null; this.kiosk = null;
      return true;
    }
    return false;
  }

  finishPayment(where) {
    const tot = Math.round(this.total * 100) / 100;
    const tax = Math.round(tot * 0.04 * 100) / 100;
    this.spent = tot + tax;
    this.paidDone = true;
    const s = stats.today;
    s.revenue += this.spent; s.tx++; s.items += this.items;
    s.hourlyRev[Math.floor(G.minute / 60)] += this.spent;
    const how = { card: '💳 card', phone: '📱 phone', cash: '💵 cash' }[this.pay];
    this.think(`Paid ${money(this.spent)} by ${how} at ${where}.`, '🧾');
    this.bags = Math.max(1, Math.ceil(this.items / 6));
    G.hooks.paid?.(this);
    this.phase = 'exit';
    if (this.list.every((i) => i.got)) { this.mood += 6; this.think(pick(THOUGHTS.happy), '😊'); }
  }

  pExit() {
    this.phase = 'gone';
    this.atServe = false;
    if (this.enteredAt !== undefined && !this.moodLogged) {
      this.moodLogged = true;
      stats.today.mood += clamp(this.mood, 0, 100); stats.today.moodN++;
    }
    if (this.cartRef) {
      this.go(staffSpots.cartPick.x, staffSpots.cartPick.y + 0.0, { fx: 1, fy: 0 }).wait(0.12, 'reach', { status: 'Returning the cart' }).do(() => { this.cartRef = null; });
    }
    if (this.indoor || this.y < 22.5) this.go(17.2 + rnd(-0.4, 0.4), 21.3).go(17.2, 23.8);
    this.status = 'Heading home';
    if (this.dog) {
      this.go(14.6, 23.95, { fx: 0, fy: -1 }).wait(0.15, 'reach').do(() => { this.dog.tied = false; this.think(`Good ${this.dog.name}! Let's go.`, '🐶'); });
    }
    planDeparture(this, this.exit);
  }
}

// how a person leaves the scene after their visit
export function planDeparture(p, how) {
  const side = chance(0.5) ? -1 : 1;
  p.plan.push({ type: 'do', fn: () => { p.status = 'Heading home'; } });
  switch (how) {
    case 'car': {
      const v = p.car;
      if (v && v.state === 'parked') {
        const sy = v.spot.side === 'N' ? 25.35 : 30.65;
        p.status = 'Walking back to the car';
        p.go(v.x - 0.3, sy).do(() => { p.think('Loading up the car.', '🚗'); });
        p.wait(0.2, 'reach').do(() => { departParked(v); removeAgent(p); });
        return;
      }
      break;
    }
    case 'bus': {
      const S = chance(0.5);
      const stop = G.busStops[S ? 'S' : 'N'];
      const sp = stop.slot();
      p.status = `Walking to the bus stop (Route ${S ? 12 : 7})`;
      p.go(sp.x, sp.y, { fx: 0, fy: S ? -1 : 1 }).do(() => { stop.waiting.push(p); p.think(`Waiting for the ${S ? 12 : 7} bus.`, '🚏'); });
      p.until(() => p.boarded, 'idle', 120, { status: 'Waiting for the bus' }).do(() => removeAgent(p));
      return;
    }
    case 'taxi': {
      const x = rnd(12.5, 15.5);
      p.status = 'Hailing a taxi';
      p.go(x, 25.45, { fx: 0, fy: 1 }).do(() => {
        p.think('Taxi!', '🙋');
        const v = makeVehicle('taxi', 'W');
        v.stopAt = x + 0.2; v.dwell = 0.35; v.pickup = p; v.passenger = p.name;
      });
      p.until(() => p.boarded, 'wave', 30, { status: 'Waiting for a taxi' }).do(() => removeAgent(p));
      return;
    }
    case 'apt':
      p.status = 'Heading home upstairs';
      p.go(45.6, 23.25, { fx: 0, fy: -1 }).wait(0.2, 'reach').do(() => removeAgent(p));
      return;
    case 'far': {
      const ex = side < 0 ? 0.5 : 46.5;
      const y = rnd(30.5, 31.0);
      p.go(ex, y).line(side < 0 ? -20 : 68, y).do(() => removeAgent(p));
      return;
    }
  }
  const y = rnd(23.8, 25.2);
  p.go(side < 0 ? 0.5 : 46.5, y).line(side < 0 ? -20 : 68, y).do(() => removeAgent(p));
}

// ---------------------------------------------------------------- spawning
export function spawnCustomer(origin, at = {}) {
  const exitWts = { walk: 5, far: 2, car: 0, bus: 2, taxi: 0.5, apt: 0.8 };
  const o = origin || weighted(['walkN', 'walkS', 'car', 'taxi', 'apt'], (k) => ({ walkN: 5, walkS: 2.3, car: 1.8, taxi: 0.35, apt: 0.7 })[k]);
  let x, y, exit;
  const side = chance(0.5) ? -1 : 1;
  switch (o) {
    case 'walkN': x = side < 0 ? -12 : 60; y = rnd(23.8, 25.2); break;
    case 'walkS': x = side < 0 ? -12 : 60; y = rnd(30.5, 31.0); break;
    case 'apt': x = 45.6; y = 23.3; exit = 'apt'; break;
    default: x = at.x ?? 17; y = at.y ?? 24; break;
  }
  if (o === 'car') {
    const spot = freeSpot('N', 70, -1) || freeSpot('S', -22, 1);
    if (!spot) return spawnCustomer('walkN');
    const v = makeVehicle(pick(['car', 'car', 'hatch', 'suv']), spot.side === 'N' ? 'W' : 'E');
    v.park = spot; spot.reserved = v; v.customerCar = true;
    return null; // customer is created when the car parks
  }
  if (o === 'taxi') {
    const v = makeVehicle('taxi', 'W');
    v.stopAt = rnd(15, 18); v.dwell = 0.4; v.dropoff = true;
    return null;
  }
  const c = new Customer({ x, y, origin: o, exit: exit || weighted(Object.keys(exitWts), (k) => exitWts[k]), ...at });
  addAgent(c);
  if (o === 'walkN' || o === 'walkS') {
    const ex = side < 0 ? 0.5 : 46.5;
    c.line(ex, y);
    if (chance(0.04) && c.persona !== 'teen') { addDog(c); }
  }
  if (c.persona === 'parent' && chance(0.45)) addKid(c);
  return c;
}

G.hooks.onParked = (v) => {
  if (v.customerCar) {
    const side = v.spot.side;
    const c = new Customer({ x: v.x + 0.4, y: side === 'N' ? 25.4 : 30.6, origin: 'car', exit: 'car', car: v });
    c.think(`Parked the car (${v.plate}).`, '🅿️');
    addAgent(c);
    if (c.persona === 'parent' && chance(0.5)) addKid(c);
    v.owner = c.name;
  } else if (v.ambient) {
    G.hooks.ambientDriver?.(v);
  }
};
G.hooks.onArrive = (v) => {
  if (v.kind === 'taxi' && v.dropoff) {
    const c = new Customer({ x: v.x, y: 25.5, origin: 'taxi', exit: chance(0.5) ? 'taxi' : 'walk' });
    c.think('Thanks, keep the change!', '🚕');
    addAgent(c);
    v.dropoff = false;
  }
  if (v.kind === 'taxi' && v.pickup) { v.pickup.boarded = true; v.pickup = null; }
  G.hooks.busArrive?.(v);
  G.hooks.truckArrive?.(v);
};

// ---------------------------------------------------------------- checkout lanes
export function updateLanes(dt) {
  if (G.outage) return;
  for (const l of lanes) {
    const c = l.queue[0];
    const staffed = l.cashier && l.cashier.atStation;
    if (!c || !staffed || !c.atServe) { if (l.current && l.current !== c) l.current = null; continue; }
    if (l.current !== c) {
      l.current = c; l.scanT = 0; l.scanned = 0; l.payT = 0;
      if (chance(0.5)) l.cashier.say('👋', 0.8);
      c.think(`${l.cashier.name.split(' ')[0]} is ringing me up.`, null);
    }
    const n = c.items;
    const rate = l.cashier.role === 'manager' ? 0.06 : 0.045;
    l.scanT += dt;
    const sc = Math.min(n, Math.floor(l.scanT / rate));
    if (sc > l.scanned) { l.scanned = sc; G.hooks.beep?.(l.serve.x - 1, l.serve.y - 0.5); l.cashier.anim = 'scan'; }
    if (sc >= n) {
      l.payT += dt;
      const need = { card: 0.22, phone: 0.14, cash: 0.45 }[c.pay] + (c.bags || Math.ceil(n / 6)) * 0.05;
      if (l.payT >= need) {
        c.finishPayment(l.name);
        G.hooks.served?.(c, l.cashier);
        G.hooks.sfx?.('register', l.serve.x, l.serve.y);
        l.queue.shift(); l.current = null;
        if (chance(0.4)) l.cashier.say('😊', 0.8);
      }
    }
  }
}
export { inWindow };

// customers already mid-visit when the simulation (re)starts
export function warmCustomers(n) {
  const S = spots;
  for (let i = 0; i < n; i++) {
    const keys = Object.keys(S).filter((k) => S[k].length);
    const sp = pick(S[pick(keys)]);
    const c = new Customer({ x: sp.x, y: sp.y, origin: pick(['walkN', 'walkN', 'walkS', 'car', 'bus', 'apt']), exit: pick(['walk', 'walk', 'far', 'bus', 'apt']) });
    if (c.origin === 'car') { c.origin = 'walkN'; }
    c.phase = 'shop';
    c.enteredAt = G.t - rnd(1, 18);
    stats.today.customers++;
    const frac = Math.random();
    for (const it of c.list) if (Math.random() < frac) { it.got = true; c.addToCart(it.item, it.qty); }
    if (c.useCart) c.cartRef = { items: c.items }; else c.basket = true;
    c.status = 'Shopping';
    addAgent(c);
    if (c.persona === 'parent' && chance(0.4)) addKid(c);
  }
}
