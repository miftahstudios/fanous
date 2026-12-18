/**
 * Arcade targeting rules for the four Shadows.
 * Pure functions: same state in, same direction out.
 */

import { DIRS, DIR_ORDER, OPPOSITE } from './maze.js';
import {
  FLEE_DIRECTION_TABLE,
  VEIL_AHEAD,
  SLINK_AHEAD,
  MURK_SHY_TILES,
} from '../data/shadows.js';

export function tileOf(entity) {
  return { x: Math.floor(entity.x), y: Math.floor(entity.y) };
}

export function targetFor(shadow, { player, gloom, mode }) {
  if (mode === 'scatter') return { x: shadow.def.scatter.x, y: shadow.def.scatter.y };
  const nur = tileOf(player);
  switch (shadow.def.role) {
    case 'chaser':
      return nur;
    case 'ambusher': {
      const d = DIRS[player.dirKey];
      let tx = nur.x + d.x * VEIL_AHEAD;
      let ty = nur.y + d.y * VEIL_AHEAD;
      // The original's up quirk: looking up also shifts the target 4 left.
      if (d.y === -1) tx -= VEIL_AHEAD;
      return { x: tx, y: ty };
    }
    case 'flanker': {
      const d = DIRS[player.dirKey];
      const ahead = { x: nur.x + d.x * SLINK_AHEAD, y: nur.y + d.y * SLINK_AHEAD };
      const gloomTile = gloom ? tileOf(gloom) : nur;
      return { x: ahead.x * 2 - gloomTile.x, y: ahead.y * 2 - gloomTile.y };
    }
    case 'shy': {
      const t = tileOf(shadow);
      const away = Math.hypot(t.x - nur.x, t.y - nur.y);
      return away > MURK_SHY_TILES ? nur : { x: shadow.def.scatter.x, y: shadow.def.scatter.y };
    }
    default:
      return nur;
  }
}

function legalShadowMoves(maze, tile, reverse) {
  const out = [];
  for (const dirKey of DIR_ORDER) {
    if (dirKey === reverse) continue;
    if (!maze.canMove(tile.x, tile.y, dirKey, 'shadow')) continue;
    out.push(dirKey);
  }
  return out;
}

/** Non-reversing direction with the smallest distance to target. Ties follow DIR_ORDER. */
export function chooseChaseDirection(shadow, maze, target) {
  const tile = tileOf(shadow);
  const reverse = OPPOSITE[shadow.dirKey];
  let best = null;
  let bestDist = Infinity;
  for (const dirKey of legalShadowMoves(maze, tile, reverse)) {
    const n = maze.neighbour(tile.x, tile.y, dirKey);
    const dx = n.x - target.x;
    const dy = n.y - target.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = dirKey;
    }
  }
  if (best) return best;
  // Dead end: turn around if that is legal.
  if (maze.canMove(tile.x, tile.y, reverse, 'shadow')) return reverse;
  return shadow.dirKey;
}

/**
 * Flee choice. Walk the fixed data table from the shadow's cycling index and
 * take the first legal non-reversing direction that moves farther from Nūr.
 * The index advances one step at every junction.
 */
export function chooseFleeDirection(shadow, maze, player, tableIndex) {
  const tile = tileOf(shadow);
  const nurTile = tileOf(player);
  const reverse = OPPOSITE[shadow.dirKey];
  const legal = legalShadowMoves(maze, tile, reverse);
  const here = Math.hypot(tile.x - nurTile.x, tile.y - nurTile.y);
  const table = FLEE_DIRECTION_TABLE;

  for (let i = 0; i < table.length; i += 1) {
    const dirKey = table[(tableIndex + i) % table.length];
    if (!legal.includes(dirKey)) continue;
    const n = maze.neighbour(tile.x, tile.y, dirKey);
    if (Math.hypot(n.x - nurTile.x, n.y - nurTile.y) > here) {
      return { dirKey, nextIndex: (tableIndex + 1) % table.length };
    }
  }
  for (let i = 0; i < table.length; i += 1) {
    const dirKey = table[(tableIndex + i) % table.length];
    if (legal.includes(dirKey)) {
      return { dirKey, nextIndex: (tableIndex + 1) % table.length };
    }
  }
  return { dirKey: reverse, nextIndex: (tableIndex + 1) % table.length };
}

/** One step down the wisp's distance field back to the gate. */
export function chooseWispDirection(shadow, maze) {
  const tile = tileOf(shadow);
  return maze.directionToGate(tile.x, tile.y) || shadow.dirKey;
}

