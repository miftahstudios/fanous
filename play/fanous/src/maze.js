/**
 * Maze: turns the data layout into a small, fast grid model.
 * No drawing here and no DOM, so the same model runs in Node tests.
 */

import {
  TILE_WALL,
  TILE_DATE,
  TILE_GREAT_LANTERN,
  TILE_GATE,
  DEFAULT_MAZE_ID,
  MAZES,
} from '../data/mazes.js';

export const DIRS = {
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  right: { x: 1, y: 0 },
};

/** Arcade tie-break order: up, left, down, right. */
export const DIR_ORDER = ['up', 'left', 'down', 'right'];

export const OPPOSITE = {
  up: 'down',
  left: 'right',
  down: 'up',
  right: 'left',
};

export const key = (x, y) => `${x},${y}`;

export class Maze {
  constructor(def) {
    if (!def) throw new Error('Maze needs a definition');
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.width = def.width;
    this.height = def.height;
    this.rows = def.layout.slice();
    if (this.rows.length !== this.height) {
      throw new Error(`Maze ${def.id}: expected ${this.height} rows, got ${this.rows.length}`);
    }
    for (let y = 0; y < this.height; y += 1) {
      if (this.rows[y].length !== this.width) {
        throw new Error(`Maze ${def.id}: row ${y} has ${this.rows[y].length} tiles, expected ${this.width}`);
      }
    }

    this.gate = { ...def.gate };
    this.house = { ...def.house };
    this.fountain = { ...def.fountain };
    this.bonusSpawn = { ...def.bonusSpawn };
    this.tunnelRow = def.tunnelRow;
    this.tunnelDepth = def.tunnelDepth;
    this.dates = [];
    this.greatLanterns = [];
    this.dateByKey = new Map();
    this.gateKeys = new Set();
    this.houseKeys = new Set();

    for (let y = this.gate.y; y < this.gate.y + this.gate.h; y += 1) {
      for (let x = this.gate.x; x < this.gate.x + this.gate.w; x += 1) {
        this.gateKeys.add(key(x, y));
      }
    }
    for (let y = this.house.y; y < this.house.y + this.house.h; y += 1) {
      for (let x = this.house.x; x < this.house.x + this.house.w; x += 1) {
        this.houseKeys.add(key(x, y));
      }
    }

    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) {
        const ch = this.rows[y][x];
        if (ch === TILE_DATE || ch === TILE_GREAT_LANTERN) {
          const item = {
            x,
            y,
            power: ch === TILE_GREAT_LANTERN,
            taken: false,
          };
          this.dates.push(item);
          this.dateByKey.set(key(x, y), item);
          if (item.power) this.greatLanterns.push(item);
        }
      }
    }

    this.totalDates = this.dates.length;
    this.gateDistances = this.#buildGateDistances();
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  charAt(x, y) {
    if (!this.inBounds(x, y)) return TILE_WALL;
    return this.rows[y][x];
  }

  isWall(x, y) {
    if (!this.inBounds(x, y)) return true;
    return this.rows[y][x] === TILE_WALL;
  }

  isGate(x, y) {
    return this.gateKeys.has(key(x, y));
  }

  isHouse(x, y) {
    return this.houseKeys.has(key(x, y));
  }

  /** Walkable by Nūr: lanes and floor, never the gate or the shadow house. */
  isLane(x, y) {
    if (!this.inBounds(x, y)) return false;
    if (this.isWall(x, y)) return false;
    if (this.isGate(x, y)) return false;
    if (this.isHouse(x, y)) return false;
    return true;
  }

  /** Walkable by an active shadow: lanes only. */
  isShadowLane(x, y) {
    return this.isLane(x, y);
  }

  /** Walkable by a returning wisp: lanes, gate, house. */
  isWispLane(x, y) {
    if (!this.inBounds(x, y)) return false;
    return !this.isWall(x, y);
  }

  /** The side alley mouths, where shadows slow down. */
  isTunnel(x, y) {
    return y === this.tunnelRow && (x < this.tunnelDepth || x >= this.width - this.tunnelDepth);
  }

  /** Neighbour tile, wrapping across the side tunnel. */
  neighbour(x, y, dirKey) {
    const d = DIRS[dirKey];
    let nx = x + d.x;
    let ny = y + d.y;
    if (nx < 0) nx = this.width - 1;
    else if (nx >= this.width) nx = 0;
    return { x: nx, y: ny };
  }

  canMove(x, y, dirKey, kind = 'player') {
    const n = this.neighbour(x, y, dirKey);
    if (kind === 'wisp') return this.isWispLane(n.x, n.y);
    if (kind === 'shadow') return this.isShadowLane(n.x, n.y);
    return this.isLane(n.x, n.y);
  }

  centre(x, y) {
    return { x: x + 0.5, y: y + 0.5 };
  }

  tileAt(px, py) {
    return { x: Math.floor(px), y: Math.floor(py) };
  }

  dateAt(x, y) {
    return this.dateByKey.get(key(x, y)) || null;
  }

  takeDate(x, y) {
    const item = this.dateAt(x, y);
    if (!item || item.taken) return null;
    item.taken = true;
    return item;
  }

  remainingDates() {
    let n = 0;
    for (const d of this.dates) if (!d.taken) n += 1;
    return n;
  }

  gateCentre() {
    return this.centre(this.def.gateExit.x, this.def.gateExit.y);
  }

  playerSpawnCentre() {
    return this.centre(this.def.playerSpawn.x, this.def.playerSpawn.y);
  }

  houseSlotCentre(index) {
    const slots = this.def.houseSlots;
    const s = slots[index % slots.length];
    return this.centre(s.x, s.y);
  }

  bonusCentre() {
    return this.centre(this.def.bonusSpawn.x, this.def.bonusSpawn.y);
  }

  fountainCentre() {
    return { x: this.def.fountain.x, y: this.def.fountain.y };
  }

  /** Width of the board in tile units. */
  get tileWidth() {
    return this.width;
  }

  get tileHeight() {
    return this.height;
  }

  #buildGateDistances() {
    const dist = new Int32Array(this.width * this.height).fill(-1);
    const queue = [];
    const push = (x, y, d) => {
      const i = y * this.width + x;
      if (dist[i] !== -1) return;
      if (!this.isWispLane(x, y)) return;
      dist[i] = d;
      queue.push({ x, y, d });
    };
    // Both gate tiles are the return point for a turned-back shadow.
    for (let x = this.gate.x; x < this.gate.x + this.gate.w; x += 1) {
      push(x, this.gate.y, 0);
    }
    for (let head = 0; head < queue.length; head += 1) {
      const cell = queue[head];
      for (const dirKey of DIR_ORDER) {
        const n = this.neighbour(cell.x, cell.y, dirKey);
        push(n.x, n.y, cell.d + 1);
      }
    }
    return dist;
  }

  gateDistance(x, y) {
    if (!this.inBounds(x, y)) return -1;
    return this.gateDistances[y * this.width + x];
  }

  /** Direction that walks one tile closer to the gate; deterministic on ties. */
  directionToGate(x, y) {
    const here = this.gateDistance(x, y);
    if (here <= 0) return null;
    for (const dirKey of DIR_ORDER) {
      const n = this.neighbour(x, y, dirKey);
      if (this.gateDistance(n.x, n.y) === here - 1) return dirKey;
    }
    return null;
  }
}

export function createMaze(mazeId = DEFAULT_MAZE_ID) {
  const def = MAZES[mazeId];
  if (!def) throw new Error(`Unknown maze: ${mazeId}`);
  return new Maze(def);
}
