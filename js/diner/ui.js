// Diner HUD: stats tabs, table board, kitchen rail, staff list and inspector.
import { G } from '../config.js';
import { money, clock12, clock, clamp, vrand } from '../util.js';
import { W, weatherIcon, weatherLabel, DOW, MONTH } from '../clock.js';
import { drawPerson } from '../draw.js';
import { renderManage } from '../features.js';
import { D, MENU, tables } from './sim.js';
import { DN } from './state.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let tab = 'diner', lastStats = 0, lastInspect = 0;
const JUMPS = [[315, '5:15 Early birds'], [450, '7:30 Breakfast rush'], [720, '12:00 Lunch'], [900, '15:00 Pie o\'clock'], [1110, '18:30 Dinner'], [1320, '22:00 Late crowd'], [110, '1:50 Bar-close rush'], [240, '4:00 Dead of night']];

export function initUI(h) {
  document.title = 'Lucky Star Diner — City Sim';
  $('#brandName').textContent = 'Lucky Star';
  $('#brandLogo').textContent = '🍳';
  $('#help').innerHTML = 'Drag to pan · Scroll / pinch to zoom · Click guests, staff, tables, the kitchen &amp; more';
  $('#tgRandom').innerHTML = '<i>🎲</i><span> Random guest</span>';
  $('#jump').innerHTML = '<option value="">⏩ Skip to…</option>' + JUMPS.map(([m, l]) => `<option value="${m}">${l}</option>`).join('');
  $('#tabs').innerHTML = ['diner:Diner', 'tables:Tables', 'kitchen:Kitchen', 'staff:Staff', 'log:Log', 'manage:Manage'].map((s, i) => { const [k, l] = s.split(':'); return `<button data-t="${k}" class="${i ? '' : 'on'}">${l}</button>`; }).join('');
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
  $('#stats').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) select(+b.dataset.id); });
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
  let pool = G.agents.filter((a) => a.kind === 'guest' && a.indoor && !a.dead);
  if (!pool.length) pool = G.agents.filter((a) => !a.dead && !a.hidden && a.cls === 'person');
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
export function updateHUD(now) {
  $('#time').textContent = clock12(G.minute);
  const d = G.date;
  $('#date').textContent = `${DOW[d.getDay()]}, ${MONTH[d.getMonth()]} ${d.getDate()} · Day ${G.day + 1}`;
  $('#weather').innerHTML = `<span class="big">${weatherIcon()}</span><span><b>${Math.round(W.temp)}°C</b><small>${weatherLabel()}</small></span>`;
  const os = $('#openStatus');
  const st = G.drill ? ['FIRE ALARM', 'closed'] : G.outage ? ['CANDLELIT', 'warn'] : DN.open ? [DN.hours24 ? 'OPEN 24H' : 'OPEN', 'open'] : ['CLOSED', 'closed'];
  os.textContent = st[0]; os.className = 'status ' + st[1];
  if (now - lastStats > 400) { lastStats = now; updateStats(); }
  if (now - lastInspect > 250) { lastInspect = now; updateInspector(); }
}

const bar = (v, col) => `<span class="bar"><i style="width:${clamp(v, 0, 1) * 100}%;background:${col}"></i></span>`;
const stars = (v) => { const n = Math.round(v); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); };
const STATE = { arriving: 'On the way in', waiting: 'Waiting for a table', seating: 'Being seated', seated: 'Waiting for the server', menus: 'Reading menus', ready: 'Ready to order 🙋', ordered: 'Waiting for food', eating: 'Eating 😋', done: 'Wants the check', paying: 'Paying', atRegister: 'At the register', leaving: 'Leaving', gone: 'Gone', driving: 'Parking the car' };

