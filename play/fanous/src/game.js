/**
 * FANOUS game logic. No DOM, no canvas, no clock reads, no randomness.
 * Rendering, sound and input live outside so the same code runs in Node tests.
 */

import { createMaze } from './maze.js';
import { DIRS, OPPOSITE } from './maze.js';
import {
  LEVELS,
  WAVE_TIMERS,
  tuningForNight,
  bonusKindForNight,
  bonusValueForNight,
} from '../data/levels.js';
import { SHADOWS } from '../data/shadows.js';
import { advanceActor, isAtCentre, distanceBetween, glideToward, round6 } from './actor.js';
import {
  chooseChaseDirection,
  chooseFleeDirection,
  chooseWispDirection,
  targetFor,
  tileOf,
} from './targeting.js';

const DATE_PICKUP_RADIUS = 0.42;
const GATE_ARCH = { x: 13.5, y: 12.5 };

function makePlayer(maze) {
  const c = maze.playerSpawnCentre();
  return {
    x: c.x,
    y: c.y,
    dirKey: maze.def.playerStartDir || 'left',
    nextDirKey: null,
    moving: false,
    speed: LEVELS.playerSpeed,
  };
}

function makeShadow(def, index, maze) {
  const slot = maze.houseSlotCentre(def.slot);
  return {
    def,
    index,
    x: slot.x,
    y: slot.y,
    dirKey: 'up',
    state: 'house',
    releaseAt: def.releaseDelay,
    wait: 0,
    pendingReverse: false,
    fleeIndex: 0,
    slot: def.slot,
  };
}

