// board.js — terrain, the three campaign maps, movement ranges and paths.
// One job: everything about the grid itself. No drawing, no turn logic.

export const COLS = 12;
export const ROWS = 9;

// Terrain legend used by the ASCII maps below.
//  . meadow   f forest (cover, slow)  h hill (height, slow)  w water (blocked)
//  b bridge   r road (fast)           R ruin (cover)         F fort (cover+heal)
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, cover: 0, height: 0 },
  f: { name: 'Pinewood', cost: 2, cover: 25, height: 0 },
  h: { name: 'High hill', cost: 2, cover: 0, height: 1 },
  w: { name: 'River', cost: Infinity, cover: 0, height: 0 },
  b: { name: 'Old bridge', cost: 1, cover: 0, height: 0 },
  r: { name: 'Lantern road', cost: 1, cover: 0, height: 0 },
  R: { name: 'Broken ruin', cost: 1, cover: 20, height: 0 },
  F: { name: 'Warden fort', cost: 1, cover: 30, height: 0, heal: 4 },
};

export const MAPS = [
  {
    name: 'Map 1 · The River Crossing',
    objective: 'Defeat every Ashen raider. Hold the bridge!',
    rows: [
      '..ff.ww.ff..',
      '.f..hbbh..f.',
      '....hwwh....',
      '..f..ww..R..',
      '.rrrrbbrrr..',
      '..f..ww..f..',
      '....hwwh....',
      '.f..hwwh..f.',
      '..fF.ww.ff..',
    ],
    player: [[1, 4], [2, 3], [2, 5], [1, 6], [3, 4]],
    enemy: [[10, 4], [9, 3], [9, 5], [10, 2], [10, 6], [8, 4], [11, 4]],
  },
  {
    name: 'Map 2 · Pinewood Ambush',
    objective: 'The raiders hide in the pines. Forest gives cover — use it!',
    rows: [
      'ff..f....f..',
      'f.f...hh..f.',
      '..ff.h..f...',
      '.f...RR...f.',
      '....rFFr....',
      '.f...rr...f.',
      '..ff....ff..',
      'f....hh....f',
      '..f..ff..f..',
    ],
    player: [[1, 4], [2, 3], [2, 5], [1, 7], [3, 4]],
    enemy: [[10, 4], [9, 2], [9, 6], [10, 1], [10, 7], [8, 4], [11, 3], [11, 5]],
  },
  {
    name: 'Map 3 · The Last Lantern',
    objective: 'Final stand: break the Ashen captain and his guard.',
    rows: [
      '..hh.ww.hh..',
      '.h..fwwf..h.',
      '....fwwf....',
      '.R...ww...R.',
      '..rrrbbrrr..',
      '.R...ww...R.',
      '....fwwf....',
      '.h..fwwf..h.',
      '..hF.ww.hh..',
    ],
    player: [[1, 4], [2, 3], [2, 5], [1, 6], [3, 4]],
    enemy: [[10, 4], [9, 3], [9, 5], [10, 2], [10, 6], [8, 4], [11, 4], [11, 2]],
  },
];

export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const key = (x, y) => `${x},${y}`;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(map, x, y) {
  if (!inBoard(x, y)) return TERRAIN.w;
  return TERRAIN[map.rows[y][x]] ?? TERRAIN['.'];
}

// Dijkstra flood from a unit: every tile it can reach this turn, with the
// cheapest path. Enemy-occupied tiles block; allies can be passed through
// but not stopped on. Returns Map key -> {x, y, cost, path:[{x,y}...]}.
export function reachableTiles(map, unit, units) {
  const occupied = new Map();
  for (const u of units) if (u.hp > 0 && u !== unit) occupied.set(key(u.x, u.y), u);
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > (best.get(key(cur.x, cur.y))?.cost ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(map, x, y).cost;
      if (!Number.isFinite(step)) continue;
      const blocker = occupied.get(key(x, y));
      if (blocker && blocker.side !== unit.side) continue; // cannot pass foes
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(x, y);
      if (cost < (best.get(k)?.cost ?? Infinity)) {
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        best.set(k, node);
        queue.push(node);
      }
    }
  }
  // Cannot stop on any occupied tile (ally or foe); own tile stays (wait).
  for (const [k, u] of occupied) if (best.has(k) && u !== unit) best.delete(k);
  return best;
}

// Tiles a unit could strike from a given square: a ring between min and max
// range (Manhattan). Ranged units cannot shoot point-blank.
export function attackTilesFrom(unit, from) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= unit.minRange && d <= unit.maxRange) tiles.push({ x, y });
  }
  return tiles;
}

export const canStrike = (unit, from, target) => {
  const d = Math.abs(target.x - from.x) + Math.abs(target.y - from.y);
  return d >= unit.minRange && d <= unit.maxRange;
};

// Deterministic decoration hash so meadows/trees look hand-scattered but
// identical on every load (and in every screenshot).
export function tileHash(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}
