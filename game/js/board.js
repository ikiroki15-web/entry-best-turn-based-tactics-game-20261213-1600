// board.js — the grid itself: terrain lookups, who stands where, movement
// ranges by breadth-first search over terrain costs, and attack footprints.

import { COLS, ROWS, MAP, TERRAIN, CLASSES, HEROES, ENEMIES } from "./data.js";

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(x, y) {
  return TERRAIN[MAP[y][x]];
}

export function terrainGlyph(x, y) {
  return MAP[y][x];
}

let nextId = 1;

export function makeUnit(cls, name, x, y, side) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, x, y, side,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def,
    move: c.move, range: c.range, speed: c.speed, crit: c.crit,
    cooldown: 0, guardBonus: 0, acted: false, alive: true,
    drawX: x, drawY: y, flash: 0, lungeX: 0, lungeY: 0, deathFade: 0,
  };
}

export function freshRoster() {
  nextId = 1;
  const units = [];
  for (const [cls, name, x, y] of HEROES) units.push(makeUnit(cls, name, x, y, "hero"));
  for (const [cls, name, x, y] of ENEMIES) units.push(makeUnit(cls, name, x, y, "enemy"));
  return units;
}

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function living(units, side) {
  return units.filter((u) => u.alive && (side === undefined || u.side === side));
}

// Tiles a unit can end its move on, with the path to each. Enemies block
// passage entirely; allies can be passed through but not stopped on.
export function movementRange(units, unit) {
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const cameFrom = new Map();
  const queue = [{ x: unit.x, y: unit.y, spent: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.spent - b.spent);
    const cur = queue.shift();
    if (cur.spent > (cost.get(key(cur.x, cur.y)) ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(nx, ny).move;
      if (step >= 99) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const total = cur.spent + step;
      if (total > unit.move) continue;
      if (total < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), total);
        cameFrom.set(key(nx, ny), { x: cur.x, y: cur.y });
        queue.push({ x: nx, y: ny, spent: total });
      }
    }
  }
  const stops = new Map();
  for (const [k, spent] of cost) {
    const [x, y] = k.split(",").map(Number);
    const occupant = unitAt(units, x, y);
    if (occupant && occupant !== unit) continue;
    stops.set(k, { x, y, spent });
  }
  return { stops, cameFrom };
}

export function pathTo(cameFrom, unit, tx, ty) {
  const path = [{ x: tx, y: ty }];
  let cur = { x: tx, y: ty };
  while (!(cur.x === unit.x && cur.y === unit.y)) {
    cur = cameFrom.get(key(cur.x, cur.y));
    if (!cur) return [{ x: unit.x, y: unit.y }];
    path.unshift(cur);
  }
  return path;
}

// Every tile inside [min, max] Manhattan range of a point, on the board.
export function ringTiles(cx, cy, min, max) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (d >= min && d <= max) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Enemies a unit could strike from a given tile (defaults to where it stands).
export function targetsFrom(units, unit, fromX = unit.x, fromY = unit.y, range = unit.range) {
  return living(units).filter((other) => {
    if (other.side === unit.side) return false;
    const d = Math.abs(other.x - fromX) + Math.abs(other.y - fromY);
    return d >= range[0] && d <= range[1];
  });
}

// Union of attack footprints from every tile the unit can move to: the red
// danger zone shown while choosing where to go.
export function threatTiles(units, unit, stops) {
  const seen = new Set();
  const tiles = [];
  for (const stop of stops.values()) {
    for (const t of ringTiles(stop.x, stop.y, unit.range[0], unit.range[1])) {
      const k = key(t.x, t.y);
      if (!seen.has(k)) {
        seen.add(k);
        tiles.push(t);
      }
    }
  }
  return tiles;
}

// How exposed a tile is: total enemy damage that could reach it next round.
// The AI uses this to avoid suicide charges; the forecast explains cover.
export function dangerAt(units, side, x, y) {
  let danger = 0;
  for (const foe of living(units)) {
    if (foe.side === side) continue;
    const reach = foe.move + foe.range[1];
    if (Math.abs(foe.x - x) + Math.abs(foe.y - y) <= reach) danger += foe.atk;
  }
  return danger;
}
