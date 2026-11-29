// Diner scene: the shared street world with the Lucky Star Diner on the corner.
import { buildWorld } from '../world.js';
import { initRender, render, cam, pickAt, clampCamera, prof } from '../render.js';
import { P } from '../draw.js';
import { buildDiner, buildDinerWalls } from './layout.js';
import { initDiner, advance, step, jumpTo, setWeather } from './sim.js';
import { initUI, updateHUD, syncToggles, pickRandom } from './ui.js';
export { SETTINGS, MANAGE_NOTE, applySetting, EVENTS, triggerEvent, recapNow, soundLevels } from './sim.js';

export const id = 'diner';
export function init(canvas, startDate, startMin, handlers) {
  buildWorld({ building: buildDiner });
  initRender(canvas, { walls: buildDinerWalls });
  initDiner(startDate, startMin);
  initUI(handlers);
  const c = P(15, 17);
  cam.x = cam.tx = c[0]; cam.y = cam.ty = c[1];
}
export function lookAt(x, y) { const p = P(x, y, 20); cam.tx = p[0]; cam.ty = p[1]; }
export { advance, step, render, cam, pickAt, clampCamera, updateHUD, syncToggles, pickRandom, jumpTo, setWeather, prof };
