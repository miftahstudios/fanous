/**
 * Multi-night progression: clear four nights with the deterministic bot and
 * confirm the 10,000-point extra lantern.
 * Run: node play/fanous/tools/progression.mjs
 */

import { createGame } from '../src/game.js';
import { LEVELS } from '../data/levels.js';
import { bfsFirstDir, nearestDateTile, planningTile } from './bot.mjs';

const DT = 1 / 120;
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const game = createGame({ saved: { highScore: 0, bestNight: 1 }, godMode: true });
game.startForTest(1);
let target = null;
let extraSeen = false;
let scoreAtExtra = null;
let livesAtExtra = null;
const maxSteps = 120 * 420;
let steps = 0;

while (steps < maxSteps && game.state.night <= 4) {
  const status = game.state.status;
  if (status === 'playing') {
    const maze = game.getMaze();
    const tile = planningTile(maze, game.getPlayer());
    if (!target || maze.dateAt(target.x, target.y).taken) target = nearestDateTile(maze, tile);
    if (target) {
      const dir = bfsFirstDir(maze, tile, (t) => t.x === target.x && t.y === target.y);
      if (dir) game.setDirection(dir);
    }
  }
  const before = game.stats.extraLanterns;
  game.update(DT);
  if (before === 0 && game.stats.extraLanterns === 1 && !extraSeen) {
    extraSeen = true;
    scoreAtExtra = game.state.score;
    livesAtExtra = game.state.lives;
  }
  steps += 1;
  if (game.state.status === 'gameover') break;
}

console.log(`reached night ${game.state.night}, score ${game.state.score}, lives ${game.state.lives}, clears ${game.stats.nightClears}`);
check('four nights cleared', game.stats.nightClears >= 4, String(game.stats.nightClears));
check('extra lantern given once', game.stats.extraLanterns === 1, String(game.stats.extraLanterns));
check('extra lantern arrives at 10,000 points', extraSeen && scoreAtExtra >= LEVELS.extraLanternAt, String(scoreAtExtra));
check('lives rose above the start value', extraSeen && livesAtExtra === LEVELS.startLives + 1, `${livesAtExtra}`);
check('best night advanced to 4', game.state.bestNight >= 4, String(game.state.bestNight));

console.log(failures ? `\n${failures} check(s) failed` : '\nPROGRESSION OK');
process.exit(failures ? 1 : 0);
