// Office simulation: staff records, daily plans, calendar, elevators, amenities, visitors, night crew.
import { G } from '../config.js';
import { rnd, rndi, pick, chance, clamp, dist, weighted, shuffle, clock, inWindow, uid } from '../util.js';
import { Person, makeLook, addAgent, removeAgent } from '../people.js';
import { initClock, updateCalendar, updateWeather, W, rollWeather } from '../clock.js';
import { log } from '../store.js';
import { FIRST, LAST } from '../data.js';
import { buildOffice, desks, seats, rooms, S, plants, zones, fixtures, DEPTS } from './layout.js';

export const FLOOR = 24;
export const COMPANY = 'Nimbus & Co.';
const MIN = (h, m = 0) => h * 60 + m;

// ---------------------------------------------------------------- stats
export const O = {
  today: null, yesterday: null, days: [],
  coffee: { beans: 1, cups: 0, busy: null, queue: [] },
  micro: { queue: [], busy: [null, null] },
  printer: { jammed: false, paper: 1, pages: 0, printing: 0 },
  parcels: 0, lunchBags: [], incident: false, events: {}, bookings: [], tickets: [],
  pingpong: [null, null],
};
function freshDay() {
  return { coffees: 0, emails: 0, tasks: 0, meetings: 0, meetingMin: 0, elevator: 0, pages: 0, jams: 0, visitors: 0, deliveries: 0, peak: 0, hourly: new Array(24).fill(0), arrivals: 0, first: null, shipped: [] };
}
O.today = freshDay();

// ---------------------------------------------------------------- content
const TITLES = {
  platform: ['Staff Engineer', 'Senior Backend Engineer', 'Site Reliability Engineer', 'Backend Engineer', 'Engineering Manager'],
  web: ['Frontend Engineer', 'Senior Frontend Engineer', 'Full-stack Engineer', 'Tech Lead', 'Junior Developer'],
  mobile: ['iOS Engineer', 'Android Engineer', 'Mobile Lead', 'Mobile Developer', 'QA Engineer'],
  design: ['Product Designer', 'UX Researcher', 'Brand Designer', 'Design Lead', 'Illustrator'],
  product: ['Product Manager', 'Senior PM', 'Program Manager', 'Head of Product', 'Product Analyst'],
  data: ['Data Scientist', 'Data Engineer', 'Analytics Lead', 'ML Engineer', 'BI Analyst'],
  sales: ['Account Executive', 'Sales Development Rep', 'Sales Manager', 'Solutions Engineer', 'Customer Success Manager'],
  marketing: ['Content Strategist', 'Growth Marketer', 'Social Media Lead', 'Marketing Manager', 'Copywriter'],
  ops: ['HR Business Partner', 'Recruiter', 'Accountant', 'Finance Manager', 'Payroll Specialist'],
};
const TASKS = {
  platform: ['Migrating the auth service', 'Fixing a flaky integration test', 'Reviewing a pull request', 'Tuning database indexes', 'Writing an incident postmortem', 'Upgrading the cluster', 'Adding rate limiting to the API', 'Cutting cloud costs'],
  web: ['Building the new settings page', 'Fixing a CSS bug in Safari', 'Reviewing a pull request', 'Speeding up page load', 'Adding dark mode', 'Writing unit tests', 'Refactoring the checkout form'],
  mobile: ['Fixing a crash on Android 14', 'Polishing onboarding animations', 'Preparing the App Store release', 'Adding push notifications', 'Testing on old iPhones', 'Reviewing a pull request'],
  design: ['Sketching new onboarding flows', 'Updating the design system', 'Prototyping the dashboard', 'Running a usability test', 'Making icons', 'Redesigning the pricing page'],
  product: ['Writing a product spec', 'Grooming the backlog', 'Analyzing feature usage', 'Planning the next sprint', 'Answering customer feedback', 'Drafting the roadmap'],
  data: ['Building a churn model', 'Fixing a broken data pipeline', 'Making a revenue dashboard', 'Cleaning messy CSVs', 'Running an A/B test analysis', 'Writing SQL'],
  sales: ['Prospecting new leads', 'Preparing a client demo', 'Updating the CRM', 'Negotiating a renewal', 'Writing a proposal', 'Following up with leads'],
  marketing: ['Writing a blog post', 'Planning the product launch', 'Scheduling social posts', 'Analyzing campaign results', 'Editing a video', 'Drafting the newsletter'],
  ops: ['Running payroll', 'Screening candidates', 'Closing the monthly books', 'Planning the team offsite', 'Updating the handbook', 'Processing expenses'],
  exec: ['Reviewing the board deck', 'Approving budgets', 'Calls with investors', 'Reviewing hiring plans', 'Writing the quarterly memo'],
};
const MEETING_TITLES = ['Sprint planning', 'Design review', 'Weekly sync', 'Roadmap review', 'Retro', 'Customer feedback review', 'Budget check-in', 'Launch planning', 'Architecture review', 'Q4 OKRs', 'Bug triage', 'Hiring sync', 'Brainstorm: growth ideas', 'Pricing discussion', 'Partner call', 'Demo prep', 'Data deep-dive', 'Marketing campaign kickoff', 'Security review', 'Onboarding plan'];
const SHIP = ['Dark mode', 'New onboarding flow', 'Faster search', 'Billing v2', 'Offline mode', 'Team permissions', 'CSV export', 'Mobile widgets', 'Smart notifications', 'Usage dashboard'];

// ---------------------------------------------------------------- records
export const people = [];
function makeRec(o) {
  const look = makeLook({ age: o.age ?? rndi(23, 58) });
  look.lanyard = o.dept ? DEPTS[o.dept]?.color || '#3b6fd8' : '#3b6fd8';
  look.coat = null; look.scarf = null; look.umbrella = null;
  if (look.hat === 'beanie' && chance(0.7)) look.hat = null;
  if (chance(0.15)) look.headset = true;
  const first = pick(FIRST), last = pick(LAST);
  const r = {
    id: uid(), name: `${first} ${last}`, first, look, age: look.age, dept: o.dept || null, title: o.title, role: o.role || 'employee',
    desk: o.desk || null, arch: o.arch || weighted(['early', 'normal', 'normal', 'late', 'owl'], () => 1),
    coffee: o.coffee ?? weighted([0, 1, 2, 3, 4], (k) => [1, 3, 4, 2, 1][k]), social: rnd(0.3, 1), totals: { tasks: 0, coffees: 0, meetings: 0, days: 0 },
    plan: null, agent: null, task: null, exec: o.exec || null, done: false,
  };
  people.push(r);
  return r;
}
function newTask(r) {
  const pool = r.role === 'exec' ? TASKS.exec : TASKS[r.dept] || TASKS.ops;
  r.task = { title: pick(pool), p: 0, len: rnd(60, 240) };
}

export function buildPeople() {
  people.length = 0;
  makeRec({ role: 'exec', title: 'Chief Executive Officer', exec: 'execC', arch: 'early', age: rndi(42, 60) });
  makeRec({ role: 'exec', title: 'Chief Technology Officer', exec: 'execB', dept: 'platform', arch: 'normal', age: rndi(38, 55) });
  makeRec({ role: 'exec', title: 'Chief Operating Officer', exec: 'execA', dept: 'ops', arch: 'early', age: rndi(38, 58) });
  makeRec({ role: 'receptionist', title: 'Receptionist', desk: { seat: S.reception, reception: true }, arch: 'early' });
  for (const [key] of Object.entries(DEPTS)) {
    const ds = shuffle(desks.filter((d) => d.dept === key));
    const n = 5;
    for (let i = 0; i < n; i++) {
      const titles = TITLES[key];
      let role = 'employee', title = titles[i % titles.length];
      if (key === 'ops' && i === 0) { role = 'officemgr'; title = 'Office Manager'; }
      if (key === 'data' && i === 0) { role = 'it'; title = 'IT Support Specialist'; }
      const r = makeRec({ dept: key, title, role, desk: ds[i] });
      ds[i].owner = r;
      if (role === 'officemgr' || role === 'it') r.arch = 'normal';
    }
  }
  for (const r of people) newTask(r);
  // one engineer brings a dog on Wednesdays and Fridays
  const dogOwner = pick(people.filter((r) => r.dept === 'design' || r.dept === 'web'));
  dogOwner.dog = { name: pick(['Pixel', 'Waffles', 'Kernel', 'Biscuit', 'Mochi', 'Sprocket']), color: pick(['#c58a4a', '#f3e2c7', '#2b2b2b', '#e0b070']), breed: pick(['small', 'medium']), spots: chance(0.3), age: rndi(2, 9), scale: 1 };
  // night & weekend crew
  NIGHT.length = 0;
  NIGHT.push({ id: uid(), role: 'guard', name: `Marcus ${pick(LAST)}`, title: 'Night Security', start: MIN(19), end: MIN(7), days: 'all', look: makeLook({ age: 52 }) });
  NIGHT.push({ id: uid(), role: 'guard', name: `Yolanda ${pick(LAST)}`, title: 'Weekend Security', start: MIN(7), end: MIN(19), days: 'weekend', look: makeLook({ age: 44, female: true }) });
  NIGHT.push({ id: uid(), role: 'cleaner', name: `Ana ${pick(LAST)}`, title: 'Cleaning Crew', start: MIN(18, 30), end: MIN(22, 30), days: 'weekday', look: makeLook({ age: 38, female: true }) });
  NIGHT.push({ id: uid(), role: 'cleaner', name: `Bogdan ${pick(LAST)}`, title: 'Cleaning Crew', start: MIN(18, 45), end: MIN(22, 45), days: 'weekday', look: makeLook({ age: 49, female: false }) });
  for (const n of NIGHT) { n.look.coat = null; n.look.scarf = null; n.look.shirt = n.role === 'guard' ? '#1f2f4a' : '#5c6b73'; n.look.pants = n.role === 'guard' ? '#1a2333' : '#3b3b46'; if (n.role === 'guard') { n.look.hat = 'cap'; n.look.hatColor = '#111a2b'; n.look.badge = true; } else { n.look.apron = '#6a8fb8'; n.look.hat = null; } }
}
export const NIGHT = [];

