/**
 * FANOUS — maze data.
 *
 * A maze is plain data. The engine reads walls, dates, the gate and the
 * shadow house from these strings and positions, so a new maze needs no code.
 *
 * Tile characters:
 *   '#'  stone wall
 *   '.'  date (10 points)
 *   'o'  Great Lantern (starts FLARE)
 *   '-'  Shadow Gate (shadows only)
 *   ' '  open lane (no date)
 *
 * Layout rules:
 *   - every row has `width` characters, every maze has `height` rows
 *   - the board is 28 x 31 tiles; the layout is an original Miftah design
 *   - no dead ends and no open 2 x 2 squares (tools/validate-maze.mjs checks)
 *   - the tunnel row is open at both edges and wraps left-right
 */

export const TILE_WALL = '#';
export const TILE_DATE = '.';
export const TILE_GREAT_LANTERN = 'o';
export const TILE_GATE = '-';
export const TILE_FLOOR = ' ';

export const SOUK_COURTYARD = {
  id: 'souk-courtyard',
  name: 'The Old Souk Courtyard',
  width: 28,
  height: 31,
  layout: [
    '############################',
    '#......#............#......#',
    '#.####o#.##########.#o####.#',
    '#.####.#.##########.#.####.#',
    '#..........######..........#',
    '###.######.######.######.###',
    '###.######.######.######.###',
    '#.......##........##.......#',
    '#.#####.############.#####.#',
    '#.#####.############.#####.#',
    '#.#####.############.#####.#',
    '#....##.            .##....#',
    '####.#### ###--### ####.####',
    '####.#### #      # ####.####',
    '####..... #      # .....####',
    '####.#### #      # ####.####',
    '####.#### ######## ####.####',
    '    .####          ####.    ',
    '####.####.########.####.####',
    '####.####.########.####.####',
    '#..........................#',
    '#o####.##############.####o#',
    '#.####.##############.####.#',
    '#..###.......  .......###..#',
    '##.######.########.######.##',
    '##.######.########.######.##',
    '#.......#..........#.......#',
    '#.#####.#.########.#.#####.#',
    '#.#####.#.########.#.#####.#',
    '#..........................#',
    '############################',
  ],
  // Nūr starts in the middle of the lower courtyard, facing the dates.
  playerSpawn: { x: 13, y: 23 },
  playerStartDir: 'left',
  // The Shadow Gate is the two-tile arch in the fountain wall.
  gate: { x: 13, y: 12, w: 2, h: 1 },
  gateExit: { x: 13, y: 11 },
  // The shadows wait in the fountain basin.
  house: { x: 11, y: 13, w: 6, h: 3 },
  houseSlots: [
    { x: 12, y: 14 },
    { x: 13, y: 14 },
    { x: 14, y: 14 },
    { x: 15, y: 14 },
  ],
  // Decorative fountain, drawn in tile units (centre + radius).
  fountain: { x: 14, y: 14, rx: 2.1, ry: 1.35 },
  // Gifts wait in the fountain forecourt at the centre of the maze.
  bonusSpawn: { x: 13, y: 17 },
  // The side alley: shadows slow down in its first few tiles at either edge.
  tunnelRow: 17,
  tunnelDepth: 4,
};

export const MAZES = {
  [SOUK_COURTYARD.id]: SOUK_COURTYARD,
};

export const DEFAULT_MAZE_ID = SOUK_COURTYARD.id;
