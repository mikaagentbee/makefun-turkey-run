// Gobble's Great Escape — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Metres of run that win the game: farmyard, barn, then the kitchen door. */
export const ESCAPE_METRES = 900;
export const STAGES = [
  { name: 'The Farmyard', from: 0, to: 300, sky: '#f7c873', hill: '#c98a3d', far: '#8a5a2b' },
  { name: 'The Barn', from: 300, to: 600, sky: '#e8a34e', hill: '#7a4a22', far: '#5d3a1e' },
  { name: 'The Kitchen', from: 600, to: 900, sky: '#d97b4f', hill: '#6b3a2a', far: '#4a2620' },
];

export const TURKEY = {
  width: 64,
  height: 52,
  minX: 110,
  maxX: 1000,
  baseSpeed: 250,
  dashSpeed: 430,
  slowSpeed: 120,
  jumpSpeed: 700,
  flapSpeed: 540,
  gravity: 1700,
  dashSeconds: 0.9,
  dashCooldown: 2.2,
  hideSeconds: 2.4,
};

export const FARMER = {
  startGap: 14,
  catchGap: 0,
  gainPerSecondSlow: 2.2,
  gainPerSecondIdle: 3.4,
  lossPerSecondDash: 3.0,
  lossPerCorn: 0.9,
  gainOnHit: 4.5,
  gainOnStumble: 1.2,
  searchBonus: 6,
  spottedGap: 4,
};

export const LIVES = 3;

export const OBSTACLE = {
  fence: { width: 34, height: 64 },
  hay: { width: 86, height: 62 },
  puddle: { width: 110, height: 14 },
  oven: { width: 84, height: 96 },
  spawnGapMin: 420,
  spawnGapMax: 650,
};

export const KNIFE = {
  thrownSpeed: 420,
  thrownInterval: 4.2,
  swingLength: 520,
  swingSpeed: 1.1,
};

export const CORN = { size: 26, points: 25, comboWindow: 4 };
export const NEAR_MISS_POINTS = 15;

export const PALETTE = {
  backdrop: '#2b1a12',
  panel: '#fff3d6',
  panelEdge: '#8a5a2b',
  ink: '#3a2417',
  muted: '#7a5a3d',
  accent: '#d94f2b',
  gold: '#f2b01e',
  leaf: '#5d8a3c',
  turkeyBody: '#8a5a2e',
  turkeyDark: '#6b4423',
  tail: ['#c96a2e', '#e8a33c', '#a03d2d', '#7a4a22', '#d94f2b'],
  head: '#e8dcc8',
  wattle: '#d94f2b',
  beak: '#f2b01e',
  farmerCoat: '#3d5a80',
  farmerHat: '#e8dcc8',
  farmerSkin: '#e8b98a',
  knifeBlade: '#dfe5ec',
  knifeHandle: '#3a2417',
  ovenBody: '#4a4a52',
  ovenGlow: '#ff7a2b',
  hay: '#e8c25a',
  fence: '#7a4a22',
  puddle: '#7ab8d9',
  hud: '#fff3d6',
  danger: '#d94f2b',
  safe: '#5d8a3c',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'gobble-escape.best';
export const GRADE_CORN = 12;
