/**
 * Mechanics checks: flare chain, shadow return, lantern loss, game over.
 * Run: node play/fanous/tools/mechanics.mjs
 */

import { createGame } from '../src/game.js';
import { createMaze } from '../src/maze.js';
import { advanceActor } from '../src/actor.js';
import { LEVELS } from '../data/levels.js';
import { bfsFirstDir, planningTile } from './bot.mjs';

const DT = 1 / 120;
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

function settle(game, seconds) {
  const n = Math.ceil(seconds / DT);
  for (let i = 0; i < n; i += 1) game.update(DT);
}

import { tuningForNight, WAVE_TIMERS } from '../data/levels.js';

// --- 1. Release order, wave timing and tuning ---------------------------
{
  console.log('Shadow release and waves');
  const game = createGame({ saved: { highScore: 0, bestNight: 1 }, godMode: true });
  game.startForTest(1);
  const order = [];
  const modes = [];
  let lastMode = game.state.mode;
  for (let i = 0; i < 140 * 120; i += 1) {
    game.update(DT);
    for (const s of game.getShadows()) {
      if (s.state === 'active' && !order.includes(s.def.id)) order.push(s.def.id);
    }
    if (game.state.mode !== lastMode) {
      modes.push([+(i * DT).toFixed(2), game.state.mode]);
      lastMode = game.state.mode;
    }
  }
  check('release order is Gloom, Veil, Slink, Murk', order.join(',') === 'gloom,veil,slink,murk', order.join(','));
  const expected = [[7, 'chase'], [27, 'scatter'], [34, 'chase'], [54, 'scatter'], [59, 'chase'], [79, 'scatter'], [84, 'chase']];
  const waveOk = modes.length === expected.length && expected.every(([t, m], i) => modes[i][1] === m && Math.abs(modes[i][0] - t) < 0.05);
  check('scatter/chase waves at 7/27/34/54/59/79/84s', waveOk, JSON.stringify(modes));
  check('final wave is chase for good', modes[modes.length - 1] && modes[modes.length - 1][1] === 'chase' && modes.length === 7, JSON.stringify(modes[modes.length - 1]));
  check('Night 1 shadow speed is the data value', game.getTuning().shadowSpeed === 6.2);
  check('Night 1 flare lasts 7s', game.getTuning().flareSeconds === 7);
  check('flare floor is 2s from night 12', tuningForNight(12).flareSeconds === 2 && tuningForNight(30).flareSeconds === 2);
  check('wave table is fixed across nights', WAVE_TIMERS[0].seconds === 7 && WAVE_TIMERS[1].seconds === 20 && WAVE_TIMERS[7].seconds === Infinity);
  const gloom = game.getShadows()[0];
  check('shadows moved away from house', Math.abs(gloom.y - 14.5) > 1, `${gloom.x.toFixed(2)},${gloom.y.toFixed(2)}`);
}