function updateStats() {
  const el = $('#statBody');
  if (tab === 'manage') { if (!el.dataset.manage) renderManage(el); return; }
  el.dataset.manage = '';
  const T = D.today;
  const live = D.parties.filter((p) => p.state !== 'gone');
  const guestsIn = G.agents.filter((a) => a.kind === 'guest' && a.indoor).length;
  const waiting = live.filter((p) => p.state === 'waiting').reduce((s, p) => s + p.size, 0);
  const tablesUsed = tables.filter((t) => t.party).length;
  if (tab === 'diner') {
    const mx = Math.max(8, ...T.hourly), h = Math.floor(G.minute / 60);
    const rating = T.moodN ? T.moodSum / T.moodN / 20 : 0;
    const profit = T.revenue * 0.68 - (T.labor || 0);
    el.innerHTML = `
      <div class="kpis"><div><b>${guestsIn}</b><small>guests inside</small></div><div><b>${tablesUsed}/${tables.length}</b><small>tables in use</small></div><div><b>${D.tickets.filter((t) => t.state !== 'ready').length}</b><small>tickets on the rail</small></div></div>
      <div class="rows">
        <div><span>Sales today</span><b>${money(T.revenue)}</b></div>
        <div><span>Tips</span><b>${money(T.tips)}</b></div>
        <div><span>Wages · est. profit</span><b>${money(T.labor || 0)} · <span style="color:${profit >= 0 ? '#2e9e5b' : '#d64545'}">${money(profit)}</span></b></div>
        <div><span>Guests served</span><b>${T.guests}</b></div>
        <div><span>Rating</span><b title="${rating.toFixed(2)}">${T.moodN ? stars(rating) : '—'}</b></div>
        <div><span>Avg wait for a table</span><b>${T.waitN ? (T.waitSum / T.waitN).toFixed(1) + ' min' : '—'}</b></div>
        <div><span>Avg ticket time</span><b>${T.tkN ? (T.tkSum / T.tkN).toFixed(1) + ' min' : '—'}</b></div>
        <div><span>Waiting at the door</span><b>${waiting}</b></div>
        <div><span>Walk-outs</span><b>${T.walkouts}</b></div>
        <div><span>Coffee refills</span><b>☕ ${T.refills}</b></div>
        <div><span>Pie slices sold · left</span><b>🥧 ${T.pies} · ${D.pies}</b></div>
        <div><span>Dirty dishes waiting</span><b>${Math.ceil(D.dishes)}</b></div>
        ${DN.song ? `<div><span>Jukebox</span><b>🎵 ${esc(DN.song)}</b></div>` : ''}
        ${D.yesterday?.parties ? `<div class="muted"><span>Yesterday</span><b>${D.yesterday.guests} guests · ${money(D.yesterday.revenue)}</b></div>` : ''}
      </div>
      <h4>Guests by hour</h4>
      <div class="chart">${T.hourly.map((v, i) => `<i class="${i === h ? 'now' : ''}" style="height:${(v / mx) * 100}%" title="${i}:00 — ${v} guests"></i>`).join('')}</div>
      <div class="axis"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>`;
  } else if (tab === 'tables') {
    el.innerHTML = `<div class="roster">${tables.map((t) => {
      const p = t.party;
      const ag = p?.leader;
      return `<div class="${p ? 'on' : ''}" ${ag && !ag.dead ? `data-id="${ag.id}"` : ''}><span>${t.kind === 'booth' ? '🛋️' : t.kind === 'counter' ? '🪑' : '🍽️'}</span><b>${esc(t.name)}</b><small>${t.cap} seats${p ? ` · ${esc(p.label)} of ${p.size}` : ''}</small><em>${p ? esc(STATE[p.state] || p.state) : t.dirty ? 'Needs bussing' : 'Open'}</em></div>`;
    }).join('')}</div>`;
  } else if (tab === 'kitchen') {
    const tk = D.tickets.slice().sort((a, b) => a.t0 - b.t0);
    el.innerHTML = `<h4>Ticket rail</h4>${tk.length ? `<div class="cal">${tk.map((t) => `<div class="${t.state === 'cooking' ? 'now' : ''}"><time>${Math.round(G.t - t.t0)} min</time><span>${t.items.map((i) => i[4]).join(' ')} ${esc(t.party.table?.name || '')}<small>${t.state === 'queued' ? 'Waiting for a cook' : t.state === 'cooking' ? `On the ${t.items[0][3]} — ${esc(t.cook?.name.split(' ')[0] || '')}` : 'Up on the pass 🔔'}${t.dessert ? ' · dessert' : ''}</small></span></div>`).join('')}</div>` : '<p class="note">The rail is empty. The cooks are prepping and scraping down the flat-top.</p>'}
      <h4>Menu</h4><ul class="list">${MENU.map((m) => `<li><span>${m[4]}</span>${esc(m[0])}${m[0] === D.special ? ' ⭐' : ''}<em>${money(m[1] * D.priceMult)}</em></li>`).join('')}</ul>`;
  } else if (tab === 'staff') {
    el.innerHTML = `<div class="roster">${D.roster.map((r) => { const a = r.agent; const on = a && !a.dead && a.started; return `<div class="${on ? 'on' : ''}" ${a && !a.dead ? `data-id="${a.id}"` : ''}><span>${r.icon}</span><b>${esc(r.name)}</b><small>${esc(r.title)} · ${clock(r.start)}–${clock(r.end)}</small><em>${a && !a.dead ? esc(a.status || '') + (a.tips ? ` · ${money(a.tips)} tips` : '') : 'off duty'}</em></div>`; }).join('')}</div>`;
  } else if (tab === 'log') renderLog(el);
}
function renderLog(target) {
  const el = target || (tab === 'log' ? $('#statBody') : null);
  $('#ticker').innerHTML = G.log.slice(0, 3).map((e) => `<div><time>${clock(e.t)}</time> ${esc(e.msg)}</div>`).join('');
  if (el) el.innerHTML = `<div class="log">${G.log.map((e) => `<div><time>${clock(e.t)}</time><span>${esc(e.msg)}</span></div>`).join('')}</div>`;
}