// ---------------------------------------------------------------- daily plans & calendar
const weekday = () => G.dow >= 1 && G.dow <= 5;
function makePlan(r) {
  const wd = weekday();
  const p = { present: false, arrive: 0, leave: 0, lunch: null, coffees: [], meetings: [], ticket: false };
  const att = r.role === 'exec' ? (wd ? 0.95 : 0.12) : r.role !== 'employee' ? (wd ? 0.98 : 0) : wd ? [0, 0.7, 0.88, 0.9, 0.85, 0.55, 0][G.dow] : 0.035;
  const pol = { flex: 1, three: G.dow >= 2 && G.dow <= 4 ? 1.15 : 0.9, full: 1.25, remote: 0.45 }[G.officePolicy || 'flex'];
  p.present = chance(r.role === 'employee' ? Math.min(0.97, att * pol) : att);
  if (!p.present) return p;
  if (!wd) { p.arrive = MIN(10) + rndi(0, 120); p.leave = p.arrive + rndi(120, 260); p.weekend = true; }
  else if (r.role === 'receptionist') { p.arrive = MIN(7, 50) + rndi(0, 8); p.leave = MIN(17) + rndi(0, 10); }
  else if (r.role === 'officemgr') { p.arrive = MIN(8, 20) + rndi(0, 15); p.leave = MIN(17, 30) + rndi(0, 15); }
  else if (r.role === 'it') { p.arrive = MIN(8, 50) + rndi(0, 15); p.leave = MIN(18) + rndi(0, 20); }
  else {
    const base = { early: [MIN(7), MIN(8)], normal: [MIN(8, 30), MIN(9, 30)], late: [MIN(9, 45), MIN(10, 30)], owl: [MIN(10), MIN(11)] }[r.arch];
    p.arrive = rndi(base[0], base[1]);
    p.leave = p.arrive + rndi(480, 560) + (r.arch === 'owl' ? rndi(60, 150) : 0) + (r.role === 'exec' ? rndi(30, 90) : 0);
  }
  const ls = rndi(MIN(11, 45), MIN(13, 15));
  if (ls > p.arrive + 60 && ls < p.leave - 60) {
    const type = r.role === 'receptionist' || G.lunchPolicy === 'daily' ? 'kitchen' : weighted(['kitchen', 'out', 'desk', 'delivery'], (k) => ({ kitchen: 4, out: 3, desk: 2, delivery: 1 })[k]);
    p.lunch = { start: r.role === 'receptionist' ? MIN(12, 30) : ls, dur: rndi(25, 55), type };
  }
  for (let i = 0; i < r.coffee; i++) {
    const t = rndi(p.arrive + 10, Math.max(p.arrive + 20, p.leave - 60));
    if (p.lunch && t > p.lunch.start - 10 && t < p.lunch.start + p.lunch.dur + 10) continue;
    p.coffees.push({ t, done: false });
  }
  p.coffees.sort((a, b) => a.t - b.t);
  return p;
}

function free(r, s, e) {
  const p = r.plan;
  if (!p || !p.present || s < p.arrive + 10 || e > p.leave - 10) return false;
  if (p.lunch && s < p.lunch.start + p.lunch.dur && e > p.lunch.start) return false;
  for (const m of p.meetings) if (s < m.end && e > m.start) return false;
  return true;
}
function book(room, start, dur, attendees, title, kind = 'meeting', extra = {}) {
  const b = { id: uid(), room, start, end: start + dur, title, attendees, organizer: attendees[0], kind, present: new Set(), held: false, ...extra };
  b.spot = new Map();
  attendees.forEach((r, i) => { r.plan.meetings.push(b); b.spot.set(r.id, i); });
  O.bookings.push(b);
  if (rooms[room]) rooms[room].bookings.push(b);
  return b;
}

function generateCalendar() {
  O.bookings = [];
  for (const r of Object.values(rooms)) r.bookings = [];
  if (!weekday()) return;
  if (G.dow === 3 && G.noMeetWed) { log('🧘 Meeting-free Wednesday — calendars are clear.', 'meeting'); return; }
  const here = people.filter((r) => r.plan.present && r.role !== 'receptionist');
  const pickFree = (s, e, n, pool = here) => shuffle(pool.filter((r) => free(r, s, e))).slice(0, n);
  // daily engineering standup
  const eng = pickFree(MIN(9, 45), MIN(10), 9, here.filter((r) => ['platform', 'web', 'mobile'].includes(r.dept) && r.role === 'employee'));
  if (eng.length >= 3) book('standup', MIN(9, 45), 15, eng, 'Engineering stand-up', 'standup');
  // Friday all-hands in the lounge
  if (G.dow === 5) {
    const ceo = people.find((r) => r.exec === 'execC');
    const all = here.filter((r) => free(r, MIN(16), MIN(16, 40)) && r !== ceo);
    if (ceo.plan.present && free(ceo, MIN(16), MIN(16, 40))) book('lounge', MIN(16), 40, [ceo, ...all.slice(0, S.allHands.length + S.loungeSeats.length)], 'Friday all-hands', 'allhands');
  }
  // Thursday lunch & learn
  if (G.dow === 4) { const a = pickFree(MIN(12, 30), MIN(13, 15), 10); if (a.length > 3) book('board', MIN(12, 30), 45, a, `Lunch & Learn: ${pick(['Intro to SQL', 'Design systems 101', 'How our billing works', 'Giving great feedback', 'Our security basics'])}`, 'learn'); }
  // interviews at the huddle table
  for (const t of [MIN(10, 30), MIN(14, 30)]) {
    if (!chance(0.7)) continue;
    const iv = pickFree(t, t + 45, 1, here.filter((r) => r.role === 'employee'));
    if (iv.length) {
      const role = pick(TITLES[iv[0].dept] || TITLES.ops);
      const b = book('huddle', t, 45, iv, `Interview: ${role}`, 'interview', { candidate: { name: `${pick(FIRST)} ${pick(LAST)}`, role } });
      O.visitorsPlan.push({ kind: 'candidate', t: t - 12, booking: b });
    }
  }
  // meeting rooms
  for (const [room, n0, n1] of [['board', 4, 10], ['cirrus', 3, 8], ['stratus', 3, 7]]) {
    let t = MIN(9, 30) + rndi(0, 2) * 15;
    while (t < MIN(17)) {
      if (rooms[room].bookings.some((b) => t < b.end && t + 30 > b.start)) { t += 15; continue; }
      if (chance(0.62)) {
        const dur = pick([30, 30, 45, 60, 60]);
        const a = pickFree(t, t + dur, rndi(n0, n1));
        if (a.length >= Math.min(3, n0)) {
          const client = room === 'board' && chance(0.25);
          const title = client ? `Client pitch: ${pick(['Arcadia Foods', 'Bluefin Logistics', 'Northwind Health', 'Lumen Retail', 'Copperleaf Bank'])}` : pick(MEETING_TITLES);
          const b = book(room, t, dur, client ? a.slice(0, rooms[room].seats.length - 3) : a, title, client ? 'client' : 'meeting');
          if (client) { b.guests = rndi(2, 3); O.visitorsPlan.push({ kind: 'client', t: t - 8, booking: b }); }
          t += dur + pick([0, 15, 15, 30]);
          continue;
        }
      }
      t += 30;
    }
  }
  // 1:1s in exec offices and at the huddle table
  for (const room of ['execA', 'execB', 'execC']) {
    const ex = people.find((r) => r.exec === room);
    if (!ex.plan.present) continue;
    for (let k = 0; k < rndi(1, 3); k++) {
      const t = MIN(9, 30) + rndi(0, 14) * 30;
      if (!free(ex, t, t + 30)) continue;
      const g = pickFree(t, t + 30, 1, here.filter((r) => r !== ex && r.role !== 'exec'));
      if (g.length) { const b = book(room, t, 30, [ex, ...g], `1:1 with ${g[0].first}`, '1on1'); b.host = ex; }
    }
  }
  for (let k = 0; k < rndi(1, 4); k++) {
    const t = MIN(9) + rndi(0, 16) * 30;
    if (rooms.huddle.bookings.some((b) => t < b.end && t + 30 > b.start)) continue;
    const a = pickFree(t, t + 30, 2, here.filter((r) => r.role === 'employee'));
    if (a.length === 2) book('huddle', t, 30, a, `1:1: ${a[0].first} & ${a[1].first}`, '1on1');
  }
  for (const r of people) r.plan.meetings.sort((a, b) => a.start - b.start);
  O.bookings.sort((a, b) => a.start - b.start);
}

