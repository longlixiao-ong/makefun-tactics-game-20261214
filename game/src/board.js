// Board geometry: terrain lookup, movement flood-fill with paths,
// attack-range diamonds and the damage modifiers terrain grants.

import { COLS, ROWS, TERRAIN } from './config.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function terrainAt(level, x, y) {
  return TERRAIN[level.map[y][x]] || TERRAIN['.'];
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

// Breadth-first flood from a unit: every tile it can reach this turn,
// with the step-by-step path. Walls, rivers and bodies block the way;
// friendly tiles can be passed through but not stopped on.
export function reachableTiles(level, units, unit) {
  const start = key(unit.x, unit.y);
  const dist = new Map([[start, 0]]);
  const parent = new Map();
  const queue = [[unit.x, unit.y]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = dist.get(key(x, y));
    if (d >= unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBoard(nx, ny) || dist.has(key(nx, ny))) continue;
      if (terrainAt(level, nx, ny).blocked) continue;
      const body = unitAt(units, nx, ny);
      if (body && body.side !== unit.side) continue;
      dist.set(key(nx, ny), d + 1);
      parent.set(key(nx, ny), key(x, y));
      queue.push([nx, ny]);
    }
  }
  const tiles = new Map();
  for (const [k, d] of dist) {
    if (k === start) continue;
    const [x, y] = k.split(',').map(Number);
    if (unitAt(units, x, y)) continue;
    const path = [];
    let cur = k;
    while (cur && cur !== start) {
      const [px, py] = cur.split(',').map(Number);
      path.unshift([px, py]);
      cur = parent.get(cur);
    }
    tiles.set(k, { x, y, dist: d, path });
  }
  return tiles;
}

// Tiles within Manhattan range of a point (the attack diamond).
export function rangeTiles(x, y, range, minRange = 1) {
  const tiles = [];
  for (let dy = -range; dy <= range; dy++) {
    for (let dx = -range; dx <= range; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < minRange || d > range) continue;
      if (inBoard(x + dx, y + dy)) tiles.push({ x: x + dx, y: y + dy });
    }
  }
  return tiles;
}

// Damage after terrain: high ground hits harder and reaches farther,
// forest cover soaks damage unless the attack ignores cover.
export function effectiveRange(level, unit, baseRange) {
  return baseRange + (terrainAt(level, unit.x, unit.y).high && baseRange > 1 ? 1 : 0);
}

export function damageAfterTerrain(level, attacker, defender, raw, ignoreCover) {
  let dmg = raw;
  if (terrainAt(level, attacker.x, attacker.y).high) dmg += 2;
  if (!ignoreCover) dmg -= terrainAt(level, defender.x, defender.y).cover;
  return Math.max(1, dmg);
}

export function forecast(level, attacker, defender, raw, ignoreCover) {
  const dmg = damageAfterTerrain(level, attacker, defender, raw, ignoreCover);
  const notes = [];
  if (terrainAt(level, attacker.x, attacker.y).high) notes.push('high ground +2');
  const cover = terrainAt(level, defender.x, defender.y).cover;
  if (cover && !ignoreCover) notes.push('forest cover -' + cover);
  if (cover && ignoreCover) notes.push('cover ignored');
  return { dmg, lethal: dmg >= defender.hp, notes };
}
