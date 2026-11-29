// Office HUD: stats tabs, calendar, directory and inspector.
import { G } from '../config.js';
import { clock12, clock, clamp, vrand } from '../util.js';
import { W, weatherIcon, weatherLabel, DOW, MONTH, sunTimes } from '../clock.js';
import { drawPerson, drawDog } from '../draw.js';
import { O, people, NIGHT, COMPANY, FLOOR } from './sim.js';
import { rooms, S, DEPTS, zones } from './layout.js';
import { renderManage } from '../features.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let tab = 'floor', lastStats = 0, lastInspect = 0;

const JUMPS = [[390, '6:30 Empty office'], [480, '8:00 Early birds'], [585, '9:45 Stand-up'], [735, '12:15 Lunch rush'], [900, '15:00 Afternoon'], [960, '16:00 Late afternoon'], [1110, '18:30 Cleaning crew'], [1260, '21:00 Night owls'], [120, '2:00 Night security']];

export function initUI(h) {
  document.title = `${COMPANY} — Office Sim`;
  $('#brandName').textContent = 'Nimbus HQ';
  $('#brandLogo').textContent = '🏢';
  $('#help').innerHTML = 'Drag to pan · Scroll / pinch to zoom · Click people, desks, rooms, the elevators &amp; more';
  $('#tgRandom').innerHTML = '<i>🎲</i><span> Random person</span>';
  $('#jump').innerHTML = '<option value="">⏩ Skip to…</option>' + JUMPS.map(([m, l]) => `<option value="${m}">${l}</option>`).join('');
  $('#tabs').innerHTML = ['floor:Floor', 'rooms:Calendar', 'people:People', 'log:Log', 'manage:Manage'].map((s, i) => { const [k, l] = s.split(':'); return `<button data-t="${k}" class="${i ? '' : 'on'}">${l}</button>`; }).join('');
  $('#speed').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) h.speed(b.dataset.s); });
  $('#jump').addEventListener('change', (e) => { if (e.target.value) { h.jump(+e.target.value); e.target.value = ''; } });
  $('#wx').addEventListener('change', (e) => h.weather(e.target.value));
  $('#tgLabels').addEventListener('click', () => { G.showLabels = !G.showLabels; syncToggles(); });
  $('#tgWalls').addEventListener('click', () => { G.cutaway = !G.cutaway; syncToggles(); });
  $('#tgFollow').addEventListener('click', () => { G.follow = !G.follow && !!G.selected; syncToggles(); });
  $('#tgRandom').addEventListener('click', () => pickRandom());
  $('#tgPanel').addEventListener('click', () => document.body.classList.toggle('nostats'));
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; for (const x of document.querySelectorAll('#tabs button')) x.classList.toggle('on', x === b); lastStats = 0; updateStats(); });
  const select = (id) => { const a = G.agents.find((x) => x.id === id); if (a) { G.selected = a; G.follow = true; syncToggles(); lastInspect = 0; } };
  $('#stats').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) select(+b.dataset.id); const r = e.target.closest('[data-room]'); if (r) { G.selected = { kind: 'room', r: rooms[r.dataset.room] }; lastInspect = 0; } });
  $('#inspector').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'close') { G.selected = null; G.follow = false; }
    if (b.dataset.act === 'follow') G.follow = !G.follow;
    if (b.dataset.act === 'sel') select(+b.dataset.id);
    syncToggles(); lastInspect = 0;
  });
  G.hooks.onLog = () => renderLog();
  syncToggles();
}

export function pickRandom() {
  let pool = G.agents.filter((a) => a.kind === 'worker' && !a.hidden && !a.dead);
  if (!pool.length) pool = G.agents.filter((a) => !a.dead && !a.hidden);
  if (!pool.length) return;
  G.selected = pool[Math.floor(vrand() * pool.length)];
  G.follow = true; lastInspect = 0; syncToggles();
}
export function syncToggles() {
  $('#tgLabels').classList.toggle('on', G.showLabels);
  $('#tgWalls').classList.toggle('on', G.cutaway);
  $('#tgFollow').classList.toggle('on', G.follow);
  for (const b of document.querySelectorAll('#speed button')) b.classList.toggle('on', (b.dataset.s === 'pause' && G.paused) || (!G.paused && +b.dataset.s === G.speed));
}