function newDay() {
  O.visitorsPlan = [];
  O.events = {};
  for (const r of people) { r.plan = makePlan(r); r.done = false; r.attended = new Set(); r.td = { tasks: 0, coffees: 0, meetings: 0 }; }
  generateCalendar();
  if (weekday()) {
    O.visitorsPlan.push({ kind: 'parcel', t: rndi(MIN(10), MIN(15)) });
    if (chance(0.5)) O.visitorsPlan.push({ kind: 'parcel', t: rndi(MIN(13), MIN(16, 30)) });
    for (const r of people) if (r.plan.lunch?.type === 'delivery') O.visitorsPlan.push({ kind: 'food', t: r.plan.lunch.start - rndi(0, 8), rec: r });
    if (chance(0.3)) { const b = pick(people.filter((r) => r.plan.present && r.role === 'employee')); if (b) O.events.birthday = { rec: b, t: MIN(15), done: false }; }
    if ((G.dow === 5 && G.lunchPolicy !== 'none') || G.lunchPolicy === 'daily') O.events.pizza = { t: MIN(12, 15), done: false, catering: G.lunchPolicy === 'daily' && G.dow !== 5 };
    if (G.dow === 2 || G.dow === 4) O.events.deploy = { t: rndi(MIN(15, 30), MIN(16, 45)), done: false };
    if ((G.dow === 2 || G.dow === 4) && W.rain < 0.2) O.events.washers = { t0: MIN(10), t1: MIN(12, 30) };
  }
  if (chance(0.25)) O.events.incident = { t: rndi(MIN(1), MIN(4)), done: false };
}

// ---------------------------------------------------------------- elevators
function pickElevator() { return S.elevators.reduce((a, b) => (a.calls.length + a.arrivals?.length <= b.calls.length + b.arrivals?.length ? a : b)); }
export function arriveByElevator(agent) {
  const e = pickElevator();
  e.arrivals = e.arrivals || [];
  e.arrivals.push(agent);
  agent.hidden = true;
  agent.x = e.door.x + rnd(-0.25, 0.25); agent.y = e.door.y;
  agent.fx = 0; agent.fy = 1;
  e.target = FLOOR;
  agent.plan.unshift({ type: 'until', cond: () => !agent.hidden, anim: 'idle', max: 999 });
  return e;
}
export function leaveByElevator(agent, after) {
  const e = pickElevator();
  agent.release?.();
  agent.go(e.wait.x + rnd(-0.3, 0.3), e.wait.y + rnd(-0.2, 0.3), { fx: 0, fy: -1 });
  agent.do(() => { e.calls.push(agent); agent.elev = null; agent.think('Waiting for the elevator.', '🛗'); });
  agent.until(() => agent.elev === e, 'idle', 30, { status: 'Waiting for the elevator', fx: 0, fy: -1 });
  agent.go(e.door.x, e.door.y - 0.1, { fx: 0, fy: -1 });
  agent.do(() => { O.today.elevator++; e.calls = e.calls.filter((a) => a !== agent); e.openT = Math.max(e.openT, 0.15); after?.(); });
}
function updateElevators(dt) {
  if (G.outage) return;
  for (const e of S.elevators) {
    e.arrivals = e.arrivals || [];
    const want = e.calls.length || e.arrivals.length;
    if (want && e.target !== FLOOR) e.target = FLOOR;
    if (e.target != null && e.floor !== e.target) {
      e.moveT = (e.moveT || 0) + dt;
      if (e.moveT > 0.06) { e.moveT = 0; e.floor += Math.sign(e.target - e.floor); }
    } else if (e.target === FLOOR && e.floor === FLOOR) {
      if (e.openT <= 0 && e.open < 0.05) { e.openT = 0.45; G.hooks.sfx?.('elevator', e.x, 7); }
      e.target = null;
    } else if (!want && chance(dt * 0.15)) e.target = rndi(1, 40); // car wanders between other floors
    else if (!want && e.target != null && e.floor === e.target) e.target = null;
    if (e.openT > 0) {
      e.openT -= dt;
      e.open = Math.min(1, e.open + dt * 5);
      if (e.open > 0.7) {
        for (const a of e.arrivals) { a.hidden = false; O.today.elevator++; }
        e.arrivals.length = 0;
        for (const a of e.calls) a.elev = e;
        if (e.calls.length) e.openT = Math.max(e.openT, 0.1);
      }
    } else e.open = Math.max(0, e.open - dt * 4);
  }
}

// ---------------------------------------------------------------- base office person
export class OfficePerson extends Person {
  constructor(o) {
    super(o);
    this.indoor = true;
    this.energy = rnd(0.75, 0.95);
    this.seat = null;
  }
  update(dt) {
    super.update(dt);
    this.indoor = true;
    if (this.cupT !== undefined) { this.cupT -= dt; if (this.cupT <= 0) { this.cup = false; this.cupT = undefined; } }
  }
  sitAt(s) {
    this.go(s.x, s.y, { fx: s.fx, fy: s.fy });
    this.do(() => { if (this.carry && (this.carry.papers || this.carry.cup)) this.carry = null; if (s.occupant && s.occupant !== this && !s.occupant.dead) return; s.occupant = this; this.seat = s; this.chair = ['desk', 'chair', 'exec', 'reception'].includes(s.kind); this.chairColor = s.color; this.setFace(s.fx, s.fy); });
  }
  release() {
    if (this.seat) { if (this.seat.occupant === this) this.seat.occupant = null; this.seat = null; }
    this.chair = false;
  }
  stand() { this.do(() => this.release()); }
  seatedAnim(a) { return this.seat ? 'sit' + a : a; }
}

// ---------------------------------------------------------------- employees
export class Worker extends OfficePerson {
  constructor(rec) {
    super({ kind: 'staff', x: 0, y: 0, look: rec.look, name: rec.name, speed: rnd(1.7, 2.1) });
    this.rec = rec; this.role = rec.role; this.title = rec.title; this.dept = rec.dept;
    this.staffAccess = rec.role === 'it';
    this.staff = this.staffAccess;
    this.p = rec.plan; this.kind = 'worker';
    this.lunchDone = false;
    this.status = 'Riding up in the elevator';
    this.mood = rndi(60, 88);
  }
  homeSeat() {
    if (this.rec.exec) return rooms[this.rec.exec].own;
    if (this.rec.desk) return this.rec.desk.seat;
    // hot desk
    const d = desks.find((x) => !x.owner && !x.seat.occupant && !x.taken);
    if (d) { d.taken = this.rec; this.rec.hot = d; return d.seat; }
    return pick(S.loungeSeats);
  }
  leaving() {
    const m = G.minute;
    return m >= this.p.leave || m < this.p.arrive - 90;
  }
  nextMeeting() {
    const m = G.minute;
    for (const b of this.p.meetings) {
      if (this.rec.attended.has(b.id)) continue;
      if (m >= b.start - 3 && m < b.end - 4) return b;
    }
    return null;
  }
  nextEventTime() {
    const m = G.minute;
    let t = m + 45;
    for (const b of this.p.meetings) if (!this.rec.attended.has(b.id) && b.start - 3 > m) { t = Math.min(t, b.start - 3); break; }
    if (this.p.lunch && !this.lunchDone && this.p.lunch.start > m) t = Math.min(t, this.p.lunch.start);
    for (const c of this.p.coffees) if (!c.done && c.t > m) { t = Math.min(t, c.t); break; }
    if (this.p.leave > m) t = Math.min(t, this.p.leave);
    if (O.events.birthday && !O.events.birthday.ate && O.events.birthday.t > m) t = Math.min(t, O.events.birthday.t + 3);
    return t;
  }

  brain() {
    const m = G.minute;
    if (!this.settled) {
      this.settled = true;
      const s = this.homeSeat();
      this.sitAt(s);
      this.do(() => { this.think(pick(['Morning! Coffee first… no, emails first.', 'Let\'s have a good day.', 'Logging in…', 'Okay, what\'s on the calendar?']), '💻'); });
      this.custom((me, dt) => this.workStep(dt, m + rndi(4, 10)));
      return;
    }
    if (this.leaving() && !this.inMeeting) return this.goHome();
    const b = this.nextMeeting();
    if (b) return this.attend(b);
    if (this.p.lunch && !this.lunchDone && m >= this.p.lunch.start) return this.lunch();
    const c = this.p.coffees.find((x) => !x.done && x.t <= m);
    if (c) { c.done = true; return this.getCoffee(); }
    const dn = O.events.donuts;
    if (dn && !this.ateDonut && G.minute < dn.t + 40 && chance(0.6)) { this.ateDonut = true; this.release(); this.go(4 + rnd(0, 2.5), 10 + rnd(0, 0.6), { fx: -1, fy: 0.5 }).wait(rnd(2, 5), 'drink', { status: 'Grabbing a free donut 🍩' }).do(() => { this.say('🍩'); this.mood += 6; this.energy = Math.min(1, this.energy + 0.1); }); return; }
    const bd = O.events.birthday;
    if (bd && bd.served && !this.ateCake && m < bd.t + 30 && chance(0.85)) return this.cake();
    if (O.events.pizza?.served && !this.atePizza && m < O.events.pizza.t + 40 && this.p.lunch?.type !== 'out' && chance(0.7)) return this.pizza();
    // small things that fill a working day
    const r = Math.random();
    if ((this.lastLoo ?? -999) < m - 110 && r < 0.18) return this.restroom();
    if (r < 0.24 && !O.printer.jammed) return this.print();
    if (r < 0.32 * this.rec.social + 0.05) return this.chat();
    if (r < 0.38) return this.waterCooler();
    if (r < 0.42 && this.role !== 'receptionist') return this.phoneBooth();
    if (r < 0.45) return this.gaze();
    this.work();
  }

