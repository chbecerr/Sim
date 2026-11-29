// DOM HUD: top bar, stats, inspector, event log.
import { G, HOURS } from './config.js';
import { CATS } from './data.js';
import { money, clock12, clock, clamp, vrand } from './util.js';
import { W, weatherIcon, weatherLabel, DOW, MONTH, sunTimes } from './clock.js';
import { inv, ratio, lanes, kiosks, selfQ, stats, ROSTER, ROLE_INFO, isOpen } from './store.js';
import { drawPerson, drawDog } from './draw.js';
import { insideCount } from './sim.js';
import { renderManage } from './features.js';
import { CAT_KEYS } from './data.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let tab = 'store';
let lastInspect = 0, lastStats = 0;

export function initUI(handlers) {
  $('#speed').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    handlers.speed(b.dataset.s);
  });
  $('#jump').addEventListener('change', (e) => { if (e.target.value) { handlers.jump(+e.target.value); e.target.value = ''; } });
  $('#wx').addEventListener('change', (e) => handlers.weather(e.target.value));
  $('#tgLabels').addEventListener('click', () => { G.showLabels = !G.showLabels; syncToggles(); });
  $('#tgWalls').addEventListener('click', () => { G.cutaway = !G.cutaway; syncToggles(); });
  $('#tgFollow').addEventListener('click', () => { G.follow = !G.follow && !!G.selected; syncToggles(); });
  $('#tgRandom').addEventListener('click', () => pickRandom());
  $('#tgPanel').addEventListener('click', () => { document.body.classList.toggle('nostats'); });
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; for (const x of document.querySelectorAll('#tabs button')) x.classList.toggle('on', x === b); lastStats = 0; updateStats(true); });
  $('#inspector').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'close') { G.selected = null; G.follow = false; }
    if (b.dataset.act === 'follow') { G.follow = !G.follow; }
    if (b.dataset.act === 'sel') { const a = G.agents.find((x) => x.id === +b.dataset.id); if (a) { G.selected = a; G.follow = true; } }
    syncToggles(); lastInspect = 0;
  });
  $('#stats').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const a = G.agents.find((x) => x.id === +b.dataset.id);
    if (a) { G.selected = a; G.follow = true; syncToggles(); lastInspect = 0; }
  });
  G.hooks.onLog = () => renderLog();
  syncToggles();
}

export function pickRandom() {
  let pool = G.agents.filter((a) => a.kind === 'customer' && a.indoor && !a.dead);
  if (!pool.length) pool = G.agents.filter((a) => (a.kind === 'customer' || a.kind === 'ped' || a.kind === 'staff') && !a.dead);
  if (!pool.length) return;
  G.selected = pool[Math.floor(vrand() * pool.length)];
  G.follow = true; lastInspect = 0;
  syncToggles();
}

export function syncToggles() {
  $('#tgLabels').classList.toggle('on', G.showLabels);
  $('#tgWalls').classList.toggle('on', G.cutaway);
  $('#tgFollow').classList.toggle('on', G.follow);
  for (const b of document.querySelectorAll('#speed button')) b.classList.toggle('on', (b.dataset.s === 'pause' && G.paused) || (!G.paused && +b.dataset.s === G.speed));
}

export function updateHUD(now) {
  const m = G.minute;
  $('#time').textContent = clock12(m);
  const d = G.date;
  $('#date').textContent = `${DOW[d.getDay()]}, ${MONTH[d.getMonth()]} ${d.getDate()} · Day ${G.day + 1}`;
  $('#weather').innerHTML = `<span class="big">${weatherIcon()}</span><span><b>${Math.round(W.temp)}°C</b><small>${weatherLabel()}</small></span>`;
  const open = isOpen();
  const os = $('#openStatus');
  const soon = HOURS.close < 1440 && m > HOURS.close - 30;
  os.textContent = G.outage ? 'POWER OUT' : open ? (soon ? 'CLOSING SOON' : HOURS.close >= 1440 && HOURS.open <= 0 ? 'OPEN 24H' : 'OPEN') : 'CLOSED';
  os.className = 'status ' + (G.outage ? 'closed' : open ? (soon ? 'warn' : 'open') : 'closed');
  if (now - lastStats > 400) { lastStats = now; updateStats(); }
  if (now - lastInspect > 250) { lastInspect = now; updateInspector(); }
}

