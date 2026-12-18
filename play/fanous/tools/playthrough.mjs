/**
 * Scripted bot run: gather every date on Night 1, check the clear card,
 * and check that Night 2 starts with fresh dates.
 *
 * The bot is deterministic (BFS to the nearest date). Shadow contact is
 * disabled for this run so the check measures the maze/clear/score rules.
 * Run: node play/fanous/tools/playthrough.mjs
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

let steps = 0;
let target = null;
const maxSteps = 120 * 240; // 240 s of game time
while (game.state.status === 'playing' && steps < maxSteps) {
  const mazeNow = game.getMaze();
  const tile = planningTile(mazeNow, game.getPlayer());
  if (!target || mazeNow.dateAt(target.x, target.y).taken) target = nearestDateTile(mazeNow, tile);
  if (target) {
    const dir = bfsFirstDir(mazeNow, tile, (t) => t.x === target.x && t.y === target.y);
    if (dir) game.setDirection(dir);
  }
  game.update(DT);
  steps += 1;
}
const s1 = game.snapshot();
const bonusEvents = game.events.filter((e) => e.type === 'bonus-appear');
const bonusPoints = game.stats.bonuses.reduce((a, b) => a + b, 0);
const turnbackPoints = game.stats.turnbacks.reduce((a, b) => a + b, 0);
const datePoints = game.stats.dates * LEVELS.datePoints;
const expectedScore = datePoints + turnbackPoints + bonusPoints;

console.log('Night 1 run');
console.log(`  time ${(steps * DT).toFixed(1)}s, dates ${game.stats.dates}/${game.getMaze().totalDates - 4}, great lanterns ${game.stats.greatLanterns}`);
console.log(`  score ${s1.score} = dates ${datePoints} + turnbacks ${turnbackPoints} + bonuses ${bonusPoints}`);
console.log(`  bonus spawns ${JSON.stringify(bonusEvents.map((b) => [b.kind, b.value]))}`);
console.log(`  turnbacks ${JSON.stringify(game.stats.turnbacks)}`);
check('all dates gathered', s1.datesLeft === 0, `datesLeft ${s1.datesLeft}`);
check('status is nightclear', s1.status === 'nightclear', s1.status);
check('score matches the scoring table', s1.score === expectedScore, `${s1.score} vs ${expectedScore}`);
check('two bonus gifts appeared', bonusEvents.length === 2, String(bonusEvents.length));
check('bonus is the Night 1 honey pot', bonusEvents.every((b) => b.kind === 'honey' && b.value === 100));
check('four Great Lanterns', game.getMaze().greatLanterns.length === 4, `${game.getMaze().totalDates}`);
check('lanterns not lost in safe run', s1.lives === LEVELS.startLives, String(s1.lives));

// Card is visible, then Night 2 starts.
check('clear card shows night 1', game.state.lastClearedNight === 1, String(game.state.lastClearedNight));
const fromClear = game.snapshot();
for (let i = 0; i < Math.ceil((LEVELS.nightCardSeconds + 0.2) / DT); i += 1) game.update(DT);
const s2 = game.snapshot();
check('moved from nightclear to Night 2', s2.night === 2 && s2.status === 'ready', `${s2.night}/${s2.status}`);
check('dates reset on Night 2', s2.datesLeft === game.getMaze().totalDates, String(s2.datesLeft));
check('score kept across nights', s2.score === fromClear.score, `${s2.score} vs ${fromClear.score}`);
check('lanterns kept across nights', s2.lives === fromClear.lives);

// Ready card runs out and Night 2 plays.
for (let i = 0; i < Math.ceil((LEVELS.readySeconds + 0.1) / DT); i += 1) game.update(DT);
check('Night 2 starts playing', game.snapshot().status === 'playing', game.snapshot().status);

console.log(failures ? `\n${failures} check(s) failed` : '\nPLAYTHROUGH OK');
process.exit(failures ? 1 : 0);
