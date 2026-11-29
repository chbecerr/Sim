// Cross-scene features: settings & recorded actions (for share links), director camera,
// daily recap, heatmap and the Manage tab.
import { G, MAP_W, MAP_H } from './config.js';
import { vrand, clock } from './util.js';

export const F = { S: null, scene: '', actions: [], replaying: false, origin: null };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
G.stepN = 0;

// ---------------------------------------------------------------- settings
const storeKey = (scene) => `citysim:settings:${scene}`;
export function loadSettings(S, scene, fromUrl) {
  const s = {};
  for (const d of S.SETTINGS || []) s[d.key] = d.def;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(storeKey(scene)) || 'null'); } catch (e) { /* storage blocked */ }
  Object.assign(s, saved || {}, fromUrl || {});
  if (s.recap === undefined) s.recap = true;
  G.settings = s;
  for (const d of S.SETTINGS || []) S.applySetting?.(d.key, s[d.key], true);
  return s;
}
function saveSettings() { try { localStorage.setItem(storeKey(F.scene), JSON.stringify(G.settings)); } catch (e) { /* ignore */ } }

// ---------------------------------------------------------------- actions (recorded for replay)
export function act(a, v) {
  if (F.replaying) return;
  F.actions.push({ n: G.stepN, a, v });
  applyAction(a, v);
}
function applyAction(a, v) {
  const S = F.S;
  if (a === 'jump') S.jumpTo(v);
  else if (a === 'wx') S.setWeather(v);
  else if (a === 'ev') S.triggerEvent?.(v);
  else if (a === 'set') { G.settings[v[0]] = v[1]; S.applySetting?.(v[0], v[1], false); if (!F.replaying) saveSettings(); }
}
export function stepOnce(STEP) {
  if (F.pending) while (F.pending.length && F.pending[0].n <= G.stepN) { const x = F.pending.shift(); applyAction(x.a, x.v); }
  F.S.step(STEP);
  G.stepN++;
  if (G.stepN % 20 === 0) sampleHeat();
}

// ---------------------------------------------------------------- share links
const b64 = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
export function shareURL() {
  const o = F.origin;
  const q = new URLSearchParams();
  if (F.scene !== 'grocery') q.set('scene', F.scene);
  q.set('seed', o.seed); q.set('d', o.date); q.set('t', clock(o.t));
  q.set('set', b64(o.settings));
  if (F.actions.length) q.set('act', b64(F.actions.map((x) => [x.n, x.a, x.v])));
  q.set('at', G.stepN);
  return `${location.origin}${location.pathname}?${q}`;
}
export async function share() {
  const url = shareURL();
  try { await navigator.clipboard.writeText(url); toast('🔗 Link copied — it rebuilds this exact day, up to this moment.'); }
  catch (e) { window.prompt('Copy this link to share this exact day:', url); }
}
export function replayTo(target, STEP, done) {
  F.replaying = true;
  const ov = document.createElement('div');
  ov.id = 'replay';
  ov.innerHTML = '<div><b>Rebuilding the shared day…</b><span class="bar"><i></i></span></div>';
  document.body.appendChild(ov);
  const total = target;
  const chunk = () => {
    const end = Math.min(target, G.stepN + 900);
    while (G.stepN < end) stepOnce(STEP);
    ov.querySelector('i').style.width = `${(G.stepN / Math.max(1, total)) * 100}%`;
    if (G.stepN < target) requestAnimationFrame(chunk);
    else { ov.remove(); F.replaying = false; done?.(); }
  };
  requestAnimationFrame(chunk);
}

export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3500);
}

