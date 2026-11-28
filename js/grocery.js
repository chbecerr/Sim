// Grocery-store scene: wires the existing modules into the scene interface used by main.js.
import { buildWorld } from './world.js';
import { initSim, advance, jumpTo, setWeather } from './sim.js';
import { initRender, render, cam, pickAt, clampCamera, prof } from './render.js';
import { initUI, updateHUD, syncToggles, pickRandom } from './ui.js';

export const id = 'grocery';
export function init(canvas, startDate, startMin, handlers) {
  buildWorld();
  initRender(canvas);
  initSim(startDate, startMin);
  initUI(handlers);
}
export { advance, render, cam, pickAt, clampCamera, updateHUD, syncToggles, pickRandom, jumpTo, setWeather, prof };
