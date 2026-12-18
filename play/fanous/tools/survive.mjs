/**
 * Fair-maze check: a careful bot plays Night 1 with the Shadows live.
 * It only goes where it can arrive before any Shadow. Proves the night can be won.
 * Run: node play/fanous/tools/survive.mjs [night]
 */
import { createGame } from '../src/game.js';
import { DIR_ORDER, OPPOSITE, key } from '../src/maze.js';
import { planningTile } from './bot.mjs';

const night = Number(process.argv[2]) || 1;

function field(maze, starts) {
  const dist = new Map();
  const queue = [];
  for (const s of starts) { const k = key(s.x, s.y); if (!dist.has(k)) { dist.set(k, 0); queue.push(s); } }
  for (let h = 0; h < queue.length; h += 1) {
    const c = queue[h];
    for (const d of DIR_ORDER) {
      const n = maze.neighbour(c.x, c.y, d);
      const k = key(n.x, n.y);
      if (dist.has(k) || !maze.isLane(n.x, n.y)) continue;
      dist.set(k, dist.get(key(c.x, c.y)) + 1);
      queue.push(n);
    }
  }
  return dist;
}

function run(margin) {
  const game = createGame();
  game.startForTest(night);
  let steps = 0;
  while (game.stats.nightClears < 1 && game.state.status !== 'gameover' && steps < 120 * 600) {
    if (game.state.status === 'playing') {
      const maze = game.getMaze();
      const p = game.getPlayer();
      const from = planningTile(maze, p);
      const flare = game.getFlareTime();
      const threats = game.getShadows().filter((s) => s.state === 'active' || s.state === 'leaving')
        .map((s) => ({ x: Math.floor(s.x), y: Math.max(Math.floor(s.y), 0) }))
        .map((t) => (maze.isLane(t.x, t.y) ? t : { x: 13, y: 11 }));
      const danger = flare > 1.2 ? new Map() : field(maze, threats);
      const at = (x, y) => danger.get(key(x, y)) ?? 99;
      const best = { score: -Infinity, dir: null };
      for (const first of DIR_ORDER) {
        const n0 = maze.neighbour(from.x, from.y, first);
        if (!maze.isLane(n0.x, n0.y)) continue;
        const seen = new Set([key(from.x, from.y), key(n0.x, n0.y)]);
        const queue = [{ ...n0, d: 1 }];
        let room = 0;
        let food = 0;
        for (let h = 0; h < queue.length; h += 1) {
          const c = queue[h];
          if (at(c.x, c.y) <= c.d + margin) continue;
          room += 1;
          const item = maze.dateAt(c.x, c.y);
          if (item && !item.taken && !food) food = 1 / c.d;
          for (const d of DIR_ORDER) {
            const n = maze.neighbour(c.x, c.y, d);
            const k = key(n.x, n.y);
            if (seen.has(k) || !maze.isLane(n.x, n.y)) continue;
            seen.add(k);
            queue.push({ ...n, d: c.d + 1 });
          }
        }
        const score = (room > 14 ? 1000 : room * 10) + food * 400 - (OPPOSITE[p.dirKey] === first ? 4 : 0);
        if (score > best.score) { best.score = score; best.dir = first; }
      }
      if (best.dir) game.setDirection(best.dir);
    }
    game.update(1 / 120);
    steps += 1;
  }
  return { margin, won: game.stats.nightClears > 0, lost: game.stats.deaths, left: game.state.datesLeft, seconds: Math.round(steps / 120), score: game.state.score };
}

const runs = [1, 2, 3, 4, 5].map(run);
for (const r of runs) console.log(`  margin ${r.margin}: ${r.won ? 'cleared' : 'lost'}, lanterns lost ${r.lost}, dates left ${r.left}, ${r.seconds}s, score ${r.score}`);
const ok = runs.some((r) => r.won);
console.log(ok ? `\nNIGHT ${night} CAN BE WON` : `\nNo bot cleared night ${night}`);
process.exit(ok ? 0 : 1);
