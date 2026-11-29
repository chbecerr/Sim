// Office scene: policies, rare events, recap and ambient sound.
import { G } from '../config.js';
import { rnd, rndi, pick, chance, clamp, dist, clock, vrand } from '../util.js';
import { makeLook, addAgent, removeAgent } from '../people.js';
import { W } from '../clock.js';
import { logHighlights } from '../features.js';
import { O, people, NIGHT, Visitor, arriveByElevator, leaveByElevator } from './sim.js';
import { S, rooms } from './layout.js';
import { log } from '../store.js';

export const SETTINGS = [
  { key: 'policy', label: 'In-office policy', def: 'flex', hint: 'Who comes in (from tomorrow)', options: [['flex', 'Flexible / hybrid'], ['three', '3 set days (Tue–Thu)'], ['full', 'Fully in-office'], ['remote', 'Remote-first']] },
  { key: 'coffee', label: 'Coffee', def: 'espresso', hint: 'Better coffee: more energy, happier people', options: [['drip', 'Basic drip'], ['espresso', 'Espresso machine'], ['barista', 'Barista bar']] },
  { key: 'lunch', label: 'Free lunch', def: 'friday', options: [['none', 'None'], ['friday', 'Pizza Fridays'], ['daily', 'Daily catering']] },
  { key: 'nomeet', label: 'Meeting-free Wednesdays', def: false, type: 'toggle', hint: 'More focus time (from next Wednesday)' },
  { key: 'lights', label: 'Lights switch to motion sensors at', def: '19:30', options: [['18:00', '6:00 PM'], ['19:30', '7:30 PM'], ['21:00', '9:00 PM'], ['always', 'Never (always on)']] },
];
export const MANAGE_NOTE = 'Policies shape attendance, energy and mood. The Floor tab shows the effect on tasks finished and average mood.';
export function applySetting(key, v, initial) {
  if (key === 'policy') G.officePolicy = v;
  else if (key === 'coffee') G.coffeeLevel = v;
  else if (key === 'lunch') G.lunchPolicy = v;
  else if (key === 'nomeet') G.noMeetWed = !!v;
  else if (key === 'lights') G.lightsOff = v;
  if (!initial) log(`🗂️ Policy updated: ${SETTINGS.find((s) => s.key === key).label} → ${typeof v === 'boolean' ? (v ? 'on' : 'off') : SETTINGS.find((s) => s.key === key).options.find((o) => o[0] === v)?.[1]}`, 'info');
}

export const EVENTS = [
  { id: 'outage', icon: '⚡', label: 'Power outage', desc: 'Screens, lights and elevators go down' },
  { id: 'drill', icon: '🚨', label: 'Fire drill', desc: 'Everyone takes the stairs down' },
  { id: 'celebrity', icon: '🌟', label: 'Celebrity visit', desc: 'A famous guest tours the floor' },
  { id: 'inspection', icon: '🧯', label: 'Fire inspection', desc: 'The fire marshal checks the floor' },
  { id: 'donuts', icon: '🍩', label: 'Surprise donuts', desc: 'Free donuts in the kitchen' },
];
const day = { celeb: null, inspection: null, scheduled: [] };
const moment = (m) => G.hooks.moment?.(m);

export function triggerEvent(id) {
  if (id === 'outage' && !G.outage) {
    G.outage = { until: G.t + rnd(10, 25) };
    log('⚡ Power outage! Screens are dark and the elevators have stopped.', 'event');
    moment({ x: 18, y: 15, title: 'Power outage — the whole floor goes dark', icon: '⚡', weight: 4 });
    for (const a of G.agents) if (a.kind === 'worker' && !a.hidden && chance(0.5)) a.think(pick(['Did I save my work?!', 'Is it just us?', 'Guess it\'s a coffee… oh wait.']), pick(['😱', '😬', '🙃']));
  } else if (id === 'drill' && !G.drill) startDrill();
  else if (id === 'celebrity') startCelebrity();
  else if (id === 'inspection') startInspection();
  else if (id === 'donuts') {
    O.events.donuts = { t: G.minute };
    for (const a of G.agents) a.ateDonut = false;
    log('🍩 Someone brought two dozen donuts — they\'re in the kitchen!', 'event');
    moment({ x: 5, y: 11, title: 'Free donuts in the kitchen', icon: '🍩', weight: 2 });
  }
}