const workdayOpen = () => G.dow >= 1 && G.dow <= 5 && G.minute >= 7 * 60 && G.minute < 19 * 60 + 30;
export function updateHUD(now) {
  $('#time').textContent = clock12(G.minute);
  const d = G.date;
  $('#date').textContent = `${DOW[d.getDay()]}, ${MONTH[d.getMonth()]} ${d.getDate()} · Floor ${FLOOR}`;
  $('#weather').innerHTML = `<span class="big">${weatherIcon()}</span><span><b>${Math.round(W.temp)}°C</b><small>${weatherLabel()}</small></span>`;
  const os = $('#openStatus');
  const weekend = G.dow === 0 || G.dow === 6;
  const st = G.outage ? ['POWER OUT', 'closed'] : G.drill ? ['FIRE DRILL', 'closed'] : weekend ? ['WEEKEND', 'warn'] : workdayOpen() ? (G.minute > 17 * 60 + 30 ? ['WINDING DOWN', 'warn'] : ['WORKDAY', 'open']) : ['AFTER HOURS', 'closed'];
  os.textContent = st[0]; os.className = 'status ' + st[1];
  if (now - lastStats > 400) { lastStats = now; updateStats(); }
  if (now - lastInspect > 250) { lastInspect = now; updateInspector(); }
}

const bar = (v, col) => `<span class="bar"><i style="width:${clamp(v, 0, 1) * 100}%;background:${col}"></i></span>`;
const moodFace = (m) => (m > 78 ? '😄' : m > 60 ? '🙂' : m > 42 ? '😐' : m > 25 ? '😕' : '😠');

function where(a) {
  if (!a) return 'Not in today';
  if (a.away) return 'Out for lunch';
  if (a.hidden && a.status?.includes('restroom')) return 'In the restroom';
  if (a.hidden && a.status?.includes('booth')) return 'In a phone booth';
  if (a.hidden) return 'In the elevator';
  return a.status || '';
}