function bar(v, col) {
  return `<span class="bar"><i style="width:${clamp(v, 0, 1) * 100}%;background:${col}"></i></span>`;
}
function stars(v) { const n = Math.round(v / 20); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }

function updateStats(force) {
  const s = stats.today;
  const inside = insideCount();
  const inLine = lanes.reduce((n, l) => n + l.queue.length, 0) + selfQ.queue.length;
  const staffOn = G.agents.filter((a) => a.staff && a.uniform && a.role !== 'driver').length;
  const el = $('#statBody');
  if (tab === 'manage') { if (!el.dataset.manage) renderManage(el); return; }
  el.dataset.manage = '';
  if (tab === 'store') {
    const sat = s.moodN ? s.mood / s.moodN : 0;
    const hourly = s.hourly; const mx = Math.max(6, ...hourly);
    const h = Math.floor(G.minute / 60);
    const y = stats.yesterday;
    el.innerHTML = `
      <div class="kpis">
        <div><b>${inside}</b><small>shoppers inside</small></div>
        <div><b>${inLine}</b><small>in checkout lines</small></div>
        <div><b>${staffOn}</b><small>staff on duty</small></div>
      </div>
      <div class="rows">
        <div><span>Revenue today</span><b>${money(s.revenue)}</b></div>
        <div><span>Staff wages · est. profit</span><b>${money(s.labor)} · <span style="color:${s.revenue * 0.32 - s.labor >= 0 ? '#2e9e5b' : '#d64545'}">${money(s.revenue * 0.32 - s.labor)}</span></b></div>
        <div><span>Transactions</span><b>${s.tx}</b></div>
        <div><span>Average basket</span><b>${money(s.tx ? s.revenue / s.tx : 0)}</b></div>
        <div><span>Items sold</span><b>${s.items}</b></div>
        <div><span>Shopper satisfaction</span><b title="${sat.toFixed(0)}%">${s.moodN ? stars(sat) : '—'}</b></div>
        <div><span>Out-of-stock moments</span><b>${s.oos}</b></div>
        <div><span>Turned away (closed)</span><b>${s.turnedAway}</b></div>
        <div><span>Deliveries received</span><b>${s.deliveries}</b></div>
        <div><span>Peak crowd</span><b>${s.peakInside}</b></div>
        ${y ? `<div class="muted"><span>Yesterday</span><b>${money(y.revenue)} · ${y.customers} shoppers</b></div>` : ''}
      </div>
      <h4>Shoppers by hour</h4>
      <div class="chart">${hourly.map((v, i) => `<i class="${i === h ? 'now' : ''} ${i < 7 || i >= 23 ? 'closed' : ''}" style="height:${(v / mx) * 100}%" title="${i}:00 — ${v} shoppers"></i>`).join('')}</div>
      <div class="axis"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></div>
      <h4>Checkouts</h4>
      <div class="lanes">${lanes.map((l) => `<div class="${l.cashier && l.cashier.atStation && !l.closing ? 'on' : ''}"><b>${l.id + 1}</b><small>${l.cashier ? esc(l.cashier.name.split(' ')[0]) : 'closed'}</small><span>${'👤'.repeat(Math.min(6, l.queue.length))}</span></div>`).join('')}
        <div class="on"><b>SC</b><small>self ×3</small><span>${'👤'.repeat(Math.min(6, selfQ.queue.length + kiosks.filter((k) => k.current).length))}</span></div></div>`;
  } else if (tab === 'inv') {
    el.innerHTML = `<div class="inv">${CAT_KEYS.map((k) => {
      const it = inv[k]; const r = ratio(k);
      return `<div><span>${CATS[k].emoji} ${CATS[k].name}</span>${bar(r, r < 0.25 ? '#e74c3c' : r < 0.5 ? '#f39c12' : '#2ecc71')}<small>${Math.round(it.shelf)}/${it.cap} · back ${Math.round(it.back)}</small></div>`;
    }).join('')}</div><p class="note">Shelves drain as shoppers buy. Stock clerks restock from the back room; supplier trucks refill the back room through the alley.</p>`;
  } else if (tab === 'staff') {
    el.innerHTML = `<div class="roster">${ROSTER.map((r) => {
      const a = r.agent;
      const on = a && a.clockedIn && !a.goingHome;
      return `<div class="${on ? 'on' : ''}" ${a ? `data-id="${a.id}"` : ''}><span>${ROLE_INFO[r.role].icon}</span><b>${esc(r.name)}</b><small>${r.title || ROLE_INFO[r.role].title} · ${clock(r.start)}–${clock(r.end)}</small><em>${a ? esc(a.status || '') : 'off duty'}</em></div>`;
    }).join('')}</div>`;
  } else if (tab === 'street') {
    const cars = G.vehicles.filter((v) => v.state !== 'parked').length;
    const parked = G.vehicles.filter((v) => v.state === 'parked').length;
    const peds = G.agents.filter((a) => a.kind === 'ped').length;
    const { rise, set } = sunTimes();
    el.innerHTML = `<div class="rows">
      <div><span>Vehicles moving</span><b>${cars}</b></div>
      <div><span>Parked cars</span><b>${parked}</b></div>
      <div><span>Pedestrians</span><b>${peds}</b></div>
      <div><span>Waiting for bus 12 / 7</span><b>${G.busStops.S.waiting.length} / ${G.busStops.N.waiting.length}</b></div>
      <div><span>Sunrise / sunset</span><b>${clock(rise)} / ${clock(set)}</b></div>
      <div><span>Wind</span><b>${W.wind > 1 ? 'Gusty' : W.wind > 0.6 ? 'Breezy' : 'Calm'}</b></div>
      <div><span>Busker</span><b>${G.buskerOn ? 'Playing 🎸' : '—'}</b></div>
      <div><span>Hot dog cart</span><b>${G.vendorOn ? 'Open 🌭' : 'Closed'}</b></div>
      <div><span>News kiosk</span><b>${G.kioskOpen ? 'Open' : 'Shuttered'}</b></div>
    </div>`;
  } else if (tab === 'log') {
    renderLog(el);
  }
}

