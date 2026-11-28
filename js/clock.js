// Time of day, calendar, sun and weather.
import { G } from './config.js';
import { rnd, chance, clamp, smooth, weighted, lerp, mix } from './util.js';

export const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const W = {
  type: 'clear', // clear | cloudy | rain | storm | snow | fog
  cloud: 0.1, rain: 0, snow: 0, fog: 0,
  wet: 0, snowCover: 0, temp: 8, wind: 0.3,
  next: 0, flash: 0,
};

export function initClock(startDate, minute) {
  G.date0 = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  G.t = minute;
  updateCalendar();
  rollWeather(true);
}

export function updateCalendar() {
  G.day = Math.floor(G.t / 1440);
  G.minute = G.t - G.day * 1440;
  const d = new Date(G.date0);
  d.setDate(d.getDate() + G.day);
  G.date = d;
  G.dow = d.getDay();
  G.month = d.getMonth();
  G.weekend = G.dow === 0 || G.dow === 6;
  G.festive = G.month === 11 || (G.month === 10 && d.getDate() >= 20);
}

export function dayOfYear(d = G.date) {
  const s = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - s) / 86400000);
}

export function sunTimes() {
  const doy = dayOfYear();
  const len = 12 + 2.9 * Math.cos(2 * Math.PI * (doy - 172) / 365);
  const noon = 12.2;
  return { rise: (noon - len / 2) * 60, set: (noon + len / 2) * 60 };
}

export function season() {
  const m = G.month;
  if (m === 11 || m <= 1) return 'winter';
  if (m <= 4) return 'spring';
  if (m <= 7) return 'summer';
  return 'autumn';
}

function baseTemp() {
  const doy = dayOfYear();
  const mean = 12 - 11 * Math.cos(2 * Math.PI * (doy - 20) / 365); // ~1C in Jan, ~23C in Jul
  const hour = G.minute / 60;
  const diurnal = -4 * Math.cos(2 * Math.PI * (hour - 3) / 24);
  return mean + diurnal;
}

export function rollWeather(initial = false) {
  const s = season();
  const opts = ['clear', 'cloudy', 'rain', 'storm', 'snow', 'fog'];
  const tempNow = baseTemp() + (W.tempOffset || 0);
  const cold = tempNow < 2;
  const prev = W.type;
  const wts = {
    clear: s === 'summer' ? 5 : 3.2, cloudy: 3, rain: s === 'winter' ? 1 : 1.8, storm: s === 'summer' ? 0.6 : 0.15,
    snow: cold ? 2.2 : 0, fog: G.minute < 9 * 60 ? 0.8 : 0.05,
  };
  if (cold) wts.rain *= 0.3;
  if (!initial) wts[prev] += 4; // persistence
  W.type = initial ? (cold ? 'cloudy' : 'clear') : weighted(opts, (o) => wts[o]);
  W.next = G.t + rnd(90, 300);
  if (W.tempOffset === undefined || chance(0.2)) W.tempOffset = rnd(-3, 3);
  if (!initial && W.type !== prev) G.hooks.log?.(`Weather: ${weatherLabel()}`, 'weather');
}

export function weatherLabel() {
  return { clear: 'Clear skies', cloudy: 'Overcast', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow', fog: 'Fog' }[W.type];
}
export function weatherIcon() {
  const night = daylight() < 0.3;
  return { clear: night ? '🌙' : '☀️', cloudy: '☁️', rain: '🌧️', storm: '⛈️', snow: '🌨️', fog: '🌫️' }[W.type];
}

export function updateWeather(dt) {
  if (G.t >= W.next) rollWeather();
  const tgt = {
    cloud: { clear: 0.1, cloudy: 0.7, rain: 0.85, storm: 1, snow: 0.8, fog: 0.5 }[W.type],
    rain: W.type === 'rain' ? 0.7 : W.type === 'storm' ? 1 : 0,
    snow: W.type === 'snow' ? 0.8 : 0,
    fog: W.type === 'fog' ? 0.8 : 0,
  };
  const k = clamp(dt * 0.15, 0, 1);
  for (const key in tgt) W[key] = lerp(W[key], tgt[key], k);
  // ground wetness / snow cover
  if (W.rain > 0.2) W.wet = Math.min(1, W.wet + dt * 0.03 * W.rain);
  else W.wet = Math.max(0, W.wet - dt * (0.004 + 0.004 * daylight()));
  W.temp = baseTemp() + W.tempOffset - W.cloud * 1.5;
  if (W.snow > 0.2 && W.temp < 2.5) W.snowCover = Math.min(1, W.snowCover + dt * 0.006 * W.snow);
  else W.snowCover = Math.max(0, W.snowCover - dt * (W.temp > 3 ? 0.004 : 0.0005));
  W.wind = 0.3 + W.cloud * 0.5 + (W.type === 'storm' ? 1 : 0);
  if (W.type === 'storm' && chance(dt * 0.25)) W.flash = 1;
  W.flash = Math.max(0, W.flash - dt * 6);
}

// 0 = night, 1 = full day
export function daylight(min = G.minute) {
  const { rise, set } = sunTimes();
  const a = smooth(clamp((min - rise + 40) / 80, 0, 1));
  const b = smooth(clamp((set + 40 - min) / 80, 0, 1));
  return Math.min(a, b);
}

// ambient light colour [r,g,b] 0..255 that will be multiplied over the scene
export function ambient() {
  const { rise, set } = sunTimes();
  const d = daylight();
  const night = [52, 62, 120], day = [255, 255, 255];
  let c = mix(night, day, d);
  // golden hour tint near sunrise/sunset
  const gh = Math.max(0, 1 - Math.min(Math.abs(G.minute - rise), Math.abs(G.minute - set)) / 70);
  c = mix(c, [255, 170, 120], gh * 0.45);
  // clouds dim and desaturate
  const dim = 1 - W.cloud * 0.22 - W.rain * 0.08 - W.fog * 0.05;
  c = c.map((v) => v * dim);
  if (W.flash > 0) c = mix(c, [255, 255, 255], W.flash);
  return c;
}

export function skyColors() {
  const d = daylight();
  const { rise, set } = sunTimes();
  const gh = Math.max(0, 1 - Math.min(Math.abs(G.minute - rise), Math.abs(G.minute - set)) / 80);
  let top = mix([10, 14, 40], [92, 160, 230], d);
  let bot = mix([28, 34, 72], [190, 225, 250], d);
  bot = mix(bot, [255, 160, 110], gh * 0.7);
  top = mix(top, [120, 90, 160], gh * 0.4);
  const grey = W.cloud * 0.6;
  top = mix(top, [120 * (0.3 + d), 125 * (0.3 + d), 135 * (0.3 + d)], grey);
  bot = mix(bot, [150 * (0.3 + d), 155 * (0.3 + d), 165 * (0.3 + d)], grey);
  return { top, bot, d };
}