const portrait = document.createElement('canvas');
let portraitFor = null, portraitURL = '';
function drawPortrait(a) {
  const c = portrait; c.width = 120; c.height = 120;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(60, 60, 10, 60, 60, 70);
  grd.addColorStop(0, '#fff3e0'); grd.addColorStop(1, '#ffcdd2');
  g.fillStyle = grd; g.beginPath(); g.arc(60, 60, 58, 0, 7); g.fill();
  const s = 2.0 / (a.look.scale || 1);
  g.setTransform(s, 0, 0, s, 60, 112);
  drawPerson(g, { ...a, x: 0, y: 0, fx: 0.7, fy: 0.7, moving: false, anim: null, carry: null, chair: false, umbrella: null });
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
    if (a.kind === 'guest') {
      const p = a.party;
      html += head(a.name, `${p.regular ? '⭐ Regular · ' : ''}${esc(p.label)}${p.size > 1 ? ` of ${p.size}` : ''} · ${a.age}`, portraitURL);
      html += `<div class="istatus">${p.mood > 75 ? '😄' : p.mood > 55 ? '🙂' : p.mood > 35 ? '😐' : '😠'} <span>${esc(a.status || STATE[p.state])}</span></div>`;
      html += `<div class="igrid">
        <div><small>Party mood</small>${bar(p.mood / 100, p.mood > 60 ? '#2ecc71' : p.mood > 35 ? '#f39c12' : '#e74c3c')}</div>
        <div><small>Table</small><b>${esc(p.table?.name || '—')}</b></div>
        <div><small>Arrived</small><b>${Math.round(G.t - p.t0)} min ago</b></div>
        <div><small>Server</small><b>${esc(p.server?.name.split(' ')[0] || '—')}</b></div>
        <div><small>Their order</small><b>${a.order ? `${a.order[4]} ${esc(a.order[0])}` : '—'}</b></div>
        <div><small>Check so far</small><b>${p.bill ? money(p.bill) : '—'}</b></div>
        <div><small>Coffee</small><b>${p.coffee ? '☕ Yes, keep it coming' : 'No thanks'}</b></div>
        <div><small>Paying</small><b>${p.payBy === 'card' ? '💳 Card' : '💵 Cash at the register'}</b></div>
      </div>`;
      if (p.regular) html += `<p class="note">⭐ ${esc(p.regular.note)} Usual: ${esc(p.regular.order)}.</p>`;
      if (p.members.length > 1) html += `<h4>With</h4><div class="companions">${p.members.filter((m) => m !== a && !m.dead).map((m) => `<button data-act="sel" data-id="${m.id}">${esc(m.name.split(' ')[0])}${m.order ? ' ' + m.order[4] : ''}</button>`).join('')}</div>`;
    } else if (a.kind === 'staff') {
      html += head(a.name, esc(a.title || ''), portraitURL);
      html += `<div class="istatus">${a.r?.icon || '🧑'} <span>${esc(a.status || '')}</span></div>`;
      if (a.r) html += `<div class="igrid"><div><small>Shift</small><b>${clock(a.r.start)} – ${clock(a.r.end)}</b></div>${a.role === 'server' ? `<div><small>Tips tonight</small><b>${money(a.tips || 0)}</b></div><div><small>Guests served</small><b>${a.served || 0}</b></div>` : ''}</div>`;
    } else {
      html += head(a.name, esc(a.occupation || a.title || 'Passer-by'), portraitURL);
      html += `<div class="istatus">🚶 <span>${esc(a.status || '')}</span></div>`;
    }
    if (a.thoughts?.length) html += `<h4>Thoughts & activity</h4><ul class="thoughts">${a.thoughts.slice(0, 10).map((t) => `<li><time>${clock(t.t)}</time>${esc(t.msg)}</li>`).join('')}</ul>`;
    html += `<div class="iact"><button data-act="follow" class="${G.follow ? 'on' : ''}">${G.follow ? '📍 Following' : '📍 Follow'}</button></div>`;
  } else if (a.kind === 'fixture') {
    const f = a.f;
    const t = tables.find((q) => q.fix === f);
    if (t || f.type === 'counter') {
      const list = t ? [t] : tables.filter((q) => q.kind === 'counter');
      html += head(t ? t.name : 'The counter', t ? `${t.cap} seats` : '12 stools', null);
      html += `<div class="roster">${list.map((q) => { const p = q.party; return `<div class="${p ? 'on' : ''}" ${p?.leader ? `data-id="${p.leader.id}"` : ''}><span>${p ? '🍽️' : q.dirty ? '🧽' : '✨'}</span><b>${esc(q.name)}</b><small>${p ? `${esc(p.label)} of ${p.size}` : q.dirty ? 'Dirty dishes' : 'Open'}</small><em>${p ? esc(STATE[p.state]) : ''}</em></div>`; }).join('')}</div>`;
    } else {
      const info = {
        grill: ['Flat-top grill', `Pancakes, eggs and burgers. ${DN.cooking.grill ? 'Sizzling right now.' : 'Waiting for the next ticket.'}`],
        fryer: ['Deep fryers', 'Fries, rings and tenders. The oil gets changed every night.'], range: ['Six-burner range', 'Soups, chili and the grilled cheese.'],
        oven: ['Oven', `Meatloaf and pie warming. Today's special: ${D.special}.`], pass: ['The pass', `${D.pass.length} plate${D.pass.length === 1 ? '' : 's'} up under the heat lamps, ${D.tickets.filter((x) => x.state !== 'ready').length} ticket(s) on the rail.`],
        piecase: ['Pie case', `${D.pies} slices of apple pie left. A fresh pie arrives each morning.`], coffeebar: ['Coffee station', `Bottomless coffee. ${D.today.refills} refills poured today.`],
        jukebox: ['Jukebox', DN.song ? `Now playing ${DN.song}.` : 'Quiet for now. 25¢ a song.'], register: ['Cash register', `${money(D.today.revenue)} rung up today.`],
        dishsink: ['Dish pit', `${Math.ceil(D.dishes)} dirty dishes waiting, ${D.today.dishes} washed today.`], walkin: ['Walk-in cooler', 'Eggs, dairy, burgers and tomorrow\'s prep.'],
        hoststand: ['Host stand', DN.hostOn ? 'The host seats arriving parties.' : 'No host right now — guests seat themselves.'], restrooms: ['Restrooms', 'Spotless, according to the sign.'],
        soda: ['Soda fountain', 'Cola, root beer and milkshakes.'], gumball: ['Gumball machine', '25¢. Popular with kids.'],
      }[f.type] || [f.type, ''];
      html += head(info[0], 'Lucky Star Diner', null) + `<p class="note">${esc(info[1])}</p>`;
    }
  } else if (a.cls === 'vehicle') {
    html += head(a.kind === 'bus' ? `Metro bus · Route ${a.route}` : a.kind[0].toUpperCase() + a.kind.slice(1), a.state === 'parked' ? 'Parked' : 'On the street', null);
    html += `<div class="igrid"><div><small>Driver</small><b>${esc(a.driver)}</b></div><div><small>Plate</small><b>${a.plate}</b></div>${a.owner ? `<div><small>Owner</small><b>${esc(a.owner)}</b></div>` : ''}</div>`;
  } else if (a.kind === 'info') html += head(a.title, '', null) + `<p class="note">${esc(a.text)}</p>`;
  else if (a.kind === 'building' || a.kind === 'prop') html += head(a.b?.name || a.p?.type || 'Street', '', null);
  else html += head('Lucky Star Diner', '', null);
  el.innerHTML = html;
}
