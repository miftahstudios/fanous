/** Deterministic BFS helpers for the Node checks. */

import { DIRS, DIR_ORDER, key } from '../src/maze.js';
import { distanceToNextCentre, isAtCentre } from '../src/actor.js';

export function bfsFirstDir(maze, start, isGoal) {
  const here = maze.dateAt(start.x, start.y);
  if (here && !here.taken && isGoal(start)) return null;
  const seen = new Set([key(start.x, start.y)]);
  const queue = [{ ...start, first: null }];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const dirKey of DIR_ORDER) {
      const n = maze.neighbour(cell.x, cell.y, dirKey);
      const k = key(n.x, n.y);
      if (seen.has(k) || !maze.isLane(n.x, n.y)) continue;
      seen.add(k);
      const first = cell.first || dirKey;
      if (isGoal(n)) return first;
      queue.push({ ...n, first });
    }
  }
  return null;
}

export function nearestDateDir(maze, start) {
  return bfsFirstDir(maze, start, (t) => {
    const d = maze.dateAt(t.x, t.y);
    return !!d && !d.taken;
  });
}

/** Nearest untaken date tile; used to keep the bot's target stable. */
/** Tile at the next junction the player will reach (used to buffer input early). */
export function planningTile(maze, player) {
  if (isAtCentre(player)) return maze.tileAt(player.x, player.y);
  const step = distanceToNextCentre(player, player.dirKey);
  const d = DIRS[player.dirKey];
  const tx = Math.floor(player.x + d.x * step + 1e-9);
  const ty = Math.floor(player.y + d.y * step + 1e-9);
  return { x: (tx + maze.width) % maze.width, y: ty };
}

export function nearestDateTile(maze, start) {
  const seen = new Set([key(start.x, start.y)]);
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const dirKey of DIR_ORDER) {
      const n = maze.neighbour(cell.x, cell.y, dirKey);
      const k = key(n.x, n.y);
      if (seen.has(k) || !maze.isLane(n.x, n.y)) continue;
      seen.add(k);
      const d = maze.dateAt(n.x, n.y);
      if (d && !d.taken) return { x: n.x, y: n.y };
      queue.push(n);
    }
  }
  return null;
}