  work() {
    const s = this.homeSeat();
    if (this.seat !== s) { this.release(); this.sitAt(s); }
    const until = Math.min(G.minute + rnd(10, 35), this.nextEventTime());
    this.custom((me, dt) => this.workStep(dt, until));
  }
  workStep(dt, until) {
    if (this.seat) this.setFace(this.seat.fx, this.seat.fy);
    const r = this.rec;
    if (G.outage) { this.working = false; this.anim = this.seat ? 'sittalk' : 'talk'; this.status = 'Waiting for the power to come back'; return G.minute >= until; }
    this.working = true;
    if (this.chatWith && !this.chatWith.dead && this.chatT > 0) {
      this.chatT -= dt; this.anim = 'sittalk'; this.status = `Chatting with ${this.chatWith.name.split(' ')[0]}`;
      if (this.chatT <= 0) this.chatWith = null;
      return false;
    }
    if (this.callT > 0) { this.callT -= dt; this.anim = this.seat ? 'sitphone' : 'phone'; this.status = this.callWho || 'On a call'; }
    else {
      this.anim = this.seat ? 'sittype' : 'type';
      const callRate = this.dept === 'sales' ? 0.05 : this.role === 'exec' ? 0.06 : this.role === 'receptionist' ? 0.06 : 0.008;
      if (chance(dt * callRate)) { G.hooks.sfx?.('phone', this.x, this.y); this.callT = rnd(2, 10); this.callWho = this.role === 'receptionist' ? 'Answering the front desk phone' : this.dept === 'sales' ? `On a call with ${pick(['a prospect', 'a client', 'Arcadia Foods', 'a partner'])}` : 'On a video call'; this.say('📞'); }
      this.status = this.role === 'receptionist' ? 'Covering the front desk' : `Working: ${r.task.title}`;
    }
    // progress
    r.task.p += dt / r.task.len * (0.55 + this.energy * 0.7);
    if (r.task.p >= 1) {
      r.totals.tasks++; O.today.tasks++; if (r.td) r.td.tasks++;
      this.think(`Done: ${r.task.title}! ✅`, '✅'); this.mood = clamp(this.mood + 4, 0, 100);
      if (chance(0.15)) log(`✅ ${r.first} (${DEPTS[r.dept]?.short || r.title}) finished “${r.task.title}”`, 'work');
      newTask(r);
    }
    if (chance(dt * 0.22)) O.today.emails++;
    if (chance(dt * 0.01)) this.say(pick(['🤔', '💡', '😅', '☕', '🎧', '📈', '🐛']));
    this.energy = Math.max(0.05, this.energy - dt * 0.0011);
    const m = G.minute;
    return m >= until || (until > 1380 && m < 60);
  }

  attend(b) {
    this.rec.attended.add(b.id);
    this.inMeeting = b;
    this.release();
    const { i, target, seatObj, room } = this.meetingSpot(b);
    this.status = `Heading to “${b.title}”`;
    if (seatObj) this.sitAt(seatObj); else this.go(target.x + rnd(-0.08, 0.08), target.y + rnd(-0.08, 0.08), { fx: target.fx, fy: target.fy });
    this.do(() => {
      b.present.add(this);
      if (!b.held && G.minute >= b.start - 1) { b.held = true; O.today.meetings++; }
      if (b === this.p.meetings[0] && b.kind === 'standup' && i === 0) log(`🧍 Engineering stand-up at the whiteboard`, 'meeting');
      if (b.kind === 'allhands' && i === 0) log(`📣 Friday all-hands starting in the lounge`, 'meeting');
      if (room?.id === 'board' && b.organizer === this.rec) { log(`📅 Boardroom: “${b.title}” (${b.attendees.length} people)`, 'meeting'); G.hooks.moment?.({ agent: this, title: `Boardroom meeting: “${b.title}”`, icon: '📅', weight: 1.5 }); }
      if (b.kind === 'allhands' && i === 0) G.hooks.moment?.({ agent: this, title: 'Friday all-hands in the lounge', icon: '📣', weight: 3 });
      if (b.kind === 'interview' && i === 0) G.hooks.moment?.({ agent: this, title: `Interview in progress: ${b.title.replace('Interview: ', '')}`, icon: '👔', weight: 1.5 });
    });
    const presenter = (b.kind === 'allhands' && i === 0) || (b.kind === 'standup' && i === 0);
    this.custom((me, dt) => {
      this.anim = presenter ? 'present' : this.seat ? 'sittalk' : 'idle';
      if (!presenter && this.seat && chance(dt * 0.4)) this.anim = 'sit';
      if (presenter && room?.presenter == null && chance(dt * 0.2)) this.say(pick(['📊', '🎉', '📈']));
      this.status = G.minute < b.start ? `Early for “${b.title}”` : `In “${b.title}”`;
      if (chance(dt * (b.kind === 'allhands' ? 0.15 : 0.35))) this.say(pick(['💬', '📊', '💡', '🤔', '👍', '😂', '📅', '✍️']));
      this.energy = Math.max(0.05, this.energy - dt * 0.0016);
      if (G.minute >= b.end || G.minute < b.start - 60) {
        O.today.meetingMin += (b.end - b.start) / Math.max(1, b.attendees.length);
        this.rec.totals.meetings++; if (this.rec.td) this.rec.td.meetings++;
        this.inMeeting = null;
        if (b.end - b.start >= 60 && chance(0.3)) { this.mood -= 3; this.think('That could have been an email.', '😮‍💨'); }
        return true;
      }
      return false;
    });
    this.stand();
  }

  meetingSpot(b) {
    const i = b.spot.get(this.rec.id) ?? 0;
    let target = null, seatObj = null;
    const room = rooms[b.room];
    if (b.kind === 'standup') target = i === 0 ? S.standupLead : S.standup[(i - 1) % S.standup.length];
    else if (b.kind === 'allhands') { if (i === 0) target = S.allHandsPresenter; else if (i - 1 < S.loungeSeats.length) seatObj = S.loungeSeats[i - 1]; else target = S.allHands[(i - 1 - S.loungeSeats.length) % S.allHands.length]; }
    else if (b.kind === '1on1' && room?.own) seatObj = b.host === this.rec ? room.own : room.seats[0];
    else if (room) seatObj = room.seats[i % room.seats.length];
    return { i, target, seatObj, room };
  }
  getCoffee() {
    this.release();
    const C = O.coffee;
    this.status = 'Getting coffee';
    this.go(S.coffee.queue[Math.min(C.queue.length, S.coffee.queue.length - 1)].x, S.coffee.queue[Math.min(C.queue.length, S.coffee.queue.length - 1)].y);
    this.do(() => C.queue.push(this));
    this.custom((me, dt, st) => {
      const i = C.queue.indexOf(this);
      if (i < 0) return true;
      const slot = i === 0 ? S.coffee.serve : S.coffee.queue[Math.min(i - 1, S.coffee.queue.length - 1)];
      const at = this.stepToward(slot.x, slot.y, dt);
      this.status = i === 0 ? 'Brewing a coffee' : `In line for coffee (${i} ahead)`;
      if (at) { this.anim = i === 0 ? 'reach' : 'idle'; this.setFace(i === 0 ? -1 : -1, 0); }
      if (i === 0 && at) {
        if (G.outage) { C.queue.shift(); this.think('No power, no coffee. 😩', '😩'); return true; }
        if (C.beans <= 0.02) { C.queue.shift(); this.think('The coffee machine is out of beans!! 😱', '😱'); this.mood -= 6; if (!O.events.beansLogged) { O.events.beansLogged = true; log('☕ Coffee machine out of beans — panic in the kitchen', 'event'); } return true; }
        st.t = (st.t || 0) + dt; C.busy = this;
        if (st.t > rnd(0.45, 0.6)) {
          C.queue.shift(); C.busy = null; C.cups++; C.beans = Math.max(0, C.beans - 0.012);
          O.today.coffees++; this.rec.totals.coffees++; if (this.rec.td) this.rec.td.coffees++;
          G.hooks.sfx?.('coffee', 3, 9.5);
          const q = { drip: [0.12, -1], espresso: [0.22, 0], barista: [0.32, 4] }[G.coffeeLevel || 'espresso'];
          this.mood = clamp(this.mood + q[1], 0, 100);
          this.energy = Math.min(1, this.energy + q[0]); this.cup = true; this.cupT = rnd(15, 35);
          this.think(pick(['Ahh, coffee.', 'Third one today… no judgment.', 'Flat white, perfect.', 'This machine makes great espresso.']), '☕');
          return true;
        }
      }
      return false;
    });
    if (chance(0.35 * this.rec.social)) {
      const sp = pick(S.cooler);
      this.go(sp.x + rnd(-0.2, 0.2), sp.y + rnd(-0.2, 0.2), { fx: sp.fx, fy: sp.fy }).wait(rnd(1, 4), 'drink', { status: 'Chatting in the kitchen' }).do(() => { if (chance(0.5)) this.think(pick(['Did you see the game last night?', 'Weekend plans?', 'Big launch coming up…', 'Have you tried the new taco place?']), '💬'); this.mood += 2; });
    }
  }