export function createGame(opts = {}) {
  const saved = opts.saved || {};
  const emitTo = typeof opts.onEvent === 'function' ? opts.onEvent : null;

  const state = {
    status: 'title', // title | ready | playing | dying | nightclear | gameover
    paused: false,
    night: 1,
    score: 0,
    lives: LEVELS.startLives,
    highScore: Number(saved.highScore) || 0,
    bestNight: Number(saved.bestNight) || 1,
    datesTotal: 0,
    datesLeft: 0,
    datesCollected: 0,
    flareSeconds: 0,
    extraLanternGiven: false,
    mode: 'scatter',
    bonus: null,
    lastClearedNight: 0,
    godMode: !!opts.godMode,
  };

  const stats = {
    dates: 0,
    greatLanterns: 0,
    turnbacks: [],
    bonuses: [],
    deaths: 0,
    nightClears: 0,
    extraLanterns: 0,
  };

  const events = [];
  let maze = null;
  let player = null;
  let shadows = [];
  let tuning = tuningForNight(1);
  let clock = 0;
  let playTime = 0;
  let waveIndex = 0;
  let waveElapsed = 0;
  let readyTimer = 0;
  let deathTimer = 0;
  let cardTimer = 0;
  let flareTime = 0;
  let flareChain = 0;
  let bonusTimer = 0;
  let nightDates = 0;
  let bonusSpawned = [false, false];

  function emit(type, payload = {}) {
    const ev = { type, ...payload };
    events.push(ev);
    if (emitTo) emitTo(ev);
  }

  function addScore(points) {
    if (!points) return;
    state.score += points;
    if (state.score > state.highScore) state.highScore = state.score;
    if (!state.extraLanternGiven && state.score >= LEVELS.extraLanternAt) {
      state.extraLanternGiven = true;
      state.lives += 1;
      stats.extraLanterns += 1;
      emit('extra', { score: state.score, lives: state.lives });
    }
  }

  function resetRound() {
    player = makePlayer(maze);
    shadows = SHADOWS.map((def, index) => makeShadow(def, index, maze));
    waveIndex = 0;
    waveElapsed = 0;
    playTime = 0;
    flareTime = 0;
    flareChain = 0;
    state.flareSeconds = 0;
    state.mode = WAVE_TIMERS[0].mode;
    state.bonus = null;
    bonusTimer = 0;
  }

  function beginNight(night) {
    state.night = Math.max(1, Math.trunc(night));
    tuning = tuningForNight(state.night);
    maze = createMaze(tuning.mazeId);
    state.datesTotal = maze.totalDates;
    state.datesLeft = maze.totalDates;
    state.datesCollected = 0;
    nightDates = 0;
    bonusSpawned = [false, false];
    state.bestNight = Math.max(state.bestNight, state.night);
    resetRound();
    state.status = 'ready';
    readyTimer = LEVELS.readySeconds;
    emit('night', { night: state.night, tuning });
  }

  function start() {
    state.score = 0;
    state.lives = LEVELS.startLives;
    state.extraLanternGiven = false;
    stats.dates = 0;
    stats.greatLanterns = 0;
    stats.turnbacks = [];
    stats.bonuses = [];
    stats.deaths = 0;
    stats.nightClears = 0;
    stats.extraLanterns = 0;
    beginNight(1);
  }

  function setDirection(dirKey) {
    if (!player || !DIRS[dirKey]) return;
    if (state.status === 'title' || state.status === 'gameover' || state.status === 'nightclear') return;
    const tile = maze.tileAt(player.x, player.y);
    const can = (k) => maze.canMove(tile.x, tile.y, k, 'player');

    if (isAtCentre(player) && can(dirKey)) {
      player.dirKey = dirKey;
      player.nextDirKey = null;
      player.moving = true;
      return;
    }
    player.nextDirKey = dirKey;
    if (OPPOSITE[player.dirKey] === dirKey && can(dirKey)) {
      player.dirKey = dirKey;
      player.nextDirKey = null;
      player.moving = true;
    } else if (!player.moving && can(dirKey)) {
      player.dirKey = dirKey;
      player.nextDirKey = null;
      player.moving = true;
    }
  }

  function playerAtCentre() {
    const tile = maze.tileAt(player.x, player.y);
    if (player.nextDirKey && maze.canMove(tile.x, tile.y, player.nextDirKey, 'player')) {
      player.dirKey = player.nextDirKey;
      player.nextDirKey = null;
    }
    if (!maze.canMove(tile.x, tile.y, player.dirKey, 'player')) {
      player.moving = false;
      return false;
    }
    return true;
  }

  function updatePlayer(dt) {
    if (!player.moving) return;
    advanceActor(player, player.speed * dt, maze, playerAtCentre);

    const tile = maze.tileAt(player.x, player.y);
    const cx = tile.x + 0.5;
    const cy = tile.y + 0.5;
    if (Math.hypot(player.x - cx, player.y - cy) > DATE_PICKUP_RADIUS) return;
    const date = maze.takeDate(tile.x, tile.y);
    if (!date) return;
    state.datesLeft = maze.remainingDates();

    if (date.power) {
      stats.greatLanterns += 1;
      flareTime = tuning.flareSeconds;
      state.flareSeconds = flareTime;
      flareChain = 0;
      for (const s of shadows) if (s.state === 'active') s.pendingReverse = true;
      emit('flare', { seconds: tuning.flareSeconds });
    } else {
      nightDates += 1;
      stats.dates += 1;
      addScore(LEVELS.datePoints);
      emit('date', { points: LEVELS.datePoints, index: stats.dates, nightDates });
      maybeSpawnBonus();
    }
    state.datesCollected = nightDates;
  }

  function maybeSpawnBonus() {
    const thresholds = LEVELS.bonusThresholds;
    for (let i = 0; i < thresholds.length; i += 1) {
      if (bonusSpawned[i] || nightDates < thresholds[i]) continue;
      if (state.bonus) continue; // wait until the forecourt is clear
      const c = maze.bonusCentre();
      bonusSpawned[i] = true;
      state.bonus = {
        kind: bonusKindForNight(state.night),
        value: bonusValueForNight(state.night),
        x: c.x,
        y: c.y,
        timeLeft: LEVELS.bonusDuration,
      };
      bonusTimer = LEVELS.bonusDuration;
      emit('bonus-appear', { kind: state.bonus.kind, value: state.bonus.value });
      return;
    }
  }

  function updateBonus(dt) {
    if (!state.bonus) return;
    bonusTimer = Math.max(0, bonusTimer - dt);
    state.bonus.timeLeft = bonusTimer;
    if (bonusTimer <= 0) {
      state.bonus = null;
      return;
    }
    const d = Math.hypot(player.x - state.bonus.x, player.y - state.bonus.y);
    if (d <= LEVELS.bonusRadius) {
      const value = state.bonus.value;
      const kind = state.bonus.kind;
      state.bonus = null;
      stats.bonuses.push(value);
      addScore(value);
      emit('bonus', { value, kind });
    }
  }

  function updateWave(dt) {
    const wave = WAVE_TIMERS[waveIndex];
    if (!wave || !Number.isFinite(wave.seconds)) {
      state.mode = 'chase';
      return;
    }
    waveElapsed += dt;
    if (waveElapsed < wave.seconds) return;
    waveIndex = Math.min(waveIndex + 1, WAVE_TIMERS.length - 1);
    waveElapsed = 0;
    state.mode = WAVE_TIMERS[waveIndex].mode;
    for (const s of shadows) if (s.state === 'active') s.pendingReverse = true;
    emit('wave', { index: waveIndex, mode: state.mode });
  }

  function updateFlare(dt) {
    if (flareTime <= 0) return;
    flareTime = Math.max(0, flareTime - dt);
    state.flareSeconds = flareTime;
    if (flareTime === 0) flareChain = 0;
  }

  function shadowAtCentre(s) {
    const tile = tileOf(s);
    if (s.pendingReverse) {
      s.pendingReverse = false;
      const reverse = OPPOSITE[s.dirKey];
      if (maze.canMove(tile.x, tile.y, reverse, 'shadow')) {
        s.dirKey = reverse;
        return;
      }
    }
    if (flareTime > 0) {
      const res = chooseFleeDirection(s, maze, player, s.fleeIndex);
      s.fleeIndex = res.nextIndex;
      s.dirKey = res.dirKey;
      return;
    }
    const gloom = shadows[0];
    const target = targetFor(s, { player, gloom, mode: state.mode });
    s.dirKey = chooseChaseDirection(s, maze, target);
  }

  function wispAtCentre(s) {
    const tile = tileOf(s);
    if (maze.isGate(tile.x, tile.y)) {
      s.state = 'gatewait';
      s.wait = LEVELS.respawnPause;
      s.x = GATE_ARCH.x;
      s.y = GATE_ARCH.y;
      s.dirKey = 'up';
      return false;
    }
    s.dirKey = chooseWispDirection(s, maze);
    return true;
  }

  function becomeActive(s) {
    s.state = 'active';
    s.pendingReverse = false;
    s.fleeIndex = 0;
    const tile = tileOf(s);
    const gloom = shadows[0];
    const target = targetFor(s, { player, gloom, mode: state.mode });
    s.dirKey = chooseChaseDirection(s, maze, target);
  }

  function updateShadowMotion(s, dt) {
    if (s.state === 'house') {
      if (playTime >= s.releaseAt) s.state = 'leaving';
      return;
    }
    if (s.state === 'leaving') {
      const speed = tuning.shadowSpeed * 1.35;
      const exit = maze.gateCentre();
      if (Math.abs(s.x - exit.x) > 1e-6) {
        const step = Math.min(Math.abs(exit.x - s.x), speed * dt);
        s.dirKey = exit.x > s.x ? 'right' : 'left';
        s.x += Math.sign(exit.x - s.x) * step;
        return;
      }
      s.dirKey = 'up';
      s.y -= speed * dt;
      if (s.y <= exit.y) {
        s.x = exit.x;
        s.y = exit.y;
        becomeActive(s);
      }
      return;
    }
    if (s.state === 'gatewait') {
      s.wait -= dt;
      if (s.wait <= 0) {
        s.state = 'leaving';
        s.x = GATE_ARCH.x;
        s.y = GATE_ARCH.y;
      }
      return;
    }
    if (s.state === 'eaten') {
      advanceActor(s, LEVELS.eatenSpeed * dt, maze, wispAtCentre);
      return;
    }
    if (s.state !== 'active') return;

    const inTunnel = maze.isTunnel(Math.floor(s.x), Math.floor(s.y));
    let speed = tuning.shadowSpeed;
    if (flareTime > 0) speed *= LEVELS.frightenedSpeedFactor;
    if (inTunnel) speed *= LEVELS.tunnelSpeedFactor;
    advanceActor(s, speed * dt, maze, shadowAtCentre);
  }

  function resolveCollisions() {
    for (const s of shadows) {
      if (s.state !== 'active') continue;
      if (distanceBetween(player, s, maze.width) > LEVELS.caughtRadius) continue;
      if (flareTime > 0) {
        const points = LEVELS.turnbackPoints * 2 ** flareChain;
        flareChain += 1;
        s.state = 'eaten';
        s.pendingReverse = false;
        s.dirKey = OPPOSITE[s.dirKey];
        stats.turnbacks.push(points);
        addScore(points);
        emit('turnback', { points, chain: flareChain, pointsTotal: stats.turnbacks.length });
      } else if (!state.godMode) {
        loseLantern();
        return;
      }
    }
  }

  function loseLantern() {
    state.lives -= 1;
    stats.deaths += 1;
    flareTime = 0;
    state.flareSeconds = 0;
    flareChain = 0;
    state.bonus = null;
    bonusTimer = 0;
    state.status = 'dying';
    deathTimer = LEVELS.deathPause;
    emit('dim', { lives: state.lives });
  }

  function finishDeath() {
    if (state.lives <= 0) {
      state.status = 'gameover';
      state.bestNight = Math.max(state.bestNight, state.night);
      emit('gameover', { score: state.score, night: state.night });
      return;
    }
    resetRound();
    state.status = 'ready';
    readyTimer = LEVELS.restartReadySeconds;
  }

  function checkNightClear() {
    if (state.datesLeft > 0) return;
    state.status = 'nightclear';
    state.lastClearedNight = state.night;
    cardTimer = LEVELS.nightCardSeconds;
    stats.nightClears += 1;
    state.bestNight = Math.max(state.bestNight, state.night);
    emit('clear', { night: state.night, score: state.score });
  }

  function update(dt) {
    if (!(dt > 0)) return;
    if (state.paused) return;
    if (state.status === 'title' || state.status === 'gameover') return;
    clock += dt;

    if (state.status === 'ready') {
      readyTimer = Math.max(0, readyTimer - dt);
      if (readyTimer === 0) state.status = 'playing';
      return;
    }
    if (state.status === 'dying') {
      deathTimer = Math.max(0, deathTimer - dt);
      if (deathTimer === 0) finishDeath();
      return;
    }
    if (state.status === 'nightclear') {
      cardTimer = Math.max(0, cardTimer - dt);
      if (cardTimer === 0) beginNight(state.night + 1);
      return;
    }

    playTime += dt;
    updateWave(dt);
    updateFlare(dt);
    updateBonus(dt);
    for (const s of shadows) updateShadowMotion(s, dt);
    updatePlayer(dt);
    resolveCollisions();
    checkNightClear();
  }

  function snapshot() {
    return {
      status: state.status,
      night: state.night,
      score: state.score,
      lives: state.lives,
      datesLeft: state.datesLeft,
      datesCollected: state.datesCollected,
      mode: state.mode,
      flare: round6(flareTime),
      waveIndex,
      waveElapsed: round6(waveElapsed),
      player: player
        ? [round6(player.x), round6(player.y), player.dirKey, player.nextDirKey, player.moving]
        : null,
      shadows: shadows.map((s) => [
        s.def.id,
        s.state,
        round6(s.x),
        round6(s.y),
        s.dirKey,
        s.pendingReverse,
        s.fleeIndex,
      ]),
      bonus: state.bonus
        ? [state.bonus.kind, round6(state.bonus.timeLeft), round6(state.bonus.x), round6(state.bonus.y)]
        : null,
    };
  }

  function setPaused(paused) {
    state.paused = !!paused;
  }

  function togglePause() {
    if (state.status === 'title' || state.status === 'gameover') return state.paused;
    state.paused = !state.paused;
    return state.paused;
  }

  /** Test/self-check helper: start and skip the ready card. */
  function startForTest(night = 1) {
    start();
    if (night !== 1) beginNight(night);
    state.status = 'playing';
    readyTimer = 0;
    return api;
  }

  const api = {
    state,
    stats,
    events,
    start,
    startForTest,
    setDirection,
    update,
    setPaused,
    togglePause,
    snapshot,
    beginNight,
    get statsLines() {
      return [...events];
    },
    getMaze: () => maze,
    getPlayer: () => player,
    getShadows: () => shadows,
    getTuning: () => tuning,
    getClock: () => clock,
    getFlareTime: () => flareTime,
    getReadyTimer: () => readyTimer,
    getDeathTimer: () => deathTimer,
    getCardTimer: () => cardTimer,
    isPlayerAtCentre: () => !!player && isAtCentre(player),
    playerTile: () => (player ? maze.tileAt(player.x, player.y) : null),
    /** Small nudge used only by the test harness to stand a shadow on Nūr. */
    debugPlaceShadow: (id, x, y) => {
      const s = shadows.find((sh) => sh.def.id === id);
      if (!s) return null;
      s.x = x;
      s.y = y;
      s.state = 'active';
      s.pendingReverse = false;
      return s;
    },
  };

  if (opts.autoStart) start();
  else if (opts.preview) {
    // Title screen: show the real Night 1 courtyard behind the title card.
    beginNight(1);
    state.status = 'title';
    readyTimer = 0;
  }
  return api;
}

export { DIRS, LEVELS, WAVE_TIMERS, SHADOWS };
