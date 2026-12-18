/**
 * Tile-locked movement helpers.
 *
 * Actors keep continuous tile-unit positions (a tile centre is x.5, y.5) but
 * only make decisions when they reach a tile centre. The fixed step and the
 * centre-snapping make every run identical.
 */

import { DIRS } from './maze.js';

const EPS = 1e-9;

export function isAtCentre(actor) {
  const tx = Math.floor(actor.x);
  const ty = Math.floor(actor.y);
  return Math.abs(actor.x - (tx + 0.5)) < 1e-6 && Math.abs(actor.y - (ty + 0.5)) < 1e-6;
}

export function distanceToNextCentre(actor, dirKey) {
  const d = DIRS[dirKey];
  if (d.x > 0) return Math.max(EPS, Math.floor(actor.x - 0.5 + EPS) + 1.5 - actor.x);
  if (d.x < 0) return Math.max(EPS, actor.x - (Math.floor(actor.x - 0.5 - EPS) + 0.5));
  if (d.y > 0) return Math.max(EPS, Math.floor(actor.y - 0.5 + EPS) + 1.5 - actor.y);
  if (d.y < 0) return Math.max(EPS, actor.y - (Math.floor(actor.y - 0.5 - EPS) + 0.5));
  return EPS;
}

/**
 * Move `distance` tiles along actor.dirKey.
 * `onCentre(actor)` runs at each tile centre and can change dirKey.
 * Return false from it to stop early.
 */
export function advanceActor(actor, distance, maze, onCentre) {
  // Keep the actor exactly on its lane axis (one coordinate always on a centre).
  if (actor.dirKey === 'up' || actor.dirKey === 'down') {
    actor.x = Math.round(actor.x - 0.5) + 0.5;
  } else {
    actor.y = Math.round(actor.y - 0.5) + 0.5;
  }
  let remaining = distance;
  let guard = 0;
  while (remaining > EPS && guard < 64) {
    guard += 1;
    const d = DIRS[actor.dirKey];
    const step = distanceToNextCentre(actor, actor.dirKey);
    if (remaining < step - EPS) {
      actor.x += d.x * remaining;
      actor.y += d.y * remaining;
      remaining = 0;
      break;
    }
    actor.x += d.x * step;
    actor.y += d.y * step;
    actor.x = Math.round(actor.x - 0.5) + 0.5;
    actor.y = Math.round(actor.y - 0.5) + 0.5;
    if (actor.x < 0) actor.x += maze.width;
    else if (actor.x >= maze.width) actor.x -= maze.width;
    remaining = Math.max(0, remaining - step);
    if (onCentre(actor) === false) break;
  }
  return actor;
}

export function wrappedDx(ax, bx, width) {
  let dx = ax - bx;
  if (dx > width / 2) dx -= width;
  else if (dx < -width / 2) dx += width;
  return dx;
}

export function distanceBetween(a, b, width) {
  const dx = wrappedDx(a.x, b.x, width);
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/** Move a free-floating actor (leaving the house) toward a point. */
export function glideToward(actor, targetX, targetY, distance) {
  const dx = targetX - actor.x;
  const dy = targetY - actor.y;
  const len = Math.hypot(dx, dy);
  if (len <= distance || len < 1e-9) {
    actor.x = targetX;
    actor.y = targetY;
    return true;
  }
  actor.x += (dx / len) * distance;
  actor.y += (dy / len) * distance;
  return false;
}

export function round6(n) {
  return Math.round(n * 1e6) / 1e6;
}