  lunch() {
    this.lunchDone = true;
    const L = this.p.lunch;
    this.release();
    this.status = 'Lunch time';
    if (L.type === 'out') {
      this.think(pick(['Grabbing lunch outside.', 'Taco truck time!', 'Getting some fresh air.', 'Lunch with friends downtown.']), '🌮');
      leaveByElevator(this, () => {});
      this.do(() => { this.hidden = true; this.away = true; this.status = 'Out for lunch'; });
      this.until(() => G.minute >= L.start + L.dur || G.minute < L.start - 60, 'idle', 240, { status: 'Out for lunch' });
      this.do(() => { this.away = false; arriveByElevator(this); this.carry = chance(0.4) ? { cup: true } : null; this.energy += 0.25; this.mood += 4; this.think('Back from lunch.', '🙂'); });
      this.do(() => { this.carry = null; });
      return;
    }
    if (L.type === 'delivery') {
      this.status = 'Waiting for lunch delivery';
      this.until(() => O.lunchBags.includes(this.rec), this.seat ? 'sittype' : 'idle', 40);
      this.go(S.parcels.x, S.parcels.y + 0.1, { fx: 0, fy: -1 }).wait(0.2, 'reach', { status: 'Picking up lunch at reception' }).do(() => { O.lunchBags = O.lunchBags.filter((r) => r !== this.rec); this.carry = { food: '#c8a06a' }; this.think('Lunch delivery is here!', '🥡'); });
      this.sitAt(this.homeSeat());
      this.wait(L.dur * 0.6, 'siteat', { status: 'Eating lunch at the desk' }).do(() => { this.carry = null; this.energy += 0.2; });
      return;
    }
    this.go(S.fridge.x, S.fridge.y, { fx: -1, fy: 0 }).wait(0.3, 'reach', { status: 'Grabbing lunch from the fridge' }).do(() => { this.carry = { food: pick(['#e57373', '#81c784', '#ffb74d', '#fff176']) }; });
    if (chance(0.7)) {
      const M = O.micro;
      this.go(S.microwave.queue[0].x, S.microwave.queue[0].y);
      this.do(() => M.queue.push(this));
      this.custom((me, dt, st) => {
        const i = M.queue.indexOf(this);
        if (st.slot === undefined) {
          const free2 = M.busy.findIndex((x) => !x || x.dead);
          if (i === 0 && free2 >= 0) { M.busy[free2] = this; st.slot = free2; M.queue.shift(); }
          else { const q = S.microwave.queue[Math.min(Math.max(i, 0), S.microwave.queue.length - 1)]; if (this.stepToward(q.x, q.y, dt)) this.anim = 'idle'; this.status = 'Waiting for the microwave'; return false; }
        }
        const sv = S.microwave.serve[st.slot];
        if (this.stepToward(sv.x, sv.y, dt)) {
          this.setFace(-1, 0); this.anim = 'reach'; this.status = 'Heating up lunch';
          st.t = (st.t || 0) + dt;
          if (st.t > st.need) { M.busy[st.slot] = null; if (chance(0.15)) this.think('Who microwaved fish?! 🐟', '🤢'); return true; }
        }
        return false;
      }, { need: rnd(1.2, 2.4) });
      this.plan[this.plan.length - 1].need = rnd(1.2, 2.4);
    }
    if (L.type === 'desk') {
      this.sitAt(this.homeSeat());
      this.wait(L.dur * 0.6, 'siteat', { status: 'Eating lunch at the desk ("al desko")' }).do(() => { this.carry = null; this.energy += 0.2; });
      return;
    }
    const seatObj = [...S.kitchenSeats, ...S.loungeSeats].find((s) => !s.occupant || s.occupant.dead);
    if (seatObj) this.sitAt(seatObj); else this.go(rnd(6, 8.5), rnd(10.5, 12.5));
    this.wait(L.dur * 0.75, 'siteat', { status: 'Having lunch in the kitchen' }).do(() => { this.carry = null; this.energy = Math.min(1, this.energy + 0.3); this.mood = clamp(this.mood + 5, 0, 100); if (chance(0.3)) this.think(pick(['Leftover lasagna hits different.', 'Good chat at lunch.', 'I should meal-prep more.']), '🍝'); });
    this.stand();
    if (chance(0.25)) this.playPingPong();
  }

  playPingPong() {
    const side = O.pingpong[0] ? (O.pingpong[1] ? -1 : 1) : 0;
    if (side < 0) return;
    const sp = S.pingpong[side];
    O.pingpong[side] = this;
    this.go(sp.x, sp.y, { fx: sp.fx, fy: 0 });
    this.until(() => O.pingpong[1 - side] && !O.pingpong[1 - side].dead && O.pingpong[1 - side].atTable, 'idle', 4, { status: 'Looking for a ping-pong partner' });
    this.do(() => { this.atTable = true; });
    this.custom((me, dt, st) => {
      st.t = (st.t || 0) + dt;
      const other = O.pingpong[1 - side];
      if (!other || other.dead || !other.atTable) return st.t > 0.5;
      this.anim = 'reach'; this.status = `Playing ping-pong with ${other.name.split(' ')[0]}`;
      if (chance(dt * 0.6)) this.say(pick(['🏓', '😤', '🎉', '😂']));
      return st.t > 7;
    });
    this.do(() => { O.pingpong[side] = null; this.atTable = false; this.mood += 5; });
  }

  restroom() {
    this.release();
    this.lastLoo = G.minute;
    const sp = this.look.female ? S.restroom.F : S.restroom.M;
    this.go(sp.x + rnd(-0.2, 0.2), sp.y, { fx: 0, fy: -1 });
    this.do(() => { this.hidden = true; this.status = 'In the restroom'; });
    this.wait(rnd(2, 5), 'idle', { status: 'In the restroom' }).do(() => { this.hidden = false; });
  }
  print() {
    this.release();
    this.go(S.printer.x + rnd(-0.3, 0.3), S.printer.y, { fx: 0, fy: -1 });
    this.custom((me, dt, st) => {
      if (O.printer.jammed && !st.fixing) {
        if (chance(0.3)) { st.fixing = true; st.t = -2; this.think('Fine, I\'ll un-jam it myself.', '🔧'); }
        else { this.think('Printer is jammed. Of course.', '🙄'); this.mood -= 2; return true; }
      }
      if (st.fixing && st.t >= 0 && O.printer.jammed) { O.printer.jammed = false; log(`🖨️ ${this.rec.first} un-jammed the printer themselves`, 'event'); }
      this.anim = 'reach'; this.status = 'Waiting for the printer';
      O.printer.printing = 0.5;
      st.t = (st.t || 0) + dt;
      if (st.t > st.need) {
        const n = rndi(1, 24); O.printer.pages += n; O.today.pages += n; O.printer.paper = Math.max(0, O.printer.paper - n * 0.004);
        if (chance(0.06) || O.printer.paper <= 0) { O.printer.jammed = true; O.today.jams++; this.think('PC LOAD LETTER?! The printer jammed.', '😤'); log(`🖨️ Printer jammed (${this.rec.first} was printing ${n} pages)`, 'event'); this.mood -= 4; }
        else { this.carry = { papers: true }; this.think(`Printed ${n} page${n > 1 ? 's' : ''}.`, '📄'); }
        return true;
      }
      return false;
    }, { need: rnd(0.3, 1.0) });
    this.plan[this.plan.length - 1].need = rnd(0.3, 1.0);
  }
  chat() {
    const others = G.agents.filter((a) => a !== this && a.kind === 'worker' && a.working && a.seat && !a.hidden && a.cur?.type === 'custom' && !a.chatWith && dist(a.x, a.y, this.x, this.y) < 14);
    if (!others.length) return this.work();
    const o = others.sort((a, b) => (a.dept === this.dept ? -1 : 0) - (b.dept === this.dept ? -1 : 0))[Math.floor(Math.random() * Math.min(3, others.length))];
    this.release();
    const s = o.seat;
    const ox = s.fy !== 0 ? 0.65 : 0, oy = s.fx !== 0 ? 0.65 : 0;
    this.go(s.x + ox, s.y + oy, { fx: -ox || s.fx * -0.5, fy: -oy || s.fy * -0.5 });
    const dur = rnd(1, 4);
    this.do(() => { if (o.dead || !o.seat) return; o.chatWith = this; o.chatT = dur; this.think(pick([`Quick question for ${o.name.split(' ')[0]}…`, `Showing ${o.name.split(' ')[0]} something funny.`, `Asking ${o.name.split(' ')[0]} about the deadline.`, `Pairing with ${o.name.split(' ')[0]} on a bug.`]), '💬'); o.mood += 2; this.mood += 2; });
    this.wait(dur, 'talk', { status: `Chatting with ${o.name.split(' ')[0]}`, fx: -ox || 0, fy: -oy || 0 });
  }
  waterCooler() {
    this.release();
    this.go(S.water.x, S.water.y, { fx: 0, fy: -1 }).wait(0.3, 'reach', { status: 'Refilling water bottle' }).do(() => { this.energy = Math.min(1, this.energy + 0.03); });
  }
  phoneBooth() {
    const b = S.booths.find((x) => !x.occupant || x.occupant.dead);
    if (!b) return this.work();
    this.release();
    b.occupant = this;
    this.go(b.door.x, b.door.y, { fx: 0, fy: -1 }).do(() => { this.hidden = true; this.think(pick(['Need a quiet spot for this call.', 'Calling the dentist…', 'Interview call with a candidate.', 'Customer escalation call.']), '📞'); });
    this.wait(rnd(5, 18), 'phone', { status: 'On a call in a phone booth' }).do(() => { this.hidden = false; b.occupant = null; });
  }
  gaze() {
    this.release();
    const w = pick(S.windows.filter((x) => !x.exec));
    this.go(w.x, w.y, { fx: w.fx, fy: w.fy }).wait(rnd(1, 2.5), 'drink', { status: 'Looking out the window' }).do(() => {
      const t = W.rain > 0.3 ? 'It\'s pouring out there.' : W.snow > 0.3 ? 'Snow over the city, beautiful.' : W.fog > 0.4 ? 'We\'re literally in the clouds.' : G.minute > 16 * 60 ? 'Nice sunset over the skyline.' : 'Great view from the 24th floor.';
      this.think(t, '🏙️'); this.mood += 2;
    });
  }
  cake() {
    this.ateCake = true; this.release();
    this.go(rnd(4, 6.5), rnd(10, 10.6), { fx: -1, fy: 0.5 }).wait(rnd(3, 8), 'drink', { status: `Birthday cake for ${O.events.birthday.rec.first}!` }).do(() => { this.say(pick(['🎂', '🎉', '🍰', '🎶'])); this.mood += 8; });
  }
  pizza() {
    this.atePizza = true; this.lunchDone = true; this.release();
    this.go(rnd(4, 6.8), rnd(9.8, 10.6), { fx: -1, fy: 0.4 }).wait(0.3, 'reach', { status: 'Grabbing pizza' }).do(() => { this.carry = { food: '#f4a259' }; this.say('🍕'); });
    const s = [...S.kitchenSeats, ...S.loungeSeats].find((x) => !x.occupant);
    if (s) this.sitAt(s);
    this.wait(rnd(10, 20), 'siteat', { status: 'Pizza Friday!' }).do(() => { this.carry = null; this.mood += 6; this.energy += 0.2; });
    this.stand();
  }
  goHome() {
    this.release();
    this.going = true;
    if (this.rec.hot) { this.rec.hot.taken = null; this.rec.hot = null; }
    this.status = 'Heading home';
    this.think(pick(['That\'s a wrap for today.', 'Time to beat the traffic.', 'Off to the gym.', 'See you tomorrow!']), '👋');
    leaveByElevator(this, () => { this.rec.done = this.rec.plan === this.p; this.rec.agent = null; this.rec.totals.days++; removeAgent(this); });
  }
}