function startDrill() {
  G.drill = { until: G.t + rnd(10, 15) };
  log('🚨 Fire drill! Everyone heads for the stairs.', 'event');
  G.hooks.sfx?.('alarm', 18, 15);
  moment({ x: S.stairs.x, y: S.stairs.y, title: 'Fire drill — everyone to the stairs!', icon: '🚨', weight: 5 });
  O.coffee.queue = []; O.coffee.busy = null; O.micro.queue = []; O.micro.busy = [null, null]; O.pingpong = [null, null];
  for (const b of S.booths) b.occupant = null;
  for (const a of G.agents) {
    if (a.dead || a.away || a.kind === 'dog') continue;
    a.clearPlan(); a.release?.(); a.hidden = false; a.inMeeting = null; a.carry = null; a.working = false; a.atTable = false;
    a.go(S.stairs.x + rnd(-0.5, 0.5), S.stairs.y, { fx: 0, fy: -1 });
    a.do(() => { a.hidden = true; a.status = 'Fire drill — waiting outside on the street'; });
    a.until(() => !G.drill, 'idle', 30, { status: 'Fire drill — waiting outside on the street' });
    a.do(() => { a.hidden = false; a.x = S.stairs.x; a.y = S.stairs.y; a.think('Back up all those stairs…', '😮‍💨'); a.energy = Math.max(0.05, (a.energy ?? 0.8) - 0.08); });
  }
}

const CELEBS = [['Vivian Sterling', 'pop star'], ['Marco Valente', 'film actor'], ['Ada Quill', 'bestselling author'], ['Jules Arden', 'Olympic sprinter'], ['Theo Brandt', 'tech billionaire']];
function startCelebrity() {
  const [name, role] = pick(CELEBS);
  const v = new Visitor('client', { name });
  v.name = name; v.title = `Celebrity guest (${role})`; v.celeb = true;
  Object.assign(v.look, { glasses: true, coat: '#c9a227', hat: chance(0.5) ? 'hat' : null, hatColor: '#111' });
  addAgent(v); arriveByElevator(v);
  const tour = [[S.receptionVisitor.x, S.receptionVisitor.y], [18, 11], [13, 16], [23, 21], [27.5, 17], [5, 11], [5, 16.5], [20, 10.5]];
  for (const [x, y] of tour) v.go(x + rnd(-0.3, 0.3), y + rnd(-0.3, 0.3)).wait(rnd(1, 2.5), 'talk', { status: 'Touring the office' }).do(() => v.say(pick(['😎', '✌️', '👋'])));
  leaveByElevator(v, () => removeAgent(v));
  day.celeb = `${name} (${role})`;
  log(`🌟 ${name}, the ${role}, is getting a tour of the floor!`, 'event');
  moment({ agent: v, title: `${name} (${role}) is touring the office!`, icon: '🌟', weight: 4 });
}
function fans(dt) {
  const c = G.agents.find((a) => a.celeb && !a.dead && !a.hidden);
  if (!c || !chance(dt * 1.0)) return;
  const f = pick(G.agents.filter((a) => a.kind === 'worker' && !a.fan && !a.hidden && !a.inMeeting && dist(a.x, a.y, c.x, c.y) < 6));
  if (!f) return;
  f.fan = true;
  f.release?.();
  f.clearPlan();
  f.go(c.x + rnd(-0.7, 0.7), c.y + rnd(0.4, 0.9)).wait(rnd(0.5, 1), 'reach', { status: `Getting a selfie with ${c.name.split(' ')[0]} 📸` }).do(() => { f.say('📸'); G.hooks.sfx?.('camera', f.x, f.y); f.mood = clamp(f.mood + 10, 0, 100); f.think(`Selfie with ${c.name}!! Posting this immediately.`, '🤩'); });
}

