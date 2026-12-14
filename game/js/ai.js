// ai.js — how the warband thinks. Each enemy scores every tile it can reach
// and every hero it could hit from there, then takes the best bargain:
// a kill beats damage, damage beats safety, and cover breaks ties.

import { movementRange, targetsFrom, terrainAt, dangerAt, manhattan, living } from "./board.js";
import { exchangeForecast } from "./combat.js";

// Varg holds his fort until the heroes cross the river or round three,
// then he comes down to settle it himself.
export function warlordAwake(units, round) {
  if (round >= 3) return true;
  return living(units, "hero").some((h) => h.x >= 6);
}

function scoreAttack(units, enemy, stop, target) {
  const ghost = { ...enemy, x: stop.x, y: stop.y };
  const f = exchangeForecast(ghost, target);
  let score = f.strike.damage * (f.strike.hit / 100) * 10;
  if (f.lethal) score += 400;
  score += (target.maxHp - target.hp) * 1.5; // finish the wounded
  if (target.cls === "mage" || target.cls === "cleric") score += 25;
  if (f.counter) score -= f.counter.damage * (f.counter.hit / 100) * 6;
  const ground = terrainAt(stop.x, stop.y);
  score += ground.evade * 0.8 + ground.def * 6;
  score -= dangerAt(units, enemy.side, stop.x, stop.y) * 0.35;
  return score;
}

// Returns { path stop, target|null }: where to move, and who to hit there.
export function planActivation(units, enemy, round) {
  const { stops } = movementRange(units, enemy);
  const heroes = living(units, "hero");
  if (!heroes.length) return { stop: { x: enemy.x, y: enemy.y }, target: null };

  if (enemy.cls === "warlord" && !warlordAwake(units, round)) {
    const targets = targetsFrom(units, enemy);
    return { stop: { x: enemy.x, y: enemy.y }, target: targets[0] || null };
  }

  let best = null;
  for (const stop of stops.values()) {
    for (const target of targetsFrom(units, enemy, stop.x, stop.y)) {
      const score = scoreAttack(units, enemy, stop, target);
      if (!best || score > best.score) best = { stop, target, score };
    }
  }
  if (best) return best;

  // Nobody in reach: close the distance, preferring cover on the way.
  let bestStop = { x: enemy.x, y: enemy.y };
  let bestScore = -Infinity;
  for (const stop of stops.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(stop, h)));
    const ground = terrainAt(stop.x, stop.y);
    const score = -nearest * 20 + ground.evade * 0.5 + ground.def * 4
      - dangerAt(units, enemy.side, stop.x, stop.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      bestStop = stop;
    }
  }
  return { stop: bestStop, target: null };
}