// ---------------------------------------------------------------- special roles
class Receptionist extends Worker {
  brain() {
    if (!this.settled || this.leaving() || (this.p.lunch && !this.lunchDone && G.minute >= this.p.lunch.start)) return super.brain();
    const c = this.p.coffees.find((x) => !x.done && x.t <= G.minute);
    if (c) { c.done = true; return this.getCoffee(); }
    if (chance(0.04)) return this.restroom();
    this.work();
  }
}
class OfficeManager extends Worker {
  brain() {
    if (!this.settled || this.leaving() || this.nextMeeting() || (this.p.lunch && !this.lunchDone && G.minute >= this.p.lunch.start)) return super.brain();
    const m = G.minute;
    const it = G.agents.find((a) => a.role === 'it' && a.fixing === 'printer');
    if (O.printer.jammed && !it) return this.fixPrinter();
    if (O.printer.paper < 0.25 && !O.printer.jammed) return this.fixPrinter(true);
    if (O.coffee.beans < 0.25) {
      this.release();
      this.go(S.coffee.serve.x + 0.4, S.coffee.serve.y + 0.5, { fx: -1, fy: 0 }).wait(1, 'reach', { status: 'Refilling the coffee beans' }).do(() => { O.coffee.beans = 1; O.events.beansLogged = false; log('☕ Coffee beans refilled. Crisis averted.', 'event'); });
      return;
    }
    const bd = O.events.birthday;
    if (bd && !bd.served && m >= bd.t - 5) {
      this.release();
      this.go(S.fridge.x, S.fridge.y, { fx: -1, fy: 0 }).wait(0.5, 'reach', { status: 'Getting the birthday cake' }).do(() => { this.carry = { cake: true }; });
      this.go(5.0, 10.4, { fx: 0, fy: 1 }).wait(0.5, 'reach').do(() => { this.carry = null; bd.served = true; log(`🎂 Cake in the kitchen for ${bd.rec.first}'s birthday! Everyone's invited.`, 'event'); G.hooks.moment?.({ x: 5, y: 11, title: `Birthday cake for ${bd.rec.first}!`, icon: '🎂', weight: 3 }); G.hooks.sfx?.('cheer', 5, 11); this.say('🎂'); });
      return;
    }
    const pz = O.events.pizza;
    if (pz && !pz.served && m >= pz.t - 10) {
      this.release();
      leaveByElevator(this);
      this.do(() => { this.hidden = true; this.status = 'Picking up the pizza order downstairs'; });
      this.wait(8, 'idle').do(() => arriveByElevator(this));
      this.do(() => { this.carry = { pizzas: true }; });
      this.go(5.0, 10.4, { fx: 0, fy: 1 }).wait(0.4, 'reach').do(() => { this.carry = null; pz.served = true; log(pz.catering ? '🥗 Catered lunch is set up in the kitchen. Come and get it!' : '🍕 Pizza Friday! Boxes are open in the kitchen.', 'event'); G.hooks.moment?.({ x: 5, y: 11, title: pz.catering ? 'Catered lunch is served' : 'Pizza Friday!', icon: pz.catering ? '🥗' : '🍕', weight: 2 }); });
      return;
    }
    const dry = plants.filter((p) => p.water < 0.35).sort((a, b) => a.water - b.water)[0];
    if (dry && chance(0.6)) {
      this.release();
      this.go(dry.x0 + 0.5, dry.y1 + 0.35 > 27.6 ? dry.y0 - 0.4 : dry.y1 + 0.35).do(() => { this.carry = { can: true }; }).wait(0.4, 'reach', { status: 'Watering the plants' }).do(() => { dry.water = 1; this.carry = null; });
      return;
    }
    if (chance(0.15)) {
      this.release();
      this.go(S.snacks.x, S.snacks.y, { fx: -1, fy: 0 }).wait(1.2, 'reach', { status: 'Restocking the snack shelf' });
      return;
    }
    super.brain();
  }
  fixPrinter(paper) {
    this.release();
    this.fixing = 'printer';
    this.go(S.printer.x + 0.5, S.printer.y, { fx: 0, fy: -1 }).wait(paper ? 0.8 : rnd(1.5, 3), 'reach', { status: paper ? 'Loading paper into the printer' : 'Un-jamming the printer' }).do(() => { if (!paper && O.printer.jammed) log(`🖨️ ${this.rec.first} fixed the printer jam`, 'event'); O.printer.jammed = false; O.printer.paper = 1; this.fixing = null; });
  }
}
class ITSupport extends Worker {
  brain() {
    if (!this.settled || this.leaving() || this.nextMeeting() || (this.p.lunch && !this.lunchDone && G.minute >= this.p.lunch.start)) return super.brain();
    if (O.printer.jammed && !G.agents.some((a) => a.fixing === 'printer' && a !== this)) {
      this.release(); this.fixing = 'printer';
      this.go(S.printer.x + 0.5, S.printer.y, { fx: 0, fy: -1 }).wait(rnd(1.5, 3), 'reach', { status: 'Fixing the printer (again)' }).do(() => { if (O.printer.jammed) log(`🖨️ IT (${this.rec.first}) fixed the printer jam`, 'event'); O.printer.jammed = false; this.fixing = null; });
      return;
    }
    const t = O.tickets.find((k) => !k.claimed && k.rec.agent && !k.rec.agent.hidden && k.rec.agent.seat);
    if (t) {
      t.claimed = true; this.release();
      const a = t.rec.agent, s = a.seat;
      const ox = s.fy !== 0 ? -0.65 : 0, oy = s.fx !== 0 ? -0.65 : 0;
      this.do(() => { this.carry = { laptop: true }; });
      this.go(s.x + ox, s.y + oy, { fx: s.fx || -ox, fy: s.fy || -oy }).wait(rnd(3, 8), 'type', { status: `Helping ${t.rec.first}: ${t.issue}` }).do(() => {
        this.carry = null; O.tickets.splice(O.tickets.indexOf(t), 1);
        t.rec.agent?.think(`IT fixed my ${t.issue.toLowerCase()}. Thanks ${this.rec.first}!`, '🙏');
        log(`🛠️ IT helped ${t.rec.first}: ${t.issue}`, 'work');
      });
      return;
    }
    if (chance(0.12)) {
      this.release();
      const sp = pick(S.server);
      this.go(sp.x, sp.y, { fx: sp.fx, fy: sp.fy, staff: true }).wait(rnd(2, 6), 'clipboard', { status: 'Checking the server room' });
      return;
    }
    super.brain();
  }
}

