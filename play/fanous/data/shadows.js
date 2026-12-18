/**
 * FANOUS — the four Shadows.
 *
 * Each shadow runs a fixed arcade targeting rule. Scatter corners are fixed.
 * The flee table replaces the arcade's random fright movement: every junction
 * advances one step through this table, so a run always replays the same.
 */

export const SHADOWS = [
  {
    id: 'gloom',
    name: 'Gloom',
    role: 'chaser',
    scatter: { x: 25, y: 0 },
    releaseDelay: 0,
    slot: 1,
    body: '#171126',
    rim: '#7f8fa8',
    eye: '#e8f4ff',
  },
  {
    id: 'veil',
    name: 'Veil',
    role: 'ambusher',
    scatter: { x: 2, y: 0 },
    releaseDelay: 2.2,
    slot: 2,
    body: '#191226',
    rim: '#8a7fa8',
    eye: '#f0e9ff',
  },
  {
    id: 'slink',
    name: 'Slink',
    role: 'flanker',
    scatter: { x: 27, y: 30, },
    releaseDelay: 5.0,
    slot: 3,
    body: '#141a26',
    rim: '#7fa0a8',
    eye: '#e6f6ff',
  },
  {
    id: 'murk',
    name: 'Murk',
    role: 'shy',
    scatter: { x: 0, y: 30 },
    releaseDelay: 8.6,
    slot: 0,
    body: '#1a1620',
    rim: '#9a8fa8',
    eye: '#f6ecff',
  },
];

export const FLEE_DIRECTION_TABLE = ['up', 'right', 'down', 'left'];

export const VEIL_AHEAD = 4;
export const SLINK_AHEAD = 2;
export const MURK_SHY_TILES = 8;
