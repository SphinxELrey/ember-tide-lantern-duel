// Ember & Tide — Lantern Duel: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds in a round, and rounds to win the match. */
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 76,
  height: 164,
  speed: 340,
  jumpVel: 980,
  gravity: 2600,
  maxHp: 100,
  maxMeter: 100,
};

/** Attacks: range in px from the fighter's front, damage, and timing in seconds. */
export const MOVES = {
  light: { range: 96, damage: 5, startup: 0.1, active: 0.08, recover: 0.16, meter: 8, knock: 140, hitstop: 0.06 },
  heavy: { range: 118, damage: 9, startup: 0.2, active: 0.1, recover: 0.28, meter: 12, knock: 340, hitstop: 0.09 },
  special: { cost: 50, damage: 12, speed: 640, meter: 0, knock: 260, hitstop: 0.08, startup: 0.15, active: 0.1, recover: 0.2, range: 0 },
};

export const PALETTE = {
  skyTop: '#1a1033',
  skyMid: '#3b1d4e',
  skyLow: '#7a2e3f',
  moon: '#ffe9b0',
  rooftopFar: '#241a33',
  rooftopNear: '#33233f',
  platform: '#4a2c3a',
  platformTop: '#6b3a44',
  tile: '#57303c',
  ember: '#ff7a2f',
  emberDeep: '#e5482e',
  emberGlow: '#ffb347',
  tide: '#2fa8ff',
  tideDeep: '#1e6fd9',
  tideGlow: '#7dd3ff',
  lantern: '#ff5a4e',
  lanternGlow: '#ffb347',
  panel: '#1c1426',
  panelEdge: '#6b3a44',
  text: '#f5ead9',
  muted: '#c9a98f',
  hpBack: '#2a1a24',
  ko: '#ffcf4d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match-win count is kept between visits (this browser only). */
export const BEST_KEY = 'ember-tide-lantern-duel.wins';