function renderLog(target) {
  const el = target || (tab === 'log' ? $('#statBody') : null);
  const tick = $('#ticker');
  const top = G.log.slice(0, 3);
  tick.innerHTML = top.map((e) => `<div class="k-${e.kind}"><time>${clock(e.t)}</time> ${esc(e.msg)}</div>`).join('');
  if (el) el.innerHTML = `<div class="log">${G.log.map((e) => `<div class="k-${e.kind}"><time>${clock(e.t)}</time><span>${esc(e.msg)}</span></div>`).join('')}</div>`;
}

// ---------------------------------------------------------------- inspector
const portrait = document.createElement('canvas');
function drawPortrait(a) {
  const c = portrait; c.width = 120; c.height = 120;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 120, 120);
  const grd = g.createRadialGradient(60, 60, 10, 60, 60, 70);
  grd.addColorStop(0, '#fff8e8'); grd.addColorStop(1, '#ffe2b8');
  g.fillStyle = grd; g.beginPath(); g.arc(60, 60, 58, 0, 7); g.fill();
  g.save();
  const fake = { ...a, x: 0, y: 0, fx: 0.7, fy: 0.7, moving: false, umbrella: null, bubble: null };
  if (a.kind === 'dog') { g.setTransform(3.2, 0, 0, 3.2, 60, 96); drawDog(g, { ...fake, anim: 'sit' }); }
  else { const s = 2.0 / (a.look.scale || 1); g.setTransform(s, 0, 0, s, 60, 112); drawPerson(g, fake); }
  g.restore();
  return c.toDataURL();
}
let portraitFor = null, portraitURL = '';

function moodFace(m) { return m > 78 ? '😄' : m > 60 ? '🙂' : m > 42 ? '😐' : m > 25 ? '😕' : '😠'; }

