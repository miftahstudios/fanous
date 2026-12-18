/**
 * Determinism self-check.
 *
 * The game has no Math.random and no clock reads. This module replays one
 * scripted input sequence twice and compares score, timers and every actor
 * position. It is used by the browser (?check) and by the Node tool.
 */

import { createGame } from './game.js';

export const CHECK_STEPS = 7200; // 60 s at 120 Hz
export const SEGMENT_STEPS = 34;

/** Fixed direction pattern, one press every SEGMENT_STEPS steps. */
const DIRECTION_CYCLE = [
  'left', 'down', 'left', 'up', 'right', 'up', 'left', 'down',
  'right', 'right', 'up', 'left', 'down', 'right', 'down', 'left',
];

export function buildScript(steps = CHECK_STEPS) {
  const plan = [];
  for (let i = 0; i < steps; i += SEGMENT_STEPS) {
    plan.push([i, DIRECTION_CYCLE[Math.floor(i / SEGMENT_STEPS) % DIRECTION_CYCLE.length]]);
  }
  return plan;
}

function runOnce(script) {
  const game = createGame({ saved: { highScore: 0, bestNight: 1 } });
  game.startForTest(1);
  const dt = 1 / 120;
  let cursor = 0;
  for (let step = 0; step < CHECK_STEPS; step += 1) {
    while (cursor < script.length && script[cursor][0] === step) {
      game.setDirection(script[cursor][1]);
      cursor += 1;
    }
    game.update(dt);
  }
  return { snapshot: game.snapshot(), stats: { ...game.stats } };
}

function diffValues(a, b, path = '', out = []) {
  if (a === b) return out;
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > 1e-9) out.push(`${path}: ${a} !== ${b}`);
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      out.push(`${path}: length ${a.length} !== ${b.length}`);
      return out;
    }
    for (let i = 0; i < a.length; i += 1) diffValues(a[i], b[i], `${path}[${i}]`, out);
    return out;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) diffValues(a[k], b[k], path ? `${path}.${k}` : k, out);
    return out;
  }
  out.push(`${path}: ${String(a)} !== ${String(b)}`);
  return out;
}

export function runDeterminismCheck() {
  const script = buildScript();
  const first = runOnce(script);
  const second = runOnce(script);
  const differences = diffValues(first.snapshot, second.snapshot);
  return {
    ok: differences.length === 0,
    steps: CHECK_STEPS,
    inputs: script.length,
    score: first.snapshot.score,
    datesCollected: first.snapshot.datesCollected,
    lives: first.snapshot.lives,
    night: first.snapshot.night,
    result: first.snapshot,
    differences,
  };
}