// ---------------------------------------------------------------- night crew & visitors
class Crew extends OfficePerson {
  constructor(n) {
    super({ kind: 'staff', staff: true, x: 0, y: 0, look: n.look, name: n.name, speed: 1.7 });
    this.n = n; this.role = n.role; this.title = n.title; this.kind = 'crew';
    this.status = 'Arriving for the shift';
    this.round = 0;
  }
  onShift() { return inWindow(G.minute, this.n.start, this.n.end); }
  brain() {
    if (!this.started) { this.started = true; this.think(`Starting my shift (${clock(this.n.start)}–${clock(this.n.end)}).`, '🕗'); }
    if (!this.onShift()) {
      this.release();
      this.carry = null;
      this.think('Shift over.', '👋');
      leaveByElevator(this, () => { this.n.agent = null; removeAgent(this); });
      return;
    }
    if (this.role === 'guard') return this.guard();
    return this.clean();
  }
  guard() {
    const m = G.minute;
    if (m % 60 < 3 || chance(0.08)) {
      // patrol round with a flashlight
      this.release();
      this.do(() => { this.carry = { flashlight: true }; this.flash = true; this.say('🔦'); });
      const pts = [[12, 10.4], [5, 8.5], [6, 14.6], [7, 19.5], [11, 23.5], [11, 26.5], [20, 26], [27, 26], [30.5, 24], [30, 18.5], [30, 12.5], [27, 8.5], [32, 8.4], [27, 13], [21, 15.5], [16, 20.5], [11, 15.5], [5, 6.6], [10.5, 8.6]];
      for (const [x, y] of pts) this.go(x + rnd(-0.2, 0.2), y + rnd(-0.1, 0.1), { status: 'Doing rounds', staff: true });
      this.do(() => { this.carry = null; this.flash = false; });
      return;
    }
    const s = S.reception;
    if (s.occupant && s.occupant !== this) { this.wait(1, 'idle'); return; }
    this.sitAt(s);
    this.wait(rnd(3, 10), 'sitread', { status: pick(['Watching the security cameras', 'Reading a paperback', 'Doing a crossword', 'Logging the rounds']) });
  }
  clean() {
    this.release();
    const r = Math.random();
    if (r < 0.45) {
      // vacuum an aisle
      const rows = [[11, 10.6], [29, 10.6], [29, 15.5], [11, 15.5], [11, 20.5], [29, 20.5], [29, 25.8], [11, 25.8]];
      const st = rndi(0, 3) * 2;
      this.do(() => { this.carry = { vacuum: true }; });
      this.go(rows[st][0], rows[st][1]);
      this.custom((me, dt, s) => { this.anim = 'sweep'; this.status = 'Vacuuming the carpet'; return this.stepToward(rows[st + 1][0], rows[st + 1][1], dt * 0.5); });
      this.do(() => { this.carry = null; });
    } else if (r < 0.75) {
      const bins = fixtures.filter((f) => f.type === 'bin' || f.type === 'bins');
      const b = bins.sort((a, b2) => b2.fill - a.fill)[0];
      this.go(b.x0 + 0.5, b.y0 + 0.9).wait(0.5, 'reach', { status: 'Emptying the trash bins' }).do(() => { b.fill = 0; });
    } else if (r < 0.9) {
      this.go(3.5, 8.6, { fx: -1, fy: 0 }).wait(rnd(2, 4), 'sweep', { status: 'Wiping down the kitchen' });
    } else {
      const r2 = pick(['board', 'cirrus', 'stratus']);
      const rm = rooms[r2];
      this.go((rm.x0 + rm.x1) / 2, rm.y0 + 0.6).wait(rnd(2, 4), 'sweep', { status: `Tidying ${rm.name}` });
    }
  }
}

export class Visitor extends OfficePerson {
  constructor(kind, o = {}) {
    const look = makeLook({});
    look.coat = kind === 'candidate' || kind === 'client' ? pick(['#2b2d42', '#3d405b', '#22333b']) : null;
    if (kind === 'food') { look.shirt = pick(['#2ecc71', '#e67e22', '#d32f2f']); look.hat = 'cap'; look.hatColor = look.shirt; look.parcel = false; }
    if (kind === 'parcel') { look.shirt = '#6d4c41'; look.hat = 'cap'; look.hatColor = '#4e342e'; look.parcel = true; }
    look.scarf = null;
    super({ kind: 'visitor', x: 0, y: 0, look, name: o.name, speed: 1.6 });
    this.vkind = kind; this.kind = 'visitor';
    this.title = { candidate: `Interview candidate (${o.role || ''})`, client: 'Client visitor', food: 'Food delivery courier', parcel: 'Parcel courier' }[kind];
    O.today.visitors++;
  }
}
function spawnVisitor(v) {
  if (v.kind === 'candidate') {
    const b = v.booking;
    const a = new Visitor('candidate', { name: b.candidate.name, role: b.candidate.role });
    addAgent(a); arriveByElevator(a);
    a.go(S.receptionVisitor.x, S.receptionVisitor.y, { fx: 0, fy: 1 }).wait(0.5, 'talk', { status: 'Checking in at reception' }).do(() => { a.think(`Hi, I'm here for the ${b.candidate.role} interview.`, '👔'); log(`👔 Interview candidate ${a.name.split(' ')[0]} arrived for ${b.candidate.role}`, 'visitor'); });
    const w = pick(S.waiting);
    a.go(w.x, w.y, { fx: 0, fy: -1 }).until(() => G.minute >= b.start, 'sit', 40, { status: 'Waiting nervously in the lobby' });
    const seatObj = rooms.huddle.seats[1];
    a.sitAt(seatObj);
    a.until(() => G.minute >= b.end, 'sittalk', 60, { status: `Interviewing for ${b.candidate.role}` }).do(() => { a.think(pick(['I think that went well!', 'Phew. Fingers crossed.', 'Great team, I hope I get it.']), '🤞'); });
    a.stand();
    leaveByElevator(a, () => removeAgent(a));
  } else if (v.kind === 'client') {
    const b = v.booking;
    const co = b.title.split(': ')[1] || 'a client';
    const room = rooms[b.room];
    for (let i = 0; i < (b.guests || 2); i++) {
      const a = new Visitor('client', {});
      a.title = `Visitor from ${co}`;
      addAgent(a); arriveByElevator(a);
      a.go(S.receptionVisitor.x + i * 0.5, S.receptionVisitor.y, { fx: 0, fy: 1 }).wait(0.4, 'talk', { status: 'Signing in at reception' });
      const w = S.waiting[i % S.waiting.length];
      a.go(w.x, w.y, { fx: 0, fy: -1 }).until(() => G.minute >= b.start - 1, 'sit', 30, { status: 'Waiting in the lobby' });
      const seatObj = room.seats[room.seats.length - 1 - i];
      a.sitAt(seatObj);
      a.until(() => G.minute >= b.end, 'sittalk', 90, { status: `In “${b.title}”` });
      a.stand();
      leaveByElevator(a, () => removeAgent(a));
      if (i === 0) log(`🤝 Visitors from ${co} arrived for a pitch in the boardroom`, 'visitor');
    }
  } else if (v.kind === 'food') {
    const a = new Visitor('food', {});
    a.carry = { food: '#c8a06a' };
    addAgent(a); arriveByElevator(a);
    a.go(S.parcels.x, S.parcels.y - 0.05, { fx: 0, fy: 1 }).wait(0.3, 'reach', { status: `Delivering lunch for ${v.rec.first}` }).do(() => { a.carry = null; O.lunchBags.push(v.rec); O.today.deliveries++; a.say('🥡'); });
    leaveByElevator(a, () => removeAgent(a));
  } else if (v.kind === 'parcel') {
    const a = new Visitor('parcel', {});
    addAgent(a); arriveByElevator(a);
    a.go(S.parcels.x, S.parcels.y - 0.05, { fx: 0, fy: 1 }).wait(0.5, 'reach', { status: 'Dropping off parcels' }).do(() => { a.look.parcel = false; const n = rndi(1, 4); O.parcels += n; O.today.deliveries++; log(`📦 ${n} parcel${n > 1 ? 's' : ''} delivered to reception`, 'visitor'); });
    leaveByElevator(a, () => removeAgent(a));
  }
}

class Dog extends OfficePerson {
  constructor(owner) {
    super({ kind: 'dog', x: owner.x, y: owner.y, look: owner.rec.dog, name: owner.rec.dog.name, speed: 1.6 });
    this.kind = 'dog'; this.owner = owner; this.age = owner.rec.dog.age;
    this.leader = owner;
  }
  update(dt) {
    super.update(dt);
    if (this.owner.dead || this.owner.away || this.owner.going) { if (this.owner.dead) removeAgent(this); else { this.x += (this.owner.x - this.x) * Math.min(1, dt * 3); this.y += (this.owner.y - this.y) * Math.min(1, dt * 3); this.hidden = this.owner.hidden; } }
  }
  brain() {
    const s = this.owner.seat || this.owner;
    const r = Math.random();
    if (r < 0.55) { this.go(s.x + rnd(-0.6, 0.6), s.y + (s.fy || 0) * -0.6 + rnd(-0.3, 0.3)).wait(rnd(3, 12), 'sit', { status: `Napping near ${this.owner.name.split(' ')[0]}` }); return; }
    const pals = G.agents.filter((a) => a.kind === 'worker' && !a.hidden && dist(a.x, a.y, this.x, this.y) < 10);
    if (pals.length && r < 0.85) { const p = pick(pals); this.go(p.x + rnd(-0.5, 0.5), p.y + 0.5).do(() => { this.say('❤️'); p.think(`Aww, ${this.name} came to say hi!`, '🐶'); p.mood += 5; }).wait(rnd(1, 3), 'sit', { status: `Getting pets from ${p.name.split(' ')[0]}` }); return; }
    this.go(rnd(3, 8), rnd(14.5, 19)).wait(rnd(2, 5), 'sit', { status: 'Exploring the lounge' });
  }
}