function updateStats() {
  const el = $('#statBody');
  const workers = G.agents.filter((a) => a.kind === 'worker');
  const onFloor = workers.filter((a) => !a.away).length;
  const inMeet = workers.filter((a) => a.inMeeting && !a.hidden).length;
  const atDesk = workers.filter((a) => a.working && a.cur?.type === 'custom' && a.seat?.kind === 'desk').length;
  const T = O.today;
  if (tab === 'manage') { if (!el.dataset.manage) renderManage(el); return; }
  el.dataset.manage = '';
  if (tab === 'floor') {
    const avgMood = workers.length ? workers.reduce((s, a) => s + a.mood, 0) / workers.length : 0;
    const avgEn = workers.length ? workers.reduce((s, a) => s + a.energy, 0) / workers.length : 0;
    const mx = Math.max(10, ...T.hourly), h = Math.floor(G.minute / 60);
    const zonesOn = zones.filter((z) => z.level > 0.5).length;
    el.innerHTML = `
      <div class="kpis">
        <div><b>${onFloor}</b><small>people on the floor</small></div>
        <div><b>${inMeet}</b><small>in meetings</small></div>
        <div><b>${atDesk}</b><small>heads-down at desks</small></div>
      </div>
      <div class="rows">
        <div><span>Average mood</span><b>${workers.length ? moodFace(avgMood) + ' ' + Math.round(avgMood) + '%' : '—'}</b></div>
        <div><span>Average energy</span><b>${workers.length ? Math.round(avgEn * 100) + '%' : '—'}</b></div>
        <div><span>Coffees brewed</span><b>☕ ${T.coffees}</b></div>
        <div><span>Emails sent</span><b>${T.emails}</b></div>
        <div><span>Tasks finished</span><b>${T.tasks}</b></div>
        <div><span>Meetings held</span><b>${T.meetings}</b></div>
        <div><span>Elevator rides</span><b>${T.elevator}</b></div>
        <div><span>Pages printed</span><b>${T.pages}${T.jams ? ` · ${T.jams} jam${T.jams > 1 ? 's' : ''}` : ''}</b></div>
        <div><span>Visitors & couriers</span><b>${T.visitors}</b></div>
        <div><span>Coffee beans left</span><b>${Math.round(O.coffee.beans * 100)}%</b></div>
        <div><span>Printer</span><b>${O.printer.jammed ? '⚠️ Jammed' : 'OK'} · paper ${Math.round(O.printer.paper * 100)}%</b></div>
        <div><span>Light zones on</span><b>${zonesOn}/${zones.length}</b></div>
        ${O.today.shipped.length ? `<div><span>Shipped today</span><b>🚀 ${esc(O.today.shipped.join(', '))}</b></div>` : ''}
        ${O.yesterday ? `<div class="muted"><span>Yesterday</span><b>${O.yesterday.peak} people · ${O.yesterday.meetings} meetings</b></div>` : ''}
      </div>
      <h4>People on the floor by hour</h4>
      <div class="chart">${T.hourly.map((v, i) => `<i class="${i === h ? 'now' : ''} ${i < 7 || i >= 20 ? 'closed' : ''}" style="height:${(v / mx) * 100}%" title="${i}:00 — ${v} people"></i>`).join('')}</div>
      <div class="axis"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>`;
  } else if (tab === 'rooms') {
    const m = G.minute;
    const list = Object.values(rooms).filter((r) => r.bookings.length || r.kind === 'meeting');
    const special = O.bookings.filter((b) => b.room === 'standup' || b.room === 'lounge');
    el.innerHTML = (special.length ? `<h4>Team events</h4><div class="cal">${special.map((b) => calRow(b, m)).join('')}</div>` : '') +
      list.map((r) => `<h4 data-room="${r.id}" style="cursor:pointer">${esc(r.name)}</h4><div class="cal">${r.bookings.length ? r.bookings.map((b) => calRow(b, m)).join('') : '<div class="muted">No bookings today</div>'}</div>`).join('') +
      (G.dow === 0 || G.dow === 6 ? '<p class="note">It\'s the weekend — no meetings are scheduled.</p>' : '');
  } else if (tab === 'people') {
    const groups = {};
    for (const r of people) { const k = r.role === 'exec' ? 'Leadership' : r.role === 'receptionist' ? 'Front desk' : DEPTS[r.dept]?.name || 'Other'; (groups[k] = groups[k] || []).push(r); }
    const crew = NIGHT.map((n) => ({ name: n.name, title: n.title, agent: n.agent, crew: true, start: n.start, end: n.end }));
    el.innerHTML = `<div class="roster">${Object.entries(groups).map(([g, rs]) => `<h4>${esc(g)}</h4>` + rs.map((r) => row(r)).join('')).join('')}<h4>Building crew</h4>${crew.map((r) => row(r)).join('')}</div>`;
  } else if (tab === 'log') renderLog(el);
}
function calRow(b, m) {
  const now = m >= b.start && m < b.end, past = m >= b.end;
  return `<div class="${now ? 'now' : past ? 'past' : ''}"><time>${clock(b.start)}–${clock(b.end)}</time><span>${esc(b.title)}<small>${b.attendees.length} people${b.guests ? ` + ${b.guests} guests` : ''}${b.candidate ? ' + candidate' : ''}</small></span></div>`;
}
function row(r) {
  const a = r.agent;
  const on = a && !a.dead;
  const icon = r.crew ? (r.title.includes('Security') ? '🛡️' : '🧹') : r.role === 'exec' ? '⭐' : r.role === 'it' ? '🛠️' : r.role === 'officemgr' ? '📋' : r.role === 'receptionist' ? '🛎️' : '💼';
  const status = on ? where(a) : r.crew ? `Shift ${clock(r.start)}–${clock(r.end)}` : r.plan?.present ? (r.done ? 'Gone home' : `Arrives ~${clock(r.plan.arrive)}`) : 'Working from home / off';
  return `<div class="${on ? 'on' : ''}" ${on ? `data-id="${a.id}"` : ''}><span>${icon}</span><b>${esc(r.name)}</b><small>${esc(r.title)}</small><em>${esc(status)}</em></div>`;
}
function renderLog(target) {
  const el = target || (tab === 'log' ? $('#statBody') : null);
  $('#ticker').innerHTML = G.log.slice(0, 3).map((e) => `<div><time>${clock(e.t)}</time> ${esc(e.msg)}</div>`).join('');
  if (el) el.innerHTML = `<div class="log">${G.log.map((e) => `<div><time>${clock(e.t)}</time><span>${esc(e.msg)}</span></div>`).join('')}</div>`;
}