function updateInspector() {
  const el = $('#inspector');
  const a = G.selected;
  if (!a) { el.classList.add('hidden'); portraitFor = null; return; }
  el.classList.remove('hidden');
  let html = '';
  const head = (title, sub, img) => `<div class="ihead">${img ? `<img src="${img}" alt="">` : ''}<div><h3>${esc(title)}</h3><p>${sub}</p></div><button data-act="close" title="Close">✕</button></div>`;
  if (a.cls === 'person') {
    if (portraitFor !== a.id || G.rt % 2 < 0.26) { portraitURL = drawPortrait(a); portraitFor = a.id; }
    const follow = `<button data-act="follow" class="${G.follow ? 'on' : ''}">${G.follow ? '📍 Following' : '📍 Follow'}</button>`;
    if (a.kind === 'customer') {
      const mins = a.enteredAt !== undefined ? Math.round(G.t - a.enteredAt) : 0;
      const origin = { walkN: 'Walked in', walkS: 'Walked over (crossed the street)', car: 'Drove (parked on the street)', taxi: 'Arrived by taxi', bus: 'Arrived by bus', apt: 'Lives upstairs, next door' }[a.origin] || a.origin;
      html += head(a.name, `${a.age} · ${esc(a.occupation)}`, portraitURL);
      html += `<div class="istatus">${moodFace(a.mood)} <span>${esc(a.status || '')}</span></div>`;
      html += `<div class="igrid">
        <div><small>Mood</small>${bar(a.mood / 100, a.mood > 60 ? '#2ecc71' : a.mood > 35 ? '#f39c12' : '#e74c3c')}</div>
        <div><small>Budget</small><b>${money(a.budget)}</b></div>
        <div><small>Cart total</small><b>${money(a.total)}</b></div>
        <div><small>Paying by</small><b>${{ card: '💳 Card', phone: '📱 Phone', cash: '💵 Cash' }[a.pay]}</b></div>
        <div><small>Arrival</small><b>${origin}</b></div>
        <div><small>In store</small><b>${a.enteredAt !== undefined ? mins + ' min' : '—'}</b></div>
      </div>`;
      html += `<h4>Shopping list · ${a.useCart ? '🛒 cart' : '🧺 basket'}</h4><ul class="list">${a.list.map((it) => `<li class="${it.got ? 'got' : it.oos ? 'oos' : it.skip ? 'skip' : ''}"><span>${it.item[2]}</span>${esc(it.item[0])}${it.qty > 1 ? ` ×${it.qty}` : ''}<em>${it.got ? '✔' : it.oos ? 'out of stock' : it.skip ? 'skipped' : ''}</em></li>`).join('')}</ul>`;
      const extras = a.cart.filter((c) => !a.list.some((i) => i.item[0] === c.name));
      if (extras.length) html += `<h4>Extras</h4><ul class="list">${extras.map((c) => `<li class="got"><span>${c.emoji}</span>${esc(c.name)} ×${c.qty}<em>${money(c.price * c.qty)}</em></li>`).join('')}</ul>`;
      if (a.paidDone && a.spent) html += `<div class="receipt">🧾 Paid <b>${money(a.spent)}</b> incl. tax for ${a.items} items</div>`;
      if (a.kid || a.dog) html += `<div class="companions">${a.kid ? `<button data-act="sel" data-id="${a.kid.id}">🧒 ${esc(a.kid.name.split(' ')[0])}</button>` : ''}${a.dog ? `<button data-act="sel" data-id="${a.dog.id}">🐕 ${esc(a.dog.name)}</button>` : ''}</div>`;
    } else if (a.kind === 'staff') {
      const r = a.r;
      html += head(a.name, `${ROLE_INFO[a.role]?.icon || ''} ${esc(a.title)}`, portraitURL);
      html += `<div class="istatus">${moodFace(a.mood)} <span>${esc(a.status || '')}</span></div>`;
      html += `<div class="igrid">
        ${r ? `<div><small>Shift</small><b>${clock(r.start)} – ${clock(r.end)}</b></div><div><small>Time left</small><b>${Math.floor(a.shiftLeft() / 60)}h ${Math.round(a.shiftLeft() % 60)}m</b></div>` : ''}
        <div><small>Clocked in</small><b>${a.clockedIn ? 'Yes' : 'Not yet'}</b></div>
        <div><small>Tasks done</small><b>${a.tasksDone || 0}</b></div>
        ${a.lane ? `<div><small>Station</small><b>${a.lane.name}</b></div><div><small>Line</small><b>${a.lane.queue.length} waiting</b></div>` : ''}
        ${a.carry?.cat ? `<div><small>Carrying</small><b>${CATS[a.carry.cat].emoji} ${CATS[a.carry.cat].name}</b></div>` : ''}
        ${r?.night ? '<div><small>Crew</small><b>🌙 Night shift</b></div>' : ''}
      </div>`;
    } else if (a.kind === 'kid' || a.kind === 'dog') {
      html += head(a.name, a.kind === 'dog' ? `🐕 Good ${a.look.breed === 'big' ? 'big' : a.look.breed === 'small' ? 'little' : ''} dog · ${a.age} yrs` : `🧒 Kid · age ${a.age}`, portraitURL);
      html += `<div class="istatus">${a.kind === 'dog' ? '🐾' : '🎈'} <span>${esc(a.status || '')}</span></div>`;
      html += `<div class="companions"><button data-act="sel" data-id="${a.leader.id}">👤 ${esc(a.leader.name)}</button></div>`;
    } else {
      html += head(a.name, `${a.age} · ${esc(a.occupation || 'Passer-by')}`, portraitURL);
      html += `<div class="istatus">${moodFace(a.mood)} <span>${esc(a.status || '')}</span></div>`;
      if (a.dog) html += `<div class="companions"><button data-act="sel" data-id="${a.dog.id}">🐕 ${esc(a.dog.name)}</button></div>`;
      if (a.partner && !a.partner.dead) html += `<div class="companions"><button data-act="sel" data-id="${a.partner.id}">💑 ${esc(a.partner.name.split(' ')[0])}</button></div>`;
    }
    if (a.thoughts.length) html += `<h4>Thoughts & activity</h4><ul class="thoughts">${a.thoughts.slice(0, 12).map((t) => `<li><time>${clock(t.t)}</time>${esc(t.msg)}</li>`).join('')}</ul>`;
    html += `<div class="iact">${follow}</div>`;
  } else if (a.cls === 'vehicle') {
    const names = { car: 'Sedan', hatch: 'Hatchback', suv: 'SUV', taxi: 'City Taxi', van: 'Delivery van', police: 'Police cruiser', bus: `Metro bus · Route ${a.route}`, bike: 'Bicycle', scooter: 'Food-delivery scooter', truck: `Delivery truck`, garbage: 'Garbage truck', icecream: 'Ice-cream truck', plow: 'Snowplow' };
    const icons = { car: '🚗', hatch: '🚗', suv: '🚙', taxi: '🚕', van: '🚐', police: '🚓', bus: '🚌', bike: '🚲', scooter: '🛵', truck: '🚚', garbage: '🚛', icecream: '🍦', plow: '🚜' };
    const st = a.state === 'parked' ? 'Parked' : a.state === 'dwell' ? (a.kind === 'bus' ? 'Loading passengers' : a.kind === 'truck' ? 'Unloading at the dock' : 'Stopped') : a.state === 'parking' ? 'Parking' : a.state === 'leaving' ? 'Pulling out' : a.speed < 0.3 ? 'Waiting' : `Driving ${a.dir > 0 ? 'east' : 'west'}`;
    html += head(names[a.kind] || a.kind, `${icons[a.kind] || ''} ${st}`, null);
    html += `<div class="igrid">
      <div><small>${a.kind === 'bus' ? 'Driver' : a.kind === 'bike' ? 'Rider' : 'Driver'}</small><b>${esc(a.driver)}</b></div>
      <div><small>Plate</small><b>${a.plate}</b></div>
      <div><small>Speed</small><b>${Math.round(a.speed * 4.2)} km/h</b></div>
      ${a.kind === 'bus' ? `<div><small>Passengers</small><b>${a.passengers}</b></div>` : ''}
      ${a.del ? `<div><small>Supplier</small><b>${esc(a.del.name)}</b></div><div><small>Cargo</small><b>${Object.keys(a.del.cats).map((k) => CATS[k].emoji).join(' ')}</b></div>` : ''}
      ${a.owner ? `<div><small>Owner</small><b>${esc(a.owner)}</b></div>` : ''}
      ${a.passenger ? `<div><small>Passenger</small><b>${esc(a.passenger)}</b></div>` : ''}
      ${a.siren ? '<div><small>Status</small><b>🚨 Responding to a call</b></div>' : ''}
    </div>`;
    html += `<div class="iact"><button data-act="follow" class="${G.follow ? 'on' : ''}">${G.follow ? '📍 Following' : '📍 Follow'}</button></div>`;
  } else if (a.cls === 'critter') {
    html += head(a.name, a.kind === 'cat' ? '🐈 Resident of the alley' : '🐦 Rock dove (Columba livia)', null);
    html += `<div class="istatus">${a.kind === 'cat' ? '🐾' : '🐦'} <span>${esc(a.kind === 'cat' ? a.status || 'Watching you' : { peck: 'Pecking at crumbs', hop: 'Hopping around', fly: 'Flapping away!', land: 'Coming in to land' }[a.state])}</span></div>`;
  } else if (a.kind === 'fixture') {
    const f = a.f;
    const nm = { shelf: `Aisle ${f.aisle}`, endcap: 'Promo endcap', cooler: `${f.label} cooler`, deli: 'Deli counter', bakery: 'Bakery counter', producewall: 'Produce wall (misted)', island: 'Produce display', seasonal: 'Seasonal display', flowers: 'Flower stand', checkout: `Checkout lane ${f.lane + 1}`, kiosk: 'Self-checkout kiosk', baskets: 'Basket stand', carts: 'Cart corral', desk: 'Manager\'s desk', lockers: 'Staff lockers', coffee: 'Break-room coffee machine', breaktable: 'Break table', rack: 'Back-room pallet racks', walkin: 'Walk-in cooler', baler: 'Cardboard baler', oven: 'Bread oven', atm: 'ATM' }[f.type] || f.type;
    html += head(nm, 'Store fixture', null);
    const cats = f.type === 'shelf' ? [f.catW, f.catE] : f.cat ? [f.cat] : [];
    if (cats.length) html += `<div class="inv">${cats.map((k) => { const it = inv[k]; const r = ratio(k); return `<div><span>${CATS[k].emoji} ${CATS[k].name}</span>${bar(r, r < 0.25 ? '#e74c3c' : r < 0.5 ? '#f39c12' : '#2ecc71')}<small>${Math.round(it.shelf)}/${it.cap} on shelf · ${Math.round(it.back)} in back · ${it.sold} sold · ${it.oos} stock-outs</small></div>`; }).join('')}</div>`;
    if (cats.length) html += `<h4>Products</h4><ul class="list">${cats.flatMap((k) => CATS[k].items.map((i) => `<li><span>${i[2]}</span>${esc(i[0])}<em>${money(i[1])}</em></li>`)).join('')}</ul>`;
    if (f.type === 'checkout') { const l = lanes[f.lane]; html += `<div class="igrid"><div><small>Cashier</small><b>${l.cashier ? esc(l.cashier.name) : 'Closed'}</b></div><div><small>In line</small><b>${l.queue.length}</b></div>${l.express ? '<div><small>Type</small><b>Express ≤10 items</b></div>' : ''}</div>`; }
    if (f.type === 'rack') html += `<p class="note">Back-room stock across all categories. Night crew uses this to refill shelves before opening.</p>`;
  } else if (a.kind === 'building') {
    const b = a.b;
    html += head(b.name, `${b.floors} storeys`, null);
    html += `<p class="note">${{ cafe: 'Ground-floor café with outdoor tables; three floors of apartments above. Residents pop down to FreshMart all day.', pharmacy: 'Corner pharmacy open 24 hours, offices above.', laundry: 'Coin laundromat with lofts upstairs. The dryers hum until midnight.' }[b.shop]}</p>`;
  } else if (a.kind === 'prop') {
    const p = a.p;
    const info = {
      shelter: ['Bus shelter · Route 12', `${G.busStops.S.waiting.length} waiting. Eastbound buses every ~12 min (every ~30 min overnight).`],
      busstopN: ['Bus stop · Route 7', `${G.busStops.N.waiting.length} waiting. Westbound buses every ~12 min.`],
      kiosk: ['Newsstand', G.kioskOpen ? 'Open — newspapers, gum, lottery tickets.' : 'Shuttered for the day (opens 6 AM).'],
      fountain: ['Linden Square fountain', 'Coins tossed in go to the park conservancy.'],
      playground: ['Playground', 'Swings, a slide and a sandbox.'],
      tlight: ['Traffic signal', 'Cars and the crosswalk take turns. Pedestrians wait for the walk signal.'],
      dogpost: ['Dog parking post', 'Shoppers tie up their dogs here. Fresh water bowl provided.'],
      aframe: ['Sidewalk A-frame sign', 'Today\'s special, chalked by the manager each morning.'],
      dumpster: ['Dumpster', 'Emptied by the city garbage truck around 5 AM.'],
    }[p.type] || [p.type, ''];
    html += head(info[0], 'Street furniture', null);
    html += `<p class="note">${info[1]}</p>`;
  } else if (a.kind === 'info') {
    html += head(a.title, '', null);
    html += `<p class="note">${esc(a.text)}</p>`;
  }
  el.innerHTML = html;
}
