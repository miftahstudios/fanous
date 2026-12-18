/** FANOUS — browser entry point. Wires input, saves, sound, canvas and HUD. */

import { createLoop } from '../../shared/loop.js';
import { attachInput } from '../../shared/input.js';
import { createSaves } from '../../shared/saves.js';
import { createAudio } from '../../shared/audio.js';
import { createGame } from './game.js';
import { createRenderer } from './render.js';
import { createFanousSfx } from './sfx.js';

const stage = document.getElementById('stage');
const canvas = document.getElementById('board');
const overlay = document.getElementById('overlay');
const scoreEl = document.getElementById('score');
const highEl = document.getElementById('high');
const nightEl = document.getElementById('night');
const livesEl = document.getElementById('lives');
const pauseBtn = document.getElementById('pause');
const muteBtn = document.getElementById('mute');
const checkEl = document.getElementById('check-result');

const saves = createSaves('fanous');
const stored = saves.all();
const audio = createAudio({ muted: !!stored.muted });
const sfx = createFanousSfx(audio);
const renderer = createRenderer(canvas, stage);

let ignoreTap = false;
let lastMaze = null;
let overlayKey = '';
let livesShown = -1;
let scoreShown = -1;
let highShown = -1;
let nightShown = -1;

const lanternIcon = `<svg class="lantern" viewBox="0 0 14 20" aria-hidden="true">
  <path d="M7 1.5v2.2M4.4 4.5h5.2l1.1 10.2H3.3z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M7 7.2c1.4 1 1.6 3.3 0 4.4-1.6-1.1-1.4-3.4 0-4.4z" fill="currentColor" opacity=".85"/>
</svg>`;

const game = createGame({
  preview: true,
  saved: { highScore: stored.highScore || 0, bestNight: stored.bestNight || 1 },
  onEvent: (ev) => {
    sfx.handle(ev);
    if (ev.type === 'clear' || ev.type === 'gameover') persist();
  },
});

function persist() {
  saves.patch({
    highScore: game.state.highScore,
    bestNight: game.state.bestNight,
    muted: audio.isMuted(),
  });
}

function applyMute() {
  const muted = audio.isMuted();
  muteBtn.textContent = muted ? '✕' : '♪';
  muteBtn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  muteBtn.classList.toggle('is-off', muted);
}

function applyPause() {
  pauseBtn.textContent = game.state.paused ? '▶' : '❚❚';
  pauseBtn.setAttribute('aria-label', game.state.paused ? 'Resume' : 'Pause');
  pauseBtn.classList.toggle('is-on', game.state.paused);
  updateOverlay(true);
}

function toggleMute() {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  saves.set('muted', audio.isMuted());
  applyMute();
}

function togglePause() {
  if (game.state.status === 'title' || game.state.status === 'gameover') return;
  audio.unlock();
  game.togglePause();
  applyPause();
}

function startRun(fromPointer = false) {
  game.start();
  sfx.reset();
  // Only a pointer that starts the run should have its trailing tap ignored.
  ignoreTap = fromPointer;
  updateOverlay(true);
}

function showNightSkip() {
  if (game.state.status !== 'nightclear') return;
  game.beginNight(game.state.night + 1);
  updateOverlay(true);
}

function onTap({ x, y }) {
  if (ignoreTap) {
    ignoreTap = false;
    return;
  }
  if (game.state.paused) return;
  if (game.state.status === 'nightclear') {
    showNightSkip();
    return;
  }
  if (game.state.status !== 'playing' && game.state.status !== 'ready') return;
  const p = game.getPlayer();
  const maze = game.getMaze();
  if (!p || !maze) return;
  const dx = x - p.x / maze.width;
  const dy = y - p.y / maze.height;
  if (Math.abs(dx) < 0.012 && Math.abs(dy) < 0.012) return;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  game.setDirection(dir);
}

attachInput({
  target: stage,
  tapArea: canvas,
  onDirection: (dir) => {
    ignoreTap = false;
    if (game.state.status === 'title' || game.state.status === 'gameover') return;
    game.setDirection(dir);
  },
  onTap,
  onPause: togglePause,
  onMute: toggleMute,
  onGesture: (event) => {
    audio.unlock();
    if (game.state.status === 'title' || game.state.status === 'gameover') {
      startRun(!!(event && event.type && event.type.startsWith('pointer')));
    }
  },
});

pauseBtn.addEventListener('click', togglePause);
muteBtn.addEventListener('click', toggleMute);