// ---------------------------------------------------------------- spawning
function spawnWorker(rec, warm = false) {
  const Cls = rec.role === 'receptionist' ? Receptionist : rec.role === 'officemgr' ? OfficeManager : rec.role === 'it' ? ITSupport : Worker;
  const a = new Cls(rec);
  rec.agent = a;
  addAgent(a);
  if (warm) {
    const m = G.minute;
    const ongoing = rec.plan.meetings.find((b) => m >= b.start && m < b.end - 4);
    const sp = ongoing ? a.meetingSpot(ongoing) : null;
    const s = sp?.seatObj || (sp?.target ? null : a.homeSeat());
    if (s) { a.x = s.x; a.y = s.y; s.occupant = a; a.seat = s; a.chair = ['desk', 'chair', 'exec', 'reception'].includes(s.kind); a.chairColor = s.color; a.setFace(s.fx, s.fy); }
    else { a.x = sp.target.x; a.y = sp.target.y; }
    a.settled = true;
    for (const c of rec.plan.coffees) if (c.t < m) c.done = true;
    if (rec.plan.lunch && m > rec.plan.lunch.start + rec.plan.lunch.dur * 0.6) a.lunchDone = true;
    for (const b of rec.plan.meetings) if (b.end < m + 4) rec.attended.add(b.id);
    a.status = 'Working';
  } else {
    arriveByElevator(a);
    if (!O.today.first) { O.today.first = rec.name; log(`🌅 First one in: ${rec.name} (${rec.title}) at ${clock(G.minute)}`, 'arrival'); }
    else if (rec.role === 'exec') log(`🏢 ${rec.first}, ${rec.title}, arrived`, 'arrival');
    O.today.arrivals++;
  }
  if (rec.dog && (G.dow === 3 || G.dow === 5) && !rec.plan.weekend) {
    const d = new Dog(a);
    d.x = a.x + 0.3; d.y = a.y + 0.3; d.hidden = a.hidden;
    addAgent(d);
    if (!warm) d.plan.unshift({ type: 'until', cond: () => !a.hidden, anim: 'idle', max: 999 });
  }
  return a;
}
function spawnCrew(n, warm) {
  const a = new Crew(n);
  n.agent = a;
  addAgent(a);
  if (warm) { a.x = 12 + rnd(-1, 1); a.y = 10.5; a.started = true; }
  else { arriveByElevator(a); log(`${n.role === 'guard' ? '🛡️' : '🧹'} ${n.name.split(' ')[0]} (${n.title}) started the shift`, 'staff'); }
}
function crewOnDuty(n, m = G.minute) {
  if (n.days === 'weekday' && !weekday()) return false;
  if (n.days === 'weekend' && weekday()) return false;
  if (n.role === 'guard' && n.days === 'all' && !weekday() && inWindow(m, MIN(7), MIN(19))) return false;
  return inWindow(m, n.start, (n.end - 5 + 1440) % 1440);
}

let lastMin = -1;
function minuteTick(warm = false) {
  const m = Math.floor(G.minute);
  if (m === lastMin && !warm) return;
  lastMin = m;
  for (const r of people) {
    const p = r.plan;
    if (!p.present || r.agent || r.done) continue;
    if (m >= p.arrive && m < p.leave - 5) spawnWorker(r, warm);
  }
  for (const n of NIGHT) {
    if (n.agent && n.agent.dead) n.agent = null;
    if (!n.agent && crewOnDuty(n)) spawnCrew(n, warm);
  }
  if (!warm) {
    for (const v of O.visitorsPlan) if (!v.done && m >= v.t && m < v.t + 20) { v.done = true; spawnVisitor(v); }
    // events
    const dp = O.events.deploy;
    if (dp && !dp.done && m >= dp.t) {
      dp.done = true;
      const v = `v${rndi(3, 4)}.${rndi(0, 19)}.${rndi(0, 9)}`;
      const feat = pick(SHIP);
      O.today.shipped.push(feat);
      log(`🚀 ${v} shipped to production: ${feat}!`, 'work');
      G.hooks.sfx?.('cheer', 17, 13);
      G.hooks.moment?.({ x: 17, y: 13, title: `${v} shipped: ${feat}! The engineers cheer`, icon: '🚀', weight: 3 });
      for (const a of G.agents) if (a.kind === 'worker' && ['platform', 'web', 'mobile', 'product'].includes(a.dept) && !a.hidden) { a.say(pick(['🚀', '🎉', '🥳'])); a.think(`We shipped ${feat}!`, '🚀'); a.mood = clamp(a.mood + 6, 0, 100); }
    }
    const inc = O.events.incident;
    if (inc && !inc.done && m >= inc.t && m < inc.t + 60) {
      inc.done = true; O.incident = true;
      const r = pick(people.filter((x) => x.dept === 'platform' && !x.agent));
      if (r) {
        log(`🚨 Pager alert: API latency spike! ${r.first} (on call) is heading in.`, 'event');
        r.plan = { present: true, arrive: m, leave: m + rndi(60, 120), lunch: null, coffees: [{ t: m + 20, done: false }], meetings: [], oncall: true };
        r.done = false;
        const a = spawnWorker(r);
        a.staffAccess = true; a.staff = true;
        const sp = S.server[0];
        a.plan.push({ type: 'go', x: sp.x, y: sp.y, fx: 0, fy: -1, staff: true }, { type: 'wait', t: rnd(15, 30), anim: 'type', status: 'Rebooting a misbehaving server', fx: 0, fy: -1 }, { type: 'do', fn: () => { O.incident = false; log(`✅ Incident resolved by ${r.first}. Back to bed!`, 'event'); } });
      }
    }
    if (weekday() && m > MIN(9) && m < MIN(17) && chance(0.06)) {
      const r = pick(people.filter((x) => x.agent && !x.agent.hidden && x.role !== 'it'));
      if (r && O.tickets.length < 4) O.tickets.push({ rec: r, issue: pick(['Laptop won\'t connect to Wi-Fi', 'Monitor flickering', 'Forgot password', 'VPN keeps dropping', 'Keyboard spilled coffee', 'Can\'t join video calls', 'Laptop is very slow']), claimed: false });
    }
    // hourly occupancy
    const n = G.agents.filter((a) => a.kind === 'worker' && !a.hidden && !a.away).length;
    const h = Math.floor(m / 60);
    O.today.hourly[h] = Math.max(O.today.hourly[h], n);
    if (n > O.today.peak) O.today.peak = n;
    for (const p of plants) p.water = Math.max(0, p.water - 0.00035);
    for (const f of fixtures) if (f.type === 'bin' || f.type === 'bins') f.fill = Math.min(1, (f.fill || 0) + n * 0.00004);
  }
}

// ---------------------------------------------------------------- lights
export function updateLights(dt) {
  const m = G.minute;
  const off = { '18:00': MIN(18), '19:30': MIN(19, 30), '21:00': MIN(21), always: 1440 }[G.lightsOff || '19:30'];
  const auto = !G.outage && (G.lightsOff === 'always' || (weekday() && m >= MIN(7) && m < off));
  for (const z of zones) {
    let occ = false;
    for (const a of G.agents) if (!a.hidden && a.x >= z.x0 && a.x < z.x1 && a.y >= z.y0 && a.y < z.y1) { occ = true; break; }
    if (occ) z.last = G.t;
    const on = G.outage ? 0 : z.id === 'server' ? (occ ? 1 : 0.15) : auto || G.t - z.last < 10 ? 1 : 0;
    z.level += (on - z.level) * Math.min(1, dt * 3);
  }
}

// ---------------------------------------------------------------- driver
export function step(dt) {
  const prevDay = G.day;
  G.t += dt;
  updateCalendar();
  if (G.day !== prevDay) rollDay();
  updateWeather(dt);
  updateElevators(dt);
  minuteTick();
  for (const a of G.agents) if (!a.dead) a.update(dt);
  if (G.agents.some((a) => a.dead)) G.agents = G.agents.filter((a) => !a.dead);
  for (const s of seats) if (s.occupant && s.occupant.dead) s.occupant = null;
  O.printer.printing = Math.max(0, O.printer.printing - dt);
  updateLights(dt);
  if (O.events.washers) O.washerX = (O.washerX ?? 3) + dt * 0.05;
  G.hooks.tick?.(dt);
}
export function advance(simMinutes) {
  const n = Math.round(simMinutes / 0.05);
  for (let k = 0; k < n; k++) step(0.05);
}
function rollDay() {
  const t = O.today;
  G.hooks.dayEnd?.(t);
  if (t.arrivals || t.coffees) log(`📊 Day wrapped: ${t.peak} people at peak, ${t.meetings} meetings, ${t.coffees} coffees, ${t.tasks} tasks done`, 'day');
  O.yesterday = t; O.days.push(t);
  O.today = freshDay();
  for (const r of people) if (!r.agent) r.done = false;
  newDay();
}

function clearAll() {
  G.agents = []; G.vehicles = []; G.fx = []; G.selected = null; G.follow = false;
  for (const s of seats) s.occupant = null;
  for (const d of desks) d.taken = null;
  for (const r of people) { r.agent = null; r.done = false; r.hot = null; }
  for (const n of NIGHT) n.agent = null;
  for (const e of S.elevators) { e.calls = []; e.arrivals = []; e.open = 0; e.openT = 0; e.target = null; }
  for (const b of S.booths) b.occupant = null;
  O.coffee.queue = []; O.coffee.busy = null; O.micro.queue = []; O.micro.busy = [null, null];
  O.pingpong = [null, null]; O.lunchBags = []; O.tickets = []; O.incident = false;
  lastMin = -1;
}

export function startAt(minuteOfDay, dayOffset = 0) {
  clearAll();
  G.t = (G.day + dayOffset) * 1440 + minuteOfDay;
  updateCalendar();
  newDay();
  // mark past visitors/events as done
  for (const v of O.visitorsPlan) if (v.t < minuteOfDay - 5) v.done = true;
  for (const k of ['birthday', 'pizza', 'deploy', 'incident']) { const e = O.events[k]; if (e && e.t < minuteOfDay - 20) { e.done = true; e.served = true; } }
  for (const r of people) if (r.plan.present && minuteOfDay >= r.plan.leave) r.done = true;
  minuteTick(true);
  O.washerX = O.events.washers ? 3 + Math.max(0, minuteOfDay - O.events.washers.t0) * 0.05 * 60 / 60 : 3;
  advance(2);
}

export function initOffice(startDate, minute) {
  // the office runs on workdays: if today is a weekend, start on the coming Monday
  const d = new Date(startDate);
  const dow = d.getDay();
  if (dow === 6) d.setDate(d.getDate() + 2); else if (dow === 0) d.setDate(d.getDate() + 1);
  G.noRoads = true;
  buildOffice();
  buildPeople();
  initClock(d, minute);
  O.today = freshDay();
  startAt(minute);
  if (dow === 0 || dow === 6) log(`🗓️ It's the weekend in real life, so the office opens on Monday, ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, 'info');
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
