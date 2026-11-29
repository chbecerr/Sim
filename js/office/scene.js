// Office scene: wires the office modules into the scene interface used by main.js.
import { initOffice, advance, step, jumpTo, setWeather } from './sim.js';
import { initRender, render, cam, pickAt, clampCamera, prof } from './render.js';
import { initUI, updateHUD, syncToggles, pickRandom } from './ui.js';
import { P } from '../draw.js';
export { SETTINGS, MANAGE_NOTE, applySetting, EVENTS, triggerEvent, recapNow, soundLevels } from './extras.js';

export const id = 'office';
export function init(canvas, startDate, startMin, handlers) {
  initOffice(startDate, startMin);
  initRender(canvas);
  initUI(handlers);
}
export function lookAt(x, y) { const p = P(x, y, 20); cam.tx = p[0]; cam.ty = p[1]; }
export { advance, step, render, cam, pickAt, clampCamera, updateHUD, syncToggles, pickRandom, jumpTo, setWeather, prof };