function updateHud() {
  if (scoreShown !== game.state.score) {
    scoreEl.textContent = game.state.score.toLocaleString('en-US');
    scoreShown = game.state.score;
  }
  if (highShown !== game.state.highScore) {
    highEl.textContent = game.state.highScore.toLocaleString('en-US');
    highShown = game.state.highScore;
  }
  if (nightShown !== game.state.night) {
    nightEl.textContent = String(game.state.night);
    nightShown = game.state.night;
  }
  if (livesShown !== game.state.lives) {
    livesShown = game.state.lives;
    const count = Math.max(0, game.state.lives);
    livesEl.innerHTML = Array.from({ length: count }, () => lanternIcon).join('');
    livesEl.setAttribute('aria-label', `${count} lanterns`);
  }
}

function card(inner, variant = '') {
  overlay.className = `overlay ${variant}`;
  overlay.innerHTML = `<div class="card">${inner}</div>`;
  overlay.hidden = false;
}

function updateOverlay(force = false) {
  const s = game.state;
  const key = `${s.status}|${s.paused}|${s.night}|${s.lastClearedNight}`;
  if (!force && key === overlayKey) return;
  overlayKey = key;

  if (s.paused && s.status !== 'title' && s.status !== 'gameover') {
    card('<p class="eyebrow">A MOMENT OF REST</p><h2>Paused</h2><p class="hint">Press P or the pause button to continue.</p>', 'veil');
    return;
  }

  if (s.status === 'title') {
    overlay.className = 'overlay title';
    overlay.hidden = false;
    overlay.innerHTML = `
      <div class="title-inner">
        <p class="eyebrow">SOUK COURTYARD · BEFORE MAGHRIB</p>
        <h1>FANOUS</h1>
        <p class="subtitle">THE LANTERN MAZE</p>
        <p class="blurb">Nūr, a small lantern, must gather every iftar date while four Shadows try to snuff its light. Light turns them back. Nothing is eaten but the dates.</p>
        <p class="controls-copy">Arrow keys or WASD · swipe the courtyard · tap a lane ahead</p>
        <p class="controls-copy dim">P pause · M mute</p>
        <p class="cta">Tap or press a key</p>
        <p class="record">High score ${s.highScore.toLocaleString('en-US')} · Best night ${s.bestNight}</p>
      </div>`;
    return;
  }

  if (s.status === 'ready') {
    card(`<p class="eyebrow">NIGHT ${s.night}</p><h2>Gather the dates</h2><p class="hint">Every date for the iftar table.</p>`, 'veil');
    return;
  }

  if (s.status === 'nightclear') {
    card(
      `<p class="eyebrow">MAGHRIB</p><h2>The table is set — Night ${s.lastClearedNight} cleared.</h2><p class="hint">Night ${s.lastClearedNight + 1} begins…</p>`,
      'card-clear',
    );
    return;
  }

  if (s.status === 'gameover') {
    card(
      `<p class="eyebrow">THE LANTERNS ARE OUT</p>
       <h2>Night ${s.night}</h2>
       <dl class="scoreboard">
         <div><dt>Score</dt><dd>${s.score.toLocaleString('en-US')}</dd></div>
         <div><dt>Night reached</dt><dd>${s.night}</dd></div>
         <div><dt>High score</dt><dd>${s.highScore.toLocaleString('en-US')}</dd></div>
         <div><dt>Best night</dt><dd>${s.bestNight}</dd></div>
       </dl>
       <p class="cta">Tap to begin again</p>`,
      'veil',
    );
    return;
  }

  overlay.hidden = true;
  overlay.innerHTML = '';
}

function syncMaze() {
  const maze = game.getMaze();
  if (maze && maze !== lastMaze) {
    lastMaze = maze;
    renderer.setMaze(maze);
  }
}

function onResize() {
  renderer.layout();
}

if (window.ResizeObserver) {
  const ro = new ResizeObserver(() => onResize());
  ro.observe(stage);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state.status === 'playing' && !game.state.paused) {
    game.setPaused(true);
    applyPause();
  }
});

renderer.layout();
syncMaze();
applyMute();
applyPause();
updateHud();
updateOverlay(true);

const loop = createLoop({
  step: 1 / 120,
  update: (dt) => game.update(dt),
  render: () => {
    syncMaze();
    renderer.draw(game);
    updateHud();
    updateOverlay();
  },
});
loop.start();

// Optional browser determinism report: open index.html?check
if (location.search.includes('check')) {
  import('./determinism.js').then(({ runDeterminismCheck }) => {
    const result = runDeterminismCheck();
    console.log('[FANOUS determinism]', result);
    if (checkEl) {
      checkEl.hidden = false;
      checkEl.textContent = result.ok
        ? `Determinism OK — ${result.steps} steps, ${result.inputs} inputs, score ${result.score}, ${result.lives} lanterns left.`
        : `Determinism FAILED — ${result.differences.join('; ')}`;
    }
  });
}

window.__fanous = { game, renderer, audio, sfx, loop };
