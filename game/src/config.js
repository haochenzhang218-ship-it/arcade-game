// Starlight Salvage: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const POD = {
  radius: 16,
  accel: 2600,
  maxSpeed: 460,
  drag: 3.2,
  invulnerable: 1.6,
  beamRange: 210,
  beamShardPull: 1500,
  beamMinePull: 420,
};

export const LIVES = 3;

export const SHARD = {
  radius: 10,
  points: 10,
  drift: 46,
  driftJitter: 34,
  spawnInterval: 0.85,
  maxAlive: 26,
};

export const MINE = {
  radius: 17,
  baseSpeed: 62,
  speedPerWave: 13,
  speedJitter: 30,
  baseInterval: 1.7,
  intervalScale: 0.87,
  minInterval: 0.45,
  maxAlive: 34,
  grazeBand: 30,
  grazePoints: 25,
};

/** Shards to collect to clear a wave, and the bonus for clearing it. */
export const WAVE = {
  quotaBase: 6,
  quotaPerWave: 2,
  clearBonusPerWave: 50,
  bannerSeconds: 1.7,
};

export const PALETTE = {
  backdrop: '#070b1d',
  nebulaA: '#16204d',
  nebulaB: '#3d1a54',
  star: '#dfe8ff',
  pod: '#57e6ff',
  podCore: '#eafcff',
  beam: '#8ff5ff',
  shard: '#ffd94d',
  shardCore: '#fff6c8',
  mine: '#ff4d6d',
  mineCore: '#5c0a1e',
  panel: '#101736',
  text: '#f2f5ff',
  muted: '#9aa5c8',
  danger: '#ff5d7a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';