// ---------------------------------------------------------------- inspector
const portrait = document.createElement('canvas');
let portraitFor = null, portraitURL = '';
function drawPortrait(a) {
  const c = portrait; c.width = 120; c.height = 120;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(60, 60, 10, 60, 60, 70);
  grd.addColorStop(0, '#eef4ff'); grd.addColorStop(1, '#c9dafc');
  g.fillStyle = grd; g.beginPath(); g.arc(60, 60, 58, 0, 7); g.fill();
  const fake = { ...a, x: 0, y: 0, fx: 0.7, fy: 0.7, moving: false, umbrella: null, bubble: null, chair: false, anim: null, carry: null };
  if (a.kind === 'dog') { g.setTransform(3.2, 0, 0, 3.2, 60, 96); drawDog(g, { ...fake, anim: 'sit' }); }
  else { const s = 2.0 / (a.look.scale || 1); g.setTransform(s, 0, 0, s, 60, 112); drawPerson(g, fake); }
  return c.toDataURL();
}
const head = (title, sub, img) => `<div class="ihead">${img ? `<img src="${img}" alt="">` : ''}<div><h3>${esc(title)}</h3><p>${sub}</p></div><button data-act="close" title="Close">✕</button></div>`;

function updateInspector() {
  const el = $('#inspector');
  const a = G.selected;
  if (!a || a.dead) { el.classList.add('hidden'); portraitFor = null; if (a?.dead) G.selected = null; return; }
  el.classList.remove('hidden');
  let html = '';
  if (a.cls === 'person') {
    if (portraitFor !== a.id) { portraitURL = drawPortrait(a); portraitFor = a.id; }
    const follow = `<div class="iact"><button data-act="follow" class="${G.follow ? 'on' : ''}">${G.follow ? '📍 Following' : '📍 Follow'}</button></div>`;
    if (a.kind === 'worker') {
      const r = a.rec, p = a.p;
      const dept = r.dept ? DEPTS[r.dept] : null;
      html += head(a.name, `${esc(r.title)}${dept ? ` · <span style="color:${dept.color}">${esc(dept.short)}</span>` : ''} · ${a.age}`, portraitURL);
      html += `<div class="istatus">${moodFace(a.mood)} <span>${esc(where(a))}</span></div>`;
      html += `<div class="igrid">
        <div><small>Mood</small>${bar(a.mood / 100, a.mood > 60 ? '#2ecc71' : a.mood > 35 ? '#f39c12' : '#e74c3c')}</div>
        <div><small>Energy</small>${bar(a.energy, a.energy > 0.5 ? '#3b82f6' : a.energy > 0.25 ? '#f39c12' : '#e74c3c')}</div>
        <div><small>Arrived · leaves</small><b>${clock(p.arrive)} · ~${clock(p.leave)}</b></div>
        <div><small>Desk</small><b>${r.exec ? 'Corner office' : r.role === 'receptionist' ? 'Front desk' : r.desk ? `${DEPTS[r.desk.dept].short} pod, seat ${r.desk.id % 6 + 1}` : 'Hot desk'}</b></div>
        <div><small>Coffees today</small><b>☕ ${p.coffees.filter((c) => c.done).length}</b></div>
        <div><small>Lunch</small><b>${p.lunch ? `${clock(p.lunch.start)} · ${{ kitchen: 'kitchen', out: 'eating out', desk: 'at desk', delivery: 'delivery' }[p.lunch.type]}` : '—'}</b></div>
      </div>`;
      html += `<h4>Current task</h4><div class="task"><b>${esc(r.task.title)}</b>${bar(r.task.p, dept?.color || '#3b6fd8')}<small>${r.totals.tasks} tasks finished all-time · ${r.totals.meetings} meetings attended</small></div>`;
      if (p.meetings.length) html += `<h4>Today's calendar</h4><div class="cal">${p.meetings.map((b) => calRow(b, G.minute)).join('')}</div>`;
      if (a.dog || G.agents.find((d) => d.kind === 'dog' && d.owner === a)) { const d = G.agents.find((x) => x.kind === 'dog' && x.owner === a); if (d) html += `<div class="companions"><button data-act="sel" data-id="${d.id}">🐶 ${esc(d.name)}</button></div>`; }
    } else if (a.kind === 'dog') {
      html += head(a.name, `🐶 Office dog · ${a.age} yrs`, portraitURL);
      html += `<div class="istatus">🐾 <span>${esc(a.status || 'Being a good dog')}</span></div><div class="companions"><button data-act="sel" data-id="${a.owner.id}">👤 ${esc(a.owner.name)}</button></div>`;
    } else {
      html += head(a.name, esc(a.title || ''), portraitURL);
      html += `<div class="istatus">${a.kind === 'crew' ? (a.role === 'guard' ? '🛡️' : '🧹') : '🪪'} <span>${esc(where(a))}</span></div>`;
      if (a.kind === 'crew') html += `<div class="igrid"><div><small>Shift</small><b>${clock(a.n.start)} – ${clock(a.n.end)}</b></div></div>`;
    }
    if (a.thoughts?.length) html += `<h4>Thoughts & activity</h4><ul class="thoughts">${a.thoughts.slice(0, 10).map((t) => `<li><time>${clock(t.t)}</time>${esc(t.msg)}</li>`).join('')}</ul>`;
    html += follow;
  } else if (a.kind === 'room') {
    const r = a.r;
    const m = G.minute;
    const cur = r.bookings.find((b) => m >= b.start && m < b.end);
    html += head(r.name, r.kind === 'meeting' ? `Seats ${r.cap}` : r.kind === 'office' ? 'Private office' : 'Meeting spot', null);
    html += `<div class="istatus">${cur ? '🔴' : '🟢'} <span>${cur ? `In use: ${esc(cur.title)} (until ${clock(cur.end)})` : 'Available right now'}</span></div>`;
    if (cur) html += `<h4>In the room</h4><div class="companions">${[...cur.present].filter((p) => !p.dead).map((p) => `<button data-act="sel" data-id="${p.id}">${esc(p.name.split(' ')[0])}</button>`).join('') || '<span class="note">Nobody has shown up yet.</span>'}</div>`;
    html += `<h4>Today's bookings</h4><div class="cal">${r.bookings.length ? r.bookings.map((b) => calRow(b, m)).join('') : '<div class="muted">Nothing booked</div>'}</div>`;
  } else if (a.kind === 'elevator') {
    const e = a.e;
    html += head(`Elevator ${e.id + 1}`, `Serving floors 1–40`, null);
    html += `<div class="istatus">🛗 <span>${e.floor === FLOOR ? (e.open > 0.1 ? 'Doors open on 24' : 'Waiting on 24') : `On floor ${e.floor}${e.target != null ? ` → heading to ${e.target}` : ''}`}</span></div>`;
    html += `<div class="igrid"><div><small>Waiting here</small><b>${e.calls.length}</b></div><div><small>Rides today (all cars)</small><b>${O.today.elevator}</b></div></div>`;
  } else if (a.kind === 'zone') {
    const z = a.z;
    const names = { server: 'Server room', lobby: 'Elevator lobby & reception', kitchen: 'Kitchen', lounge: 'Lounge', podsA: 'Engineering pods', podsB: 'Design, Product & Data pods', podsC: 'Sales, Marketing & People pods', east: 'Printers & whiteboard area', corr: 'Executive corridor', booths: 'Phone booths & huddle table' };
    html += head(names[z.id] || z.id, 'Area', null);
    html += `<div class="istatus">💡 <span>Lights ${z.level > 0.5 ? 'on' : 'off'}${z.id !== 'server' ? ' (motion sensors after hours)' : ''}</span></div>`;
    const here = G.agents.filter((p) => !p.hidden && p.x >= z.x0 && p.x < z.x1 && p.y >= z.y0 && p.y < z.y1);
    if (here.length) html += `<h4>Here now</h4><div class="companions">${here.slice(0, 16).map((p) => `<button data-act="sel" data-id="${p.id}">${esc(p.name.split(' ')[0])}</button>`).join('')}</div>`;
  } else if (a.kind === 'fixture') {
    const f = a.f;
    const info = fixtureInfo(f);
    html += head(info[0], info[1] || 'Furniture', null);
    if (info[2]) html += info[2];
  } else if (a.kind === 'info') {
    html += head(a.title, '', null) + `<p class="note">${esc(a.text)}</p>`;
  }
  el.innerHTML = html;
}