function startInspection() {
  const v = new Visitor('client', { name: `Fire Marshal ${pick(['Okonkwo', 'Reyes', 'Lindgren', 'Haddad'])}` });
  v.title = 'City fire marshal';
  Object.assign(v.look, { shirt: '#b71c1c', coat: '#1a237e', hat: 'cap', hatColor: '#b71c1c' });
  v.staff = true;
  addAgent(v); arriveByElevator(v);
  for (const [x, y, s] of [[S.stairs.x, 8.2, 'Checking the stairwell door'], [3.6, 11, 'Checking the kitchen extinguisher'], [5.5, 6.6, 'Inspecting the server room'], [9, 22.6, 'Checking boardroom exits'], [30.6, 24, 'Measuring aisle widths'], [27, 8.5, 'Checking exit signs']]) v.go(x, y, { staff: true }).wait(rnd(0.8, 1.6), 'clipboard', { status: s });
  v.do(() => {
    const issues = (O.printer.jammed ? 1 : 0) + (chance(0.3) ? 1 : 0);
    const res = issues ? `passed with ${issues} note${issues > 1 ? 's' : ''}` : 'passed with flying colors';
    day.inspection = res;
    log(`🧯 Fire inspection ${res}.`, 'event');
    moment({ agent: v, title: `Fire inspection ${res}`, icon: '🧯', weight: 2 });
  });
  leaveByElevator(v, () => removeAgent(v));
  log('🧯 The fire marshal arrived for an inspection.', 'event');
  moment({ agent: v, title: 'Surprise fire inspection', icon: '🧯', weight: 2 });
}

let lastDay = -1;
G.hooks.tick = (dt) => {
  if (G.day !== lastDay) {
    lastDay = G.day;
    day.scheduled = [];
    if (G.dow >= 1 && G.dow <= 5) for (const [id, p] of [['outage', 0.05], ['drill', 0.06], ['celebrity', 0.06], ['inspection', 0.07], ['donuts', 0.2]]) if (chance(p)) day.scheduled.push({ id, t: rndi(9 * 60 + 30, 16 * 60 + 30) });
  }
  for (const s of day.scheduled) if (!s.done && G.minute >= s.t && G.minute < s.t + 30) { s.done = true; triggerEvent(s.id); }
  if (G.outage && G.t >= G.outage.until) { G.outage = null; log('💡 Power is back. Everyone rushes to check if their work saved.', 'event'); moment({ x: 18, y: 15, title: 'Power restored', icon: '💡', weight: 2 }); }
  if (G.drill && G.t >= G.drill.until) { G.drill = null; log('✅ Fire drill over — everyone is climbing back up.', 'event'); }
  fans(dt);
};

function build(t, dayIdx, date) {
  const rs = people.filter((r) => r.td);
  const top = (k) => rs.slice().sort((a, b) => b.td[k] - a.td[k])[0];
  const standouts = [];
  const tk = top('tasks'); if (tk && tk.td.tasks) standouts.push({ icon: '✅', name: tk.name, why: `finished the most tasks (${tk.td.tasks})` });
  const cf = top('coffees'); if (cf && cf.td.coffees) standouts.push({ icon: '☕', name: cf.name, why: `coffee champion with ${cf.td.coffees} cups` });
  const mt = top('meetings'); if (mt && mt.td.meetings) standouts.push({ icon: '📅', name: mt.name, why: `survived ${mt.td.meetings} meetings` });
  if (t.shipped?.length) standouts.push({ icon: '🚀', name: 'Engineering', why: `shipped ${t.shipped.join(', ')}` });
  if (day.celeb) standouts.push({ icon: '🌟', name: day.celeb, why: 'toured the floor' });
  if (day.inspection) standouts.push({ icon: '🧯', name: 'Fire inspection', why: day.inspection });
  return {
    title: `Nimbus HQ — ${date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}`,
    kicker: `Day ${dayIdx + 1} recap`,
    kpis: [['People at peak', t.peak], ['Meetings', t.meetings], ['Coffees', t.coffees], ['Tasks done', t.tasks], ['Emails', t.emails], ['Elevator rides', t.elevator]],
    standouts, events: logHighlights(dayIdx, ['event', 'visitor', 'work', 'meeting', 'arrival']),
  };
}
G.hooks.dayEnd = (t) => {
  if (!t.arrivals && !t.coffees) return;
  const d = new Date(G.date); d.setDate(d.getDate() - 1);
  G.hooks.recap?.(build(t, G.day - 1, d));
  day.celeb = null; day.inspection = null;
};
export const recapNow = () => build(O.today, G.day, G.date);

let flashed = false;
export function soundLevels() {
  const n = G.agents.filter((a) => a.kind === 'worker' && !a.hidden).length;
  if (W.flash > 0.8 && !flashed) { flashed = true; G.hooks.sfx?.('thunder'); } else if (W.flash < 0.2) flashed = false;
  return { hvac: G.outage ? 0 : 0.8, chatter: clamp(n / 45, 0, 1) * (G.outage ? 1.3 : 1), rain: W.rain * 0.5, wind: clamp(0.2 + W.wind * 0.4, 0, 1), traffic: 0.12 };
}