// ---------------------------------------------------------------- director camera
const D = { on: false, target: null, until: 0, quiet: 0 };
G.moments = [];
G.hooks.moment = (m) => {
  m.at = G.rt; m.weight = m.weight ?? 1;
  G.moments.push(m);
  if (G.moments.length > 40) G.moments.shift();
};
export function setDirector(on) {
  D.on = on; D.target = null; D.until = 0;
  $('#tgDirector')?.classList.toggle('on', on);
  if (!on) { hideCaption(); G.follow = false; }
  else toast('🎬 Director mode: the camera follows the most interesting moments.');
}
export const directorOn = () => D.on;
export function userInteracted() { if (D.on) { D.quiet = G.rt + 20; D.until = 0; hideCaption(); } }
export function updateDirector() {
  if (!D.on || F.replaying || G.rt < D.quiet) return;
  const alive = (a) => a && !a.dead && !a.hidden;
  if (G.rt < D.until && (!D.target?.agent || alive(D.target.agent))) return;
  // freshest, weightiest moment not yet shown
  let best = null, bs = -1;
  for (const m of G.moments) {
    if (m.shown || G.rt - m.at > 45 || (m.agent && !alive(m.agent))) continue;
    const s = m.weight * 10 - (G.rt - m.at) * 0.1;
    if (s > bs) { bs = s; best = m; }
  }
  if (!best) {
    // nothing notable: drop in on someone with something on their mind
    const pool = G.agents.filter((a) => alive(a) && a.bubble && a.cls === 'person' && a.kind !== 'dog');
    const all = pool.length ? pool : G.agents.filter(alive);
    const a = all[Math.floor(vrand() * all.length)];
    if (!a) return;
    best = { agent: a, title: `${a.name.split(' ')[0]}: ${a.status || 'going about the day'}`, icon: '👀', weight: 0 };
  }
  best.shown = true;
  D.target = best;
  D.until = G.rt + (best.weight >= 3 ? 16 : 11);
  if (best.agent) { G.selected = best.agent; G.follow = true; }
  else if (best.x !== undefined) { G.selected = null; G.follow = false; F.S.lookAt?.(best.x, best.y); }
  showCaption(`${best.icon || '🎬'} ${best.title}`);
  F.onSelect?.();
}
function showCaption(text) {
  let c = $('#caption');
  if (!c) { c = document.createElement('div'); c.id = 'caption'; document.body.appendChild(c); }
  c.textContent = text; c.classList.add('show');
}
function hideCaption() { $('#caption')?.classList.remove('show'); }

// ---------------------------------------------------------------- heatmap
export const heat = new Float32Array(MAP_W * MAP_H);
let heatDay = -1, heatMax = 1;
function sampleHeat() {
  if (G.day !== heatDay) { heat.fill(0); heatDay = G.day; heatMax = 1; }
  for (const a of G.agents) {
    if (a.dead || a.hidden || a.cls !== 'person') continue;
    const x = Math.floor(a.x), y = Math.floor(a.y);
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
    const i = y * MAP_W + x;
    heat[i] += 1;
    if (heat[i] > heatMax) heatMax = heat[i];
  }
}
// draws the overlay in world space; P is the iso projection
export function drawHeat(ctx, P) {
  if (!G.heatmap) return;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const v = heat[y * MAP_W + x];
    if (v <= 0) continue;
    const k = Math.sqrt(v / heatMax);
    const r = Math.round(255 * Math.min(1, k * 2)), g = Math.round(255 * Math.max(0, Math.min(1, 1.6 - k * 1.6))), b = Math.round(255 * Math.max(0, 1 - k * 3));
    ctx.fillStyle = `rgba(${r},${g},${b},${0.25 + k * 0.5})`;
    ctx.beginPath(); ctx.moveTo(...P(x, y)); ctx.lineTo(...P(x + 1, y)); ctx.lineTo(...P(x + 1, y + 1)); ctx.lineTo(...P(x, y + 1)); ctx.closePath(); ctx.fill();
  }
}
export function setHeatmap(on) {
  G.heatmap = on;
  $('#tgHeat')?.classList.toggle('on', on);
  if (on) toast('🔥 Heatmap: where people spent their time today (resets at midnight).');
}