function fixtureInfo(f) {
  switch (f.type) {
    case 'pod': {
      const d = DEPTS[f.dept];
      const rows = f.desks.map((k) => { const o = k.owner; const ag = o?.agent; return `<div class="${ag ? 'on' : ''}" ${ag ? `data-id="${ag.id}"` : ''}><span>${o ? '💼' : '🪑'}</span><b>${o ? esc(o.name) : 'Empty desk'}</b><small>${o ? esc(o.title) : 'Free for hot-desking'}</small><em>${o ? esc(ag ? where(ag) : o.plan?.present ? (o.done ? 'Gone home' : 'Not in yet') : 'Remote today') : ''}</em></div>`; }).join('');
      return [`${d.name} pod`, '6 desks', `<div class="roster">${rows}</div>`];
    }
    case 'coffee': return ['Espresso machine', 'Kitchen', `<div class="igrid"><div><small>Cups today</small><b>☕ ${O.today.coffees}</b></div><div><small>Beans</small>${bar(O.coffee.beans, O.coffee.beans > 0.25 ? '#8d6e63' : '#e74c3c')}</div><div><small>In line</small><b>${O.coffee.queue.length}</b></div></div>`];
    case 'printer': return ['Printer / copier', 'Shared', `<div class="igrid"><div><small>Status</small><b>${O.printer.jammed ? '⚠️ Paper jam' : 'Ready'}</b></div><div><small>Paper</small>${bar(O.printer.paper, '#90a4ae')}</div><div><small>Pages today</small><b>${O.today.pages}</b></div><div><small>Jams today</small><b>${O.today.jams}</b></div></div>`];
    case 'reception': return ['Reception desk', 'Front desk', `<div class="igrid"><div><small>Parcels waiting</small><b>📦 ${O.parcels}</b></div><div><small>Lunch bags</small><b>🥡 ${O.lunchBags.length}</b></div><div><small>Visitors today</small><b>${O.today.visitors}</b></div></div>`];
    case 'microwave': return ['Microwaves', 'Kitchen', `<p class="note">${O.micro.busy.filter(Boolean).length}/2 in use, ${O.micro.queue.length} waiting. Lunch rush peaks around 12:30.</p>`];
    case 'rack': return ['Server racks', 'Server room', `<p class="note">${O.incident ? '🚨 Alarm! Latency spike — the on-call engineer is on the way.' : 'All systems green. Blinking lights mean things are happening.'}</p>`];
    case 'plant': return ['Office plant', ['Fiddle-leaf fig', 'Snake plant', 'Monstera'][f.variant], `<div class="igrid"><div><small>Water</small>${bar(f.water, f.water > 0.35 ? '#43a047' : '#e74c3c')}</div></div><p class="note">The office manager waters plants when they get thirsty.</p>`];
    case 'booth': { const b = S.booths.find((q) => q.fix === f); return ['Phone booth', b?.occupant ? 'In use' : 'Free', b?.occupant ? `<div class="companions"><button data-act="sel" data-id="${b.occupant.id}">📞 ${esc(b.occupant.name)}</button></div>` : '']; }
    case 'pingpong': return ['Ping-pong table', 'Lounge', '<p class="note">Lunchtime tournaments are fierce.</p>'];
    case 'whiteboard': return ['Whiteboard', 'Sprint 42', '<p class="note">Where engineering holds its 9:45 stand-up.</p>'];
    case 'fridge': return ['Fridge', 'Kitchen', '<p class="note">Please label your lunch. — Management</p>'];
    case 'arcade': return ['Arcade cabinet', 'Lounge', '<p class="note">High score held by someone in Data. Nobody knows who.</p>'];
    case 'execdesk': return ['Executive desk', 'Corner office', ''];
    case 'tv': return ['Lounge TV', '', '<p class="note">Used for all-hands slides on Fridays and video games the rest of the week.</p>'];
    default: return [f.type.replace(/^\w/, (c) => c.toUpperCase()), ''];
  }
}
