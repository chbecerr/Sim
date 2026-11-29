// Grocery-store scene: wires the existing modules into the scene interface used by main.js.
import { buildWorld } from './world.js';
import { initSim, advance, step, jumpTo, setWeather } from './sim.js';
import { initRender, render, cam, pickAt, clampCamera, prof } from './render.js';
import { initUI, updateHUD, syncToggles, pickRandom } from './ui.js';
import { P } from './draw.js';
export { SETTINGS, MANAGE_NOTE, applySetting, EVENTS, triggerEvent, recapNow, soundLevels } from './grocery-extras.js';

export const id = 'grocery';
export function init(canvas, startDate, startMin, handlers) {
  buildWorld();
  initRender(canvas);
  initSim(startDate, startMin);
  initUI(handlers);
}
export function lookAt(x, y) { const p = P(x, y, 20); cam.tx = p[0]; cam.ty = p[1]; }
export { advance, step, render, cam, pickAt, clampCamera, updateHUD, syncToggles, pickRandom, jumpTo, setWeather, prof };
