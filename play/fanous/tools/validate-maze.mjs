/**
 * Maze data check: sizes, pellets, gate/house sanity and reachability.
 * Run: node play/fanous/tools/validate-maze.mjs
 */

import { MAZES } from '../data/mazes.js';
import { Maze, DIR_ORDER } from '../src/maze.js';

let failures = 0;
const fail = (msg) => {
  failures += 1;
  console.error('  FAIL ' + msg);
};

for (const def of Object.values(MAZES)) {
  console.log(`Maze ${def.id}`);
  const maze = new Maze(def);
  console.log(`  size ${maze.width}x${maze.height}`);
  console.log(`  dates ${maze.totalDates} (great lanterns ${maze.greatLanterns.length})`);
  if (maze.greatLanterns.length !== 4) fail('expected 4 Great Lanterns');

  if (maze.width !== 28 || maze.height !== 31) fail('expected a 28x31 board');

  // Gate and house must be enclosed the right way.
  const gate = def.gate;
  if (maze.charAt(gate.x, gate.y) !== '-') fail('gate tile is not "-"');
  const slot = maze.houseSlotCentre(0);
  if (!maze.isHouse(Math.floor(slot.x), Math.floor(slot.y))) fail('first house slot is not in the house');

  // All dates and the player spawn must be reachable from the spawn.
  const spawn = def.playerSpawn;
  if (!maze.isLane(spawn.x, spawn.y)) fail(`player spawn ${spawn.x},${spawn.y} is not a lane`);
  const seen = new Set();
  const queue = [spawn];
  seen.add(`${spawn.x},${spawn.y}`);
  for (let head = 0; head < queue.length; head += 1) {
    const t = queue[head];
    for (const d of DIR_ORDER) {
      const n = maze.neighbour(t.x, t.y, d);
      const k = `${n.x},${n.y}`;
      if (seen.has(k) || !maze.isLane(n.x, n.y)) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  const unreachable = maze.dates.filter((d) => !seen.has(`${d.x},${d.y}`));
  if (unreachable.length) {
    fail(`${unreachable.length} dates unreachable, first at ${unreachable[0].x},${unreachable[0].y}`);
  }
  if (!seen.has(`${def.bonusSpawn.x},${def.bonusSpawn.y}`)) fail('bonus spawn is not reachable');

  // Every lane tile should be reachable (we do not want fake corridors).
  let orphanLanes = 0;
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      if (maze.isLane(x, y) && !seen.has(`${x},${y}`)) {
        orphanLanes += 1;
        if (orphanLanes <= 5) console.log(`  orphan lane at ${x},${y}`);
      }
    }
  }
  // Shadows never turn around, so every lane needs two ways out; open squares would look like gaps.
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      if (!maze.isLane(x, y)) continue;
      const exits = DIR_ORDER.filter((d) => { const n = maze.neighbour(x, y, d); return maze.isLane(n.x, n.y); });
      if (exits.length < 2) fail(`dead end at ${x},${y}`);
      if (maze.isLane(x + 1, y) && maze.isLane(x, y + 1) && maze.isLane(x + 1, y + 1)) fail(`open square at ${x},${y}`);
    }
  }
  if (orphanLanes) fail(`${orphanLanes} lane tiles unreachable from the spawn`);

  // Gate exit and gate must connect for a returning wisp.
  const exit = def.gateExit;
  for (const d of DIR_ORDER) {
    const n = maze.neighbour(exit.x, exit.y, d);
    if (maze.isGate(n.x, n.y)) {
      console.log(`  gate exit ${exit.x},${exit.y} touches gate ${n.x},${n.y} on the ${d}`);
    }
  }
  const gateDist = maze.gateDistance(gate.x, gate.y);
  if (gateDist < 0) fail('gate tile has no wisp path to the gate exit');
  console.log(`  gate distance ${gateDist}, reachable lanes ${seen.size}`);
}

if (failures) {
  console.error(`\n${failures} problem(s) found`);
  process.exit(1);
}
console.log('\nMaze data OK');
