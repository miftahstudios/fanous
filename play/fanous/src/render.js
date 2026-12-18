/**
 * Canvas renderer: the courtyard, dates, fountain, Nūr and the Shadows.
 * Everything is drawn in code; there are no image files.
 * Animation uses the game clock, never Date.now or Math.random.
 */

import { DIRS } from './maze.js';

export const TILE = 24;
export const BOARD_W = 28 * TILE;
export const BOARD_H = 31 * TILE;

const C = {
  wall: '#173a3c',
  wallEdge: '#42756b',
  floor: '#08191c',
  gold: '#e9b75c',
  goldDim: 'rgba(233,183,92,0.45)',
  date: '#ffc76b',
  dateCore: '#ffe7b1',
  gate: '#f3c46c',
  water: '#0d3a44',
};

function hash2(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return (h ^ (h >> 16)) >>> 0;
}

function makeGlowSprite(rgb, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${rgb},0.75)`);
  grad.addColorStop(0.28, `rgba(${rgb},0.32)`);
  grad.addColorStop(0.6, `rgba(${rgb},0.09)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

function ellipse(g, x, y, rx, ry) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

export function createRenderer(canvas, stage) {
  const ctx = canvas.getContext('2d');
  let pxScale = 1;
  let maze = null;
  let bake = null;
  let bakeScale = 0;
  let dateSprite = null;
  let glowWarm = null;
  let glowPale = null;
  let clock = 0;

  function layout() {
    const rect = stage.getBoundingClientRect();
    const hud = document.querySelector('.hud');
    const controls = document.querySelector('.controls');
    // Held sideways, the HUD and buttons sit beside the board (same query as styles.css).
    const beside = window.matchMedia('(max-height: 480px) and (orientation: landscape)').matches;
    const chrome = beside ? 16 : (hud ? hud.offsetHeight : 0) + (controls ? controls.offsetHeight : 0) + 34;
    const availW = Math.max(120, rect.width - 8);
    const availH = Math.max(160, Math.min(window.innerHeight - chrome, 860));
    const scale = Math.min(availW / BOARD_W, availH / BOARD_H, 1.35);
    const cssW = Math.max(120, Math.floor(BOARD_W * scale));
    const cssH = Math.max(160, Math.floor(BOARD_H * scale));
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    // Keep the HUD and the control bar aligned with the board edges.
    if (hud) hud.style.width = beside ? '' : `${cssW}px`;
    if (controls) controls.style.width = beside ? '' : `${cssW}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    pxScale = (cssW / BOARD_W) * dpr;
    const bw = Math.round(BOARD_W * pxScale);
    const bh = Math.round(BOARD_H * pxScale);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
      bakeScale = 0; // force a re-bake at the new density
    }
    ctx.setTransform(pxScale, 0, 0, pxScale, 0, 0);
    if (maze && bakeScale !== pxScale) buildBake();
  }

  function buildDateSprite() {
    const c = document.createElement('canvas');
    const size = TILE;
    c.width = Math.round(size * pxScale);
    c.height = Math.round(size * pxScale);
    const g = c.getContext('2d');
    g.setTransform(pxScale, 0, 0, pxScale, 0, 0);
    const cx = size / 2;
    const cy = size / 2;
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
    grad.addColorStop(0, 'rgba(255,196,96,0.42)');
    grad.addColorStop(0.45, 'rgba(255,170,70,0.12)');
    grad.addColorStop(1, 'rgba(255,170,70,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    g.beginPath();
    g.ellipse(cx, cy, 3.4, 2.5, 0, 0, Math.PI * 2);
    g.fillStyle = C.date;
    g.fill();
    g.beginPath();
    g.ellipse(cx - 0.7, cy - 0.7, 1.4, 1, -0.4, 0, Math.PI * 2);
    g.fillStyle = C.dateCore;
    g.fill();
    dateSprite = c;
  }

  function buildBake() {
    const c = document.createElement('canvas');
    c.width = Math.round(BOARD_W * pxScale);
    c.height = Math.round(BOARD_H * pxScale);
    const g = c.getContext('2d');
    g.setTransform(pxScale, 0, 0, pxScale, 0, 0);
    bakeScale = pxScale;

    // Night courtyard ground
    const bg = g.createRadialGradient(BOARD_W / 2, BOARD_H * 0.44, 30, BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.8);
    bg.addColorStop(0, '#0d292b');
    bg.addColorStop(0.55, '#081b1e');
    bg.addColorStop(1, '#030d0f');
    g.fillStyle = bg;
    g.fillRect(0, 0, BOARD_W, BOARD_H);

    // Lane paving
    for (let y = 0; y < maze.height; y += 1) {
      for (let x = 0; x < maze.width; x += 1) {
        if (maze.isWall(x, y)) continue;
        const px = x * TILE;
        const py = y * TILE;
        g.fillStyle = (x + y) % 2 === 0 ? '#0a1e21' : '#091c1f';
        g.fillRect(px, py, TILE, TILE);
      }
    }
    g.strokeStyle = 'rgba(120,170,155,0.055)';
    g.lineWidth = 1;
    for (let y = 0; y <= maze.height; y += 1) {
      g.beginPath();
      g.moveTo(0, y * TILE + 0.5);
      g.lineTo(BOARD_W, y * TILE + 0.5);
      g.stroke();
    }
    for (let x = 0; x <= maze.width; x += 1) {
      g.beginPath();
      g.moveTo(x * TILE + 0.5, 0);
      g.lineTo(x * TILE + 0.5, BOARD_H);
      g.stroke();
    }

    // Stone mass
    for (let y = 0; y < maze.height; y += 1) {
      for (let x = 0; x < maze.width; x += 1) {
        if (!maze.isWall(x, y)) continue;
        const px = x * TILE;
        const py = y * TILE;
        const tone = hash2(x, y) % 5;
        g.fillStyle = tone === 0 ? '#183d3f' : tone === 1 ? '#16383a' : C.wall;
        g.fillRect(px, py, TILE, TILE);

        // brick joints
        g.strokeStyle = 'rgba(2,10,10,0.28)';
        g.lineWidth = 1;
        if (maze.isWall(x, y + 1)) {
          g.beginPath();
          g.moveTo(px, py + TILE - 0.5);
          g.lineTo(px + TILE, py + TILE - 0.5);
          g.stroke();
        }
        const joint = y % 2 === 0 ? TILE * 0.32 : TILE * 0.68;
        g.beginPath();
        g.moveTo(px + joint + 0.5, py);
        g.lineTo(px + joint + 0.5, py + TILE);
        g.stroke();
      }
    }

    // Trim on every wall face that meets a lane
    const sides = [
      { dx: 0, dy: -1, x0: 0, y0: 0, x1: TILE, y1: 0 },
      { dx: 1, dy: 0, x0: TILE, y0: 0, x1: TILE, y1: TILE },
      { dx: 0, dy: 1, x0: 0, y0: TILE, x1: TILE, y1: TILE },
      { dx: -1, dy: 0, x0: 0, y0: 0, x1: 0, y1: TILE },
    ];
    for (let y = 0; y < maze.height; y += 1) {
      for (let x = 0; x < maze.width; x += 1) {
        if (!maze.isWall(x, y)) continue;
        const px = x * TILE;
        const py = y * TILE;
        for (const s of sides) {
          const nx = x + s.dx;
          const ny = y + s.dy;
          const outside = nx < 0 || ny < 0 || nx >= maze.width || ny >= maze.height;
          if (outside) continue;
          if (maze.isWall(nx, ny)) continue;
          g.strokeStyle = C.wallEdge;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(px + s.x0, py + s.y0);
          g.lineTo(px + s.x1, py + s.y1);
          g.stroke();
          g.strokeStyle = 'rgba(3,14,15,0.55)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(px + s.x0 + s.dx * 2, py + s.y0 + s.dy * 2);
          g.lineTo(px + s.x1 + s.dx * 2, py + s.y1 + s.dy * 2);
          g.stroke();
        }

        // Little arch niches along the top of corridors
        if (y + 1 < maze.height && !maze.isWall(x, y + 1) && !maze.isGate(x, y + 1) && x % 2 === 0) {
          const acx = px + TILE / 2;
          const acy = py + TILE - 2;
          g.strokeStyle = 'rgba(150,198,180,0.2)';
          g.lineWidth = 1.3;
          g.beginPath();
          g.arc(acx, acy, 6.2, Math.PI, 0);
          g.stroke();
          g.beginPath();
          g.moveTo(acx - 6.2, acy);
          g.lineTo(acx + 6.2, acy);
          g.stroke();
          g.fillStyle = 'rgba(150,198,180,0.22)';
          g.fillRect(acx - 0.9, acy - 8.2, 1.8, 2.4);
        }
      }
    }

    // A few deterministic wear speckles on the stone
    for (let i = 0; i < 420; i += 1) {
      const sx = hash2(i, 7) % BOARD_W;
      const sy = hash2(i, 13) % BOARD_H;
      const tx = Math.floor(sx / TILE);
      const ty = Math.floor(sy / TILE);
      if (!maze.isWall(tx, ty)) continue;
      g.fillStyle = i % 3 === 0 ? 'rgba(190,220,205,0.05)' : 'rgba(0,0,0,0.08)';
      g.fillRect(sx, sy, 1.6, 1.2);
    }

    // Shadow house: a quiet stone basin platform
    g.fillStyle = '#0b2224';
    for (let y = maze.house.y; y < maze.house.y + maze.house.h; y += 1) {
      for (let x = maze.house.x; x < maze.house.x + maze.house.w; x += 1) {
        g.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
    g.strokeStyle = 'rgba(233,183,92,0.14)';
    g.lineWidth = 1;
    g.strokeRect(maze.house.x * TILE + 1, maze.house.y * TILE + 1, maze.house.w * TILE - 2, maze.house.h * TILE - 2);

    // Gate arch opening
    const gx = maze.gate.x * TILE;
    const gy = maze.gate.y * TILE;
    const gw = maze.gate.w * TILE;
    const gh = maze.gate.h * TILE;
    g.save();
    g.beginPath();
    g.moveTo(gx + 2, gy + gh);
    g.lineTo(gx + 2, gy + gh * 0.5);
    g.quadraticCurveTo(gx + gw / 2, gy - 3, gx + gw - 2, gy + gh * 0.5);
    g.lineTo(gx + gw - 2, gy + gh);
    g.closePath();
    g.fillStyle = '#040f10';
    g.fill();
    g.strokeStyle = 'rgba(233,183,92,0.55)';
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = 'rgba(233,183,92,0.32)';
    g.lineWidth = 2;
    for (let i = 1; i <= 4; i += 1) {
      const bx = gx + (gw * i) / 5;
      g.beginPath();
      g.moveTo(bx, gy + 5);
      g.lineTo(bx, gy + gh - 1);
      g.stroke();
    }
    g.restore();

    // Tunnel mouths
    for (const side of [0, 1]) {
      const mx = side === 0 ? 0 : BOARD_W;
      const dir = side === 0 ? 1 : -1;
      const grad = g.createLinearGradient(mx, 0, mx + 26 * dir, 0);
      grad.addColorStop(0, 'rgba(2,9,10,0.9)');
      grad.addColorStop(1, 'rgba(2,9,10,0)');
      g.fillStyle = grad;
      g.fillRect(side === 0 ? 0 : BOARD_W - 26, maze.tunnelRow * TILE, 26, TILE);
    }

    // Board frame
    g.strokeStyle = 'rgba(90,140,128,0.28)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, BOARD_W - 2, BOARD_H - 2);

    bake = c;
  }

  function setMaze(nextMaze) {
    maze = nextMaze;
    buildDateSprite();
    buildBake();
  }

  function drawGlow(sprite, x, y, radius, alpha) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawGatePulse(t) {
    if (!maze) return;
    const cx = (maze.gate.x + maze.gate.w / 2) * TILE;
    const cy = maze.gate.y * TILE;
    const pulse = 0.16 + 0.06 * Math.sin(t * 1.7);
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 54);
    grad.addColorStop(0, `rgba(255,196,96,${pulse})`);
    grad.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 56, cy - 56, 112, 112);
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawFountainBack(t) {
    if (!maze) return;
    const fx = maze.fountain.x * TILE;
    const fy = maze.fountain.y * TILE;
    const rx = maze.fountain.rx * TILE;
    const ry = maze.fountain.ry * TILE;

    // Octagonal platform
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      const px = fx + Math.cos(a) * rx * 1.05;
      const py = fy + Math.sin(a) * ry * 1.08;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#123032';
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,183,92,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Water
    const water = ctx.createRadialGradient(fx, fy - 6, 4, fx, fy, rx * 0.9);
    water.addColorStop(0, '#1d6670');
    water.addColorStop(0.6, C.water);
    water.addColorStop(1, '#08232a');
    ellipse(ctx, fx, fy, rx * 0.86, ry * 0.8);
    ctx.fillStyle = water;
    ctx.fill();

    // Ripples
    for (let i = 0; i < 3; i += 1) {
      const phase = t * 0.9 + i * 1.4;
      const rr = 0.35 + 0.18 * i + 0.05 * Math.sin(phase);
      ellipse(ctx, fx, fy, rx * rr, ry * rr * 0.86);
      ctx.strokeStyle = `rgba(150,220,220,${0.13 + 0.05 * Math.sin(phase + 1)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Spout and falling water
    const spoutY = fy - ry * 0.35;
    ellipse(ctx, fx, spoutY, 7, 4);
    ctx.fillStyle = '#1b4c52';
    ctx.fill();
    ctx.strokeStyle = 'rgba(233,183,92,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,225,225,0.35)';
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(fx, spoutY - 2);
      ctx.quadraticCurveTo(fx + side * 12, spoutY - 14, fx + side * 22, fy - 2);
      ctx.stroke();
    }
    ellipse(ctx, fx, fy - 4, 12, 6);
    ctx.fillStyle = 'rgba(120,200,205,0.18)';
    ctx.fill();
  }

  function drawFountainRim() {
    if (!maze) return;
    const fx = maze.fountain.x * TILE;
    const fy = maze.fountain.y * TILE;
    const rx = maze.fountain.rx * TILE;
    const ry = maze.fountain.ry * TILE;
    ctx.beginPath();
    ctx.ellipse(fx, fy, rx * 0.9, ry * 0.86, 0, 0, Math.PI);
    ctx.strokeStyle = 'rgba(233,183,92,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(fx, fy + 1.5, rx * 0.78, ry * 0.7, 0, 0, Math.PI);
    ctx.strokeStyle = 'rgba(8,22,24,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawDates() {
    if (!dateSprite || !maze) return;
    const pulse = 0.94 + 0.06 * Math.sin(clock * 2.6);
    for (const d of maze.dates) {
      if (d.taken || d.power) continue;
      const x = (d.x + 0.5) * TILE;
      const y = (d.y + 0.5) * TILE;
      const size = TILE * (0.9 + 0.1 * pulse);
      ctx.drawImage(dateSprite, x - size / 2, y - size / 2, size, size);
    }
  }

  function drawLanternFrame(g, w, h, alpha = 1) {
    g.globalAlpha = alpha;
    g.strokeStyle = C.gold;
    g.lineWidth = 1.4;
    roundRect(g, -w / 2, -h / 2, w, h, 3);
    g.stroke();
    g.beginPath();
    g.moveTo(-w / 2 - 2, -h / 2 + 1);
    g.lineTo(w / 2 + 2, -h / 2 + 1);
    g.stroke();
    g.beginPath();
    g.moveTo(-w / 2 - 1.5, h / 2 - 1);
    g.lineTo(w / 2 + 1.5, h / 2 - 1);
    g.stroke();
    g.globalAlpha = 1;
  }

  function drawGreatLanterns(t) {
    if (!maze) return;
    for (let i = 0; i < maze.greatLanterns.length; i += 1) {
      const p = maze.greatLanterns[i];
      if (p.taken) continue;
      const x = (p.x + 0.5) * TILE;
      const y = (p.y + 0.5) * TILE;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7);
      drawGlow(glowWarm, x, y, 25 + pulse * 7, 0.5 + pulse * 0.2);
      ctx.save();
      // gold ring marks a Great Lantern as more than a date
      ctx.beginPath();
      ctx.arc(x, y, 12 + pulse * 2, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(233,183,92,${0.18 + pulse * 0.2})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(x, y + Math.sin(t * 2 + i) * 1.2);
      ctx.scale(0.94 + pulse * 0.1, 0.94 + pulse * 0.1);
      // hook
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, -11, 2.6, Math.PI * 0.15, Math.PI * 1.1);
      ctx.stroke();
      // body
      const grad = ctx.createLinearGradient(0, -8, 0, 8);
      grad.addColorStop(0, '#fff3cc');
      grad.addColorStop(0.55, '#ffd27a');
      grad.addColorStop(1, '#d8892e');
      roundRect(ctx, -6.5, -8, 13, 16, 3.5);
      ctx.fillStyle = grad;
      ctx.fill();
      drawLanternFrame(ctx, 13, 16);
      // flame
      ellipse(ctx, 0, 0, 2.3, 3.4);
      ctx.fillStyle = '#fffbe8';
      ctx.fill();
      ctx.restore();
    }
  }

  function drawNurGlow(game) {
    const p = game.getPlayer();
    if (!p) return;
    const x = p.x * TILE;
    const y = p.y * TILE;
    const dying = game.state.status === 'dying' || game.state.status === 'gameover';
    const flare = game.getFlareTime() > 0 ? 1 : 0;
    const flicker = 0.03 * Math.sin(clock * 9) + 0.02 * Math.sin(clock * 23);
    const radius = (dying ? 26 : 56 + flare * 42) * (1 + flicker);
    drawGlow(glowWarm, x, y, radius, dying ? 0.2 : 0.8 + flare * 0.2);
    drawGlow(glowWarm, x, y, radius * 0.44, dying ? 0.14 : 0.34);
    if (flare && !dying) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i += 1) {
        const ring = 27 + i * 14 + Math.sin(clock * (2.6 - i * 0.5) + i) * 4;
        ctx.strokeStyle = `rgba(255,214,134,${0.22 - i * 0.07})`;
        ctx.beginPath();
        ctx.arc(x, y, ring, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawNur(game) {
    const p = game.getPlayer();
    if (!p) return;
    const x = p.x * TILE;
    const y = p.y * TILE;
    const flare = game.getFlareTime() > 0;
    const dying = game.state.status === 'dying';
    const bob = Math.sin(clock * 5.2) * 0.8;
    const lean = DIRS[p.dirKey] ? DIRS[p.dirKey].x * 0.05 : 0;

    ctx.save();
    ctx.translate(x, y + 1);
    // ground shadow
    ellipse(ctx, 0, 9, 8, 2.8);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();

    ctx.globalAlpha = dying ? 0.55 : 1;
    ctx.translate(0, bob);
    ctx.scale(1.2, 1.2);
    ctx.rotate(lean);

    // Flare rays
    if (flare) {
      ctx.strokeStyle = `rgba(255,218,140,${0.18 + 0.05 * Math.sin(clock * 4)})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI) / 4 + clock * 0.35;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 15);
        ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 23);
        ctx.stroke();
      }
    }

    // handle
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -12, 3.6, Math.PI * 0.08, Math.PI * 1.05);
    ctx.stroke();
    // cap
    ctx.beginPath();
    ctx.moveTo(-5, -10);
    ctx.lineTo(5, -10);
    ctx.lineTo(6.5, -7.5);
    ctx.lineTo(-6.5, -7.5);
    ctx.closePath();
    ctx.fillStyle = '#d9a344';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,235,180,0.5)';
    ctx.fillRect(-5, -10, 10, 1);

    // glass body
    const bodyGrad = ctx.createLinearGradient(0, -8, 0, 8);
    bodyGrad.addColorStop(0, flare ? '#fff9dc' : '#ffe6ad');
    bodyGrad.addColorStop(0.4, flare ? '#ffdf92' : '#ffbd62');
    bodyGrad.addColorStop(1, flare ? '#e88a2c' : '#b95c22');
    ctx.beginPath();
    ctx.moveTo(-4.5, -7.5);
    ctx.bezierCurveTo(-9, -2, -8.5, 4, -4.5, 7.5);
    ctx.lineTo(4.5, 7.5);
    ctx.bezierCurveTo(8.5, 4, 9, -2, 4.5, -7.5);
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,66,20,0.6)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // mullions
    ctx.strokeStyle = 'rgba(151,91,28,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.quadraticCurveTo(-7.2, 0, -5.6, 6.5);
    ctx.moveTo(6, -6);
    ctx.quadraticCurveTo(7.2, 0, 5.6, 6.5);
    ctx.stroke();

    // flame
    const flick = 0.85 + 0.15 * Math.sin(clock * 13);
    ctx.shadowColor = 'rgba(255,196,96,0.95)';
    ctx.shadowBlur = 9;
    ellipse(ctx, 0, 1.5, 3.1 * flick, 4.6 * flick);
    ctx.fillStyle = '#fff7d4';
    ctx.fill();
    ctx.shadowBlur = 3;
    ellipse(ctx, 0, 2, 1.6, 2.6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.shadowBlur = 0;

    // base
    ctx.fillStyle = '#c49440';
    ctx.fillRect(-5, 7.5, 10, 2);
    ctx.fillStyle = 'rgba(255,230,170,0.5)';
    ctx.fillRect(-5, 7.5, 10, 0.8);
    ctx.fillStyle = '#8d6527';
    ctx.fillRect(-3.4, 9.5, 1.6, 1.4);
    ctx.fillRect(1.6, 9.5, 1.6, 1.4);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawBonus(game) {
    const b = game.state.bonus;
    if (!b) return;
    const x = b.x * TILE;
    const y = b.y * TILE + Math.sin(clock * 2.6) * 2;
    const fade = Math.min(1, b.timeLeft < 1.4 ? 0.35 + 0.65 * Math.abs(Math.sin(clock * 9)) : 1);
    drawGlow(glowWarm, x, y, 32, 0.55 * fade);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = `rgba(233,183,92,${0.3 + 0.12 * Math.sin(clock * 3.4)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = fade;
    ctx.scale(1.3, 1.3);
    const gold = C.gold;

    if (b.kind === 'honey') {
      ctx.fillStyle = '#d79a3c';
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.bezierCurveTo(-9, 4, -6, 9, 0, 9);
      ctx.bezierCurveTo(6, 9, 9, 4, 6, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f0b95a';
      ctx.beginPath();
      ctx.ellipse(0, -3, 6.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0c0';
      ctx.fillRect(-1.2, -1, 2.4, 4.5);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -6, 2.4, Math.PI * 0.15, Math.PI * 1.1);
      ctx.stroke();
    } else if (b.kind === 'water') {
      ctx.fillStyle = '#4b8b93';
      ctx.beginPath();
      ctx.moveTo(-2.5, -9);
      ctx.bezierCurveTo(-8, -4, -8, 4, -4.5, 8);
      ctx.lineTo(4.5, 8);
      ctx.bezierCurveTo(8, 4, 8, -4, 2.5, -9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(7, 0, 4, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.fillStyle = '#d9a344';
      ctx.fillRect(-3, -10, 6, 2);
      ctx.fillStyle = 'rgba(220,255,255,0.4)';
      ctx.fillRect(-4, -3, 2, 8);
    } else if (b.kind === 'misbaha') {
      ctx.strokeStyle = '#b98a3f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 1, 7, 5.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillStyle = i % 2 ? '#f0cf86' : '#e9b75c';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 7, 1 + Math.sin(a) * 5.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#b98a3f';
      ctx.beginPath();
      ctx.moveTo(0, 6.5);
      ctx.lineTo(0, 10);
      ctx.stroke();
      ctx.fillStyle = '#e9b75c';
      ctx.beginPath();
      ctx.arc(0, 11, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // golden key
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -5, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.lineTo(0, 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(4.5, 5);
      ctx.moveTo(0, 8);
      ctx.lineTo(3.5, 8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,240,190,0.8)';
      ctx.fillRect(-1, -8, 1.4, 2);
    }
    ctx.restore();
  }

  /** A curl of night smoke: round at the foot, rising to a tip that trails behind. */
  function smokePath(r, sway, grow = 1) {
    const h = r * 1.5 * grow;
    const w = r * 0.98 * grow;
    ctx.beginPath();
    ctx.moveTo(sway, -h);
    ctx.bezierCurveTo(sway * 0.2 + r * 0.1, -r * 0.75, w, -r * 0.5, w, r * 0.18);
    ctx.bezierCurveTo(w, r * 0.95 * grow, -w, r * 0.95 * grow, -w, r * 0.18);
    ctx.bezierCurveTo(-w, -r * 0.6, sway * 0.5 - r * 0.45, -r * 0.7, sway, -h);
    ctx.closePath();
  }

  function drawShadowBody(x, y, dirKey, t, index, palette, alpha = 1) {
    const r = TILE * 0.46;
    const dir = DIRS[dirKey] || DIRS.left;
    const sway = -dir.x * r * 0.75 + Math.sin(t * 4 + index * 1.7) * r * 0.22;
    ctx.save();
    ctx.translate(x, y + 2);
    ctx.globalAlpha = alpha;
    const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2);
    aura.addColorStop(0, 'rgba(140,185,200,0.24)');
    aura.addColorStop(1, 'rgba(140,185,200,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
    ctx.fill();

    smokePath(r, sway);
    ctx.fillStyle = palette.body;
    ctx.fill();
    ctx.strokeStyle = palette.rim;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // a swirl of smoke inside the body
    ctx.strokeStyle = palette.rim;
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-dir.x * r * 0.2, r * 0.4, r * 0.36, Math.PI * 0.1, Math.PI * 0.95);
    ctx.stroke();
    ctx.globalAlpha = alpha;

    // two narrow embers, tilted inwards
    ctx.fillStyle = palette.eye;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.36 + dir.x * r * 0.2, -r * 0.04 + dir.y * r * 0.2);
      ctx.rotate(side * (palette.tilt === undefined ? -0.45 : palette.tilt));
      ellipse(ctx, 0, 0, r * 0.23, r * (palette.open || 0.1));
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /** Under FLARE the smoke pales and thins, with wide round embers. */
  function drawFrightenedShadow(x, y, dirKey, t, index, flash) {
    const palette = flash
      ? { body: '#f5f9ff', rim: '#ffffff', eye: '#1b2430', tilt: 0, open: 0.23 }
      : { body: '#9fb9cc', rim: '#e2f1ff', eye: '#20313d', tilt: 0, open: 0.23 };
    drawShadowBody(x, y, dirKey, t, index, palette);
  }

  function drawWisp(s) {
    const x = s.x * TILE;
    const y = s.y * TILE;
    const dir = DIRS[s.dirKey] || DIRS.up;
    const t = clock;
    drawGlow(glowPale, x, y, 18, 0.45);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(178,214,232,0.5)';
    for (let i = 1; i <= 3; i += 1) {
      const px = -dir.x * i * 3.5;
      const py = -dir.y * i * 3.5 + Math.sin(t * 8 + i) * 1.5;
      ctx.beginPath();
      ctx.ellipse(px, py, 4.5 - i * 0.9, 3.4 - i * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = '#dcecf7';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#2b4250';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 2, -0.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShadows(game) {
    const flare = game.getFlareTime() > 0;
    const flash = flare && game.getFlareTime() < 2 && Math.floor(game.getFlareTime() * 6) % 2 === 0;
    game.getShadows().forEach((s) => {
      if (s.state === 'eaten' || s.state === 'gatewait') {
        drawWisp(s);
        return;
      }
      const hop = s.state === 'house' ? Math.sin(clock * 2.4 + s.index) * 1.5 : 0;
      const x = s.x * TILE;
      const y = s.y * TILE + hop;
      const frightened = flare && s.state === 'active';
      if (frightened) {
        drawFrightenedShadow(x, y, s.dirKey, clock, s.index, flash);
        return;
      }
      const palette = {
        body: s.def.body,
        rim: s.def.rim,
        eye: s.def.eye,
      };
      drawShadowBody(x, y, s.dirKey, clock, s.index, palette, s.state === 'leaving' ? 0.85 : 1);
    });
  }

  function drawFlareWash(game) {
    if (game.getFlareTime() <= 0) return;
    const p = game.getPlayer();
    if (!p) return;
    const x = p.x * TILE;
    const y = p.y * TILE;
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(x, y, 10, x, y, BOARD_W * 0.6);
    grad.addColorStop(0, 'rgba(255,206,110,0.17)');
    grad.addColorStop(0.5, 'rgba(255,170,70,0.06)');
    grad.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    ctx.globalCompositeOperation = 'source-over';
  }

  function draw(game) {
    if (!bake || !maze) return;
    clock = game.getClock();
    ctx.setTransform(pxScale, 0, 0, pxScale, 0, 0);
    ctx.clearRect(0, 0, BOARD_W, BOARD_H);
    ctx.drawImage(bake, 0, 0, BOARD_W, BOARD_H);

    drawGatePulse(clock);
    drawFountainBack(clock);
    drawDates();
    drawGreatLanterns(clock);
    drawNurGlow(game);
    drawBonus(game);
    drawShadows(game);
    drawFountainRim();
    drawNur(game);
    drawFlareWash(game);
  }

  glowWarm = makeGlowSprite('255,196,110');
  glowPale = makeGlowSprite('170,215,235');

  return {
    layout,
    setMaze,
    draw,
    boardWidth: BOARD_W,
    boardHeight: BOARD_H,
    tile: TILE,
    getCanvas() {
      return canvas;
    },
  };
}