// ---------------------------------------------------------------- daily recap
let lastRecap = null;
G.hooks.recap = (data) => { lastRecap = data; if (G.settings?.recap !== false && !F.replaying) showRecap(data); };
export function showRecap(data) {
  data = data || lastRecap || F.S.recapNow?.();
  if (!data) return;
  let m = $('#recap');
  if (!m) { m = document.createElement('div'); m.id = 'recap'; document.body.appendChild(m); m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) m.classList.remove('show'); }); }
  m.innerHTML = `<div class="card">
    <p class="kicker">${esc(data.kicker || 'Daily recap')}</p>
    <h2>${esc(data.title)}</h2>
    <div class="kpis">${data.kpis.map(([l, v]) => `<div><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>
    ${data.standouts?.length ? `<h4>Stand-outs</h4><ul class="stand">${data.standouts.map((s) => `<li><span>${s.icon || '⭐'}</span><b>${esc(s.name)}</b> ${esc(s.why)}</li>`).join('')}</ul>` : ''}
    ${data.events?.length ? `<h4>Highlights</h4><ul class="hl">${data.events.slice(0, 8).map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
    <button data-close>Keep watching ▶</button>
  </div>`;
  m.classList.add('show');
  clearTimeout(m._h);
  if (G.speed >= 10 && !data.manual) m._h = setTimeout(() => m.classList.remove('show'), 9000);
}
// highlights picked from the day's log
export function logHighlights(day, kinds = ['event', 'visitor', 'work', 'meeting', 'delivery', 'store', 'lane']) {
  return G.log.filter((e) => e.day === day && kinds.includes(e.kind)).slice(0, 30).reverse().filter((e, i, a) => a.findIndex((x) => x.msg === e.msg) === i).slice(-8).map((e) => `${clock(e.t)} ${e.msg}`);
}

// ---------------------------------------------------------------- manage tab
export function renderManage(el) {
  const S = F.S;
  el.dataset.manage = '1';
  const row = (d) => {
    const v = G.settings[d.key];
    if (d.type === 'toggle') return `<label class="mrow"><span>${esc(d.label)}<small>${esc(d.hint || '')}</small></span><input type="checkbox" data-set="${d.key}" ${v ? 'checked' : ''}></label>`;
    return `<label class="mrow"><span>${esc(d.label)}<small>${esc(d.hint || '')}</small></span><select data-set="${d.key}">${d.options.map(([val, l]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  };
  el.innerHTML = `<h4>Run the place</h4>${(S.SETTINGS || []).map(row).join('')}
    ${row({ key: 'recap', label: 'Daily recap pop-up', type: 'toggle', hint: 'Show a summary card at midnight' })}
    <p class="note">${esc(S.MANAGE_NOTE || 'Changes take effect right away and are remembered on this device.')}</p>
    <h4>Make something happen</h4><div class="events">${(S.EVENTS || []).map((e) => `<button data-ev="${e.id}" title="${esc(e.desc || '')}">${e.icon} ${esc(e.label)}</button>`).join('')}</div>
    <p class="note">Rare events also happen on their own every few days.</p>
    <h4>Share</h4><div class="events"><button data-share>🔗 Copy a link to this exact day</button><button data-recapnow>📰 Today so far</button></div>`;
  el.onchange = (e) => {
    const t = e.target.closest('[data-set]'); if (!t) return;
    const d = (S.SETTINGS || []).find((x) => x.key === t.dataset.set);
    let v = t.type === 'checkbox' ? t.checked : t.value;
    if (d && typeof d.def === 'number') v = +v;
    if (t.dataset.set === 'recap') { G.settings.recap = v; saveSettings(); return; }
    act('set', [t.dataset.set, v]);
    toast(`✅ ${d?.label || 'Setting'} updated`);
  };
  el.onclick = (e) => {
    const b = e.target.closest('[data-ev]'); if (b) { act('ev', b.dataset.ev); toast(`${b.textContent.trim()} — happening now`); }
    if (e.target.closest('[data-share]')) share();
    if (e.target.closest('[data-recapnow]')) { const d = S.recapNow?.(); if (d) showRecap({ ...d, manual: true, kicker: 'So far today' }); }
  };
}
