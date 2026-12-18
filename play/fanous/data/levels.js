/**
 * FANOUS — night tuning.
 *
 * Everything that changes between nights lives here as a table, not as code.
 * Add a row to NIGHTS to tune a night; nights beyond the table use the last row.
 */

export const WAVE_TIMERS = [
  { mode: 'scatter', seconds: 7 },
  { mode: 'chase', seconds: 20 },
  { mode: 'scatter', seconds: 7 },
  { mode: 'chase', seconds: 20 },
  { mode: 'scatter', seconds: 5 },
  { mode: 'chase', seconds: 20 },
  { mode: 'scatter', seconds: 5 },
  { mode: 'chase', seconds: Infinity },
];

export const NIGHTS = [
  { night: 1, mazeId: 'souk-courtyard', shadowSpeed: 6.2, flareSeconds: 7.0 },
  { night: 2, mazeId: 'souk-courtyard', shadowSpeed: 6.4, flareSeconds: 6.4 },
  { night: 3, mazeId: 'souk-courtyard', shadowSpeed: 6.6, flareSeconds: 5.8 },
  { night: 4, mazeId: 'souk-courtyard', shadowSpeed: 6.8, flareSeconds: 5.2 },
  { night: 5, mazeId: 'souk-courtyard', shadowSpeed: 7.0, flareSeconds: 4.7 },
  { night: 6, mazeId: 'souk-courtyard', shadowSpeed: 7.15, flareSeconds: 4.2 },
  { night: 7, mazeId: 'souk-courtyard', shadowSpeed: 7.3, flareSeconds: 3.7 },
  { night: 8, mazeId: 'souk-courtyard', shadowSpeed: 7.45, flareSeconds: 3.2 },
  { night: 9, mazeId: 'souk-courtyard', shadowSpeed: 7.6, flareSeconds: 2.8 },
  { night: 10, mazeId: 'souk-courtyard', shadowSpeed: 7.75, flareSeconds: 2.4 },
  { night: 11, mazeId: 'souk-courtyard', shadowSpeed: 7.9, flareSeconds: 2.0 },
  { night: 12, mazeId: 'souk-courtyard', shadowSpeed: 8.0, flareSeconds: 2.0 },
];

export const LEVELS = {
  startLives: 3,
  playerSpeed: 7.2,
  // Only shadows slow down in the alley tunnel, as in the arcade.
  tunnelSpeedFactor: 0.55,
  frightenedSpeedFactor: 0.62,
  eatenSpeed: 15,
  respawnPause: 1.1,
  deathPause: 1.8,
  readySeconds: 1.7,
  restartReadySeconds: 1.2,
  nightCardSeconds: 3.4,
  bonusThresholds: [70, 170],
  bonusDuration: 9,
  datePoints: 10,
  turnbackPoints: 200,
  extraLanternAt: 10000,
  caughtRadius: 0.62,
  bonusRadius: 0.7,
};

export const FLARE_FLOOR_SECONDS = 2.0;
export const SHADOW_SPEED_CAP = 8.0;

export function tuningForNight(night) {
  const safeNight = Math.max(1, Math.trunc(night || 1));
  const row = NIGHTS[Math.min(safeNight, NIGHTS.length) - 1];
  return {
    ...row,
    night: safeNight,
    shadowSpeed: Math.min(SHADOW_SPEED_CAP, row.shadowSpeed),
    flareSeconds: Math.max(FLARE_FLOOR_SECONDS, row.flareSeconds),
  };
}

/** Night 1 honey (100), 2 water (300), 3 misbaha (500), 4+ key 1,000 + 500 a night, cap 5,000. */
export function bonusKindForNight(night) {
  if (night <= 1) return 'honey';
  if (night === 2) return 'water';
  if (night === 3) return 'misbaha';
  return 'key';
}

export function bonusValueForNight(night) {
  if (night <= 1) return 100;
  if (night === 2) return 300;
  if (night === 3) return 500;
  return Math.min(1000 + (night - 4) * 500, 5000);
}
