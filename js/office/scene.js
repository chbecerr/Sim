// Office scene: wires the office modules into the scene interface used by main.js.
import { initOffice, advance, jumpTo, setWeather } from './sim.js';
import { initRender, render, cam, pickAt, clampCamera, prof } from './render.js';
import { initUI, updateHUD, syncToggles, pickRandom } from './ui.js';

export const id = 'office';
export function init(canvas, startDate, startMin, handlers) {
  initOffice(startDate, startMin);
  initRender(canvas);
  initUI(handlers);
}
export { advance, render, cam, pickAt, clampCamera, updateHUD, syncToggles, pickRandom, jumpTo, setWeather, prof };