// --- 2. Flare: two shadows, 200 then 400, re-entry ----------------------
{
  console.log('\nFlare chain');
  const game = createGame({ saved: { highScore: 0, bestNight: 1 }, godMode: true });
  game.startForTest(1);
  // Give the shadows time to get out of the house.
  settle(game, 10);

  // Walk Nūr to the nearest Great Lantern with a deterministic BFS.
  const maze = game.getMaze();
  let guard = 0;
  while (game.getFlareTime() <= 0 && guard < 120 * 60) {
    guard += 1;
    const tile = planningTile(maze, game.getPlayer());
    const nearestPower = maze.greatLanterns
      .filter((p) => !p.taken)
      .sort((a, b) => (Math.abs(a.x - tile.x) + Math.abs(a.y - tile.y)) - (Math.abs(b.x - tile.x) + Math.abs(b.y - tile.y)))[0];
    if (nearestPower) {
      const dir = bfsFirstDir(maze, tile, (t) => t.x === nearestPower.x && t.y === nearestPower.y);
      if (dir) game.setDirection(dir);
    }
    game.update(DT);
  }
  check('flare started at a Great Lantern', game.getFlareTime() > 0, String(game.getFlareTime().toFixed(2)));
  const scoreBefore = game.state.score;

  // Two shadows touch Nūr in the same flare.
  const p = game.getPlayer();
  game.debugPlaceShadow('gloom', p.x, p.y);
  game.debugPlaceShadow('veil', p.x, p.y);
  game.update(DT);
  const chainScore = game.state.score - scoreBefore;
  check('two turnbacks scored 200 then 400', chainScore === 600 && JSON.stringify(game.stats.turnbacks.slice(-2)) === '[200,400]', `${chainScore} ${JSON.stringify(game.stats.turnbacks.slice(-2))}`);
  check('both shadows became wisps', ['gloom', 'veil'].every((id) => game.getShadows().find((s) => s.def.id === id).state === 'eaten'));

  // Follow them back to the gate.
  const gateSeen = { gloom: false, veil: false };
  const gatePos = { gloom: null, veil: null };
  let returned = false;
  for (let i = 0; i < 120 * 20 && !returned; i += 1) {
    game.update(DT);
    for (const id of ['gloom', 'veil']) {
      const sh = game.getShadows().find((s) => s.def.id === id);
      if (sh.state === 'gatewait') {
        gateSeen[id] = true;
        gatePos[id] = [sh.x, sh.y];
      }
    }
    returned = gateSeen.gloom && gateSeen.veil &&
      game.getShadows().filter((s) => ['gloom', 'veil'].includes(s.def.id)).every((s) => s.state === 'active');
  }
  check('both wisps reached the Shadow Gate', gateSeen.gloom && gateSeen.veil, JSON.stringify(gatePos));
  check('both shadows re-entered play', returned);
  const reentered = ['gloom', 'veil'].map((id) => {
    const s = game.getShadows().find((sh) => sh.def.id === id);
    return `${id}:${s.state}`;
  });
  check('they are active again', reentered.every((r) => r.endsWith('active')), reentered.join(' '));
}

// --- 3. Lantern loss and game over --------------------------------------
{
  console.log('\nLantern loss');
  const game = createGame({ saved: { highScore: 0, bestNight: 1 } });
  game.startForTest(1);
  const spawn = game.getMaze().playerSpawnCentre();
  let lost = 0;
  for (let life = 0; life < LEVELS.startLives; life += 1) {
    // Step to playing if the ready timer is running.
    for (let i = 0; i < 300 && game.state.status !== 'playing'; i += 1) game.update(DT);
    const before = game.state.lives;
    const p = game.getPlayer();
    game.debugPlaceShadow('gloom', p.x, p.y);
    game.update(DT);
    lost += before - game.state.lives;
    check(`lantern ${life + 1} lost on contact`, game.state.lives === before - 1, `${before} -> ${game.state.lives}`);
    check(`death state after lantern ${life + 1}`, game.state.status === 'dying', game.state.status);
    // Let the death animation finish.
    for (let i = 0; i < Math.ceil((LEVELS.deathPause + 0.1) / DT); i += 1) game.update(DT);
    if (game.state.lives > 0) {
      check(`positions reset after lantern ${life + 1}`, game.state.status === 'ready' && game.getPlayer().x === spawn.x && game.getPlayer().y === spawn.y, `${game.state.status} ${game.getPlayer().x},${game.getPlayer().y}`);
      check('shadows returned to the house', game.getShadows().every((s) => s.state === 'house'), game.getShadows().map((s) => s.state).join(','));
    }
  }
  check('three lanterns lost', lost === 3, String(lost));
  check('game over reached', game.state.status === 'gameover', game.state.status);
  check('game over keeps the night reached', game.state.bestNight >= 1);
}

// --- 4. Alleyl tunnel wraps left-right --------------------------------
{
  console.log('\nAlley tunnel');
  const maze = createMaze();
  const a = { x: 0.5, y: 17.5, dirKey: 'left' };
  advanceActor(a, 1, maze, () => true);
  check('tunnel wraps from the left edge to the right', Math.abs(a.x - 27.5) < 1e-9 && Math.abs(a.y - 17.5) < 1e-9, `${a.x},${a.y}`);
  const b = { x: 27.5, y: 17.5, dirKey: 'right' };
  advanceActor(b, 1, maze, () => true);
  check('tunnel wraps from the right edge to the left', Math.abs(b.x - 0.5) < 1e-9, `${b.x},${b.y}`);
  check('gate is not walkable for Nūr', !maze.isLane(maze.gate.x, maze.gate.y));
  check('house interior is not walkable for Nūr', !maze.isLane(maze.house.x + 1, maze.house.y + 1));
}

console.log(failures ? `\n${failures} check(s) failed` : '\nMECHANICS OK');
process.exit(failures ? 1 : 0);
