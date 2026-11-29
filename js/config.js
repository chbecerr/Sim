// World layout constants. Tile (x,y) covers [x,x+1) x [y,y+1).
export const TW = 64, TH = 32, HW = 32, HH = 16;
export const MAP_W = 48, MAP_H = 40;
// ground is rendered a bit beyond the logical map so the street keeps going
export const EXT = { x0: -18, x1: 66, y0: 0, y1: 46 };

export const L = {
  bgRow: 0,
  alley: [1, 3],
  store: { x0: 4, x1: 32, y0: 4, y1: 22 }, // wall tiles live on these lines
  innerWallY: 8,
  frontDoor: [16, 17, 18],
  loadDoor: [25, 26, 27],
  staffDoor: [21, 22],
  passageX: 33,
  cafe: { x0: 35, x1: 47, y0: 4, y1: 22 },
  plaza: { x0: 0, x1: 3 },
  walkN: [23, 25],
  parkN: 26, laneW: 27, laneE: 28, parkS: 29,
  walkS: [30, 32],
  park: [33, 45],
  cross: [20, 21],
  busStopS: 9,   // eastbound stop, far sidewalk
  busStopN: 39,  // westbound stop, near sidewalk
};

export const LANE_W_Y = 27.5, LANE_E_Y = 28.5, PARK_N_Y = 26.5, PARK_S_Y = 29.5;
export const STOP_W = 22.35; // westbound vehicles stop with front at x >= this
export const STOP_E = 19.65; // eastbound vehicles stop with front at x <= this
export const ROAD_X0 = -20, ROAD_X1 = 68;

export const STORE_OPEN = 7 * 60, STORE_CLOSE = 23 * 60;
// live opening hours for the grocery (changed from the Manage tab)
export const HOURS = { open: STORE_OPEN, close: STORE_CLOSE };

// Global mutable game state, filled in by the modules.
export const G = {
  t: 0,          // absolute sim minutes since start of day 0
  day: 0,
  minute: 0,     // minute of day
  date: null,
  speed: 1,
  paused: false,
  agents: [],
  vehicles: [],
  fx: [],        // little transient effects (particles, beeps)
  selected: null,
  follow: false,
  showLabels: false,
  cutaway: false,
  log: [],
  hooks: {},
};
