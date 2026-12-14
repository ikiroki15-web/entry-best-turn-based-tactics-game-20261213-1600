// combat.js — the arithmetic of a fight: what the forecast promises before
// you commit, and what actually happens when the blow lands.

import { terrainAt, manhattan } from "./board.js";
import { rollPercent } from "./rng.js";

// Height: standing on a hill or fort shooting down is easier, and vice versa.
function heightOf(unit) {
  const glyph = terrainAt(unit.x, unit.y).name;
  return glyph === "High ground" || glyph === "Ruined fort" ? 1 : 0;
}

export function effectiveDef(unit) {
  return unit.def + terrainAt(unit.x, unit.y).def + unit.guardBonus;
}

// One strike's numbers. piercing (the archer's ability) ignores cover.
export function strikeForecast(attacker, defender, options = {}) {
  const cover = options.piercing ? 0 : terrainAt(defender.x, defender.y).evade;
  const heightEdge = (heightOf(attacker) - heightOf(defender)) * 10;
  const hit = clamp(92 - cover + heightEdge, 35, 100);
  const magic = attacker.cls === "mage" || attacker.cls === "hexer";
  const armour = magic ? Math.floor(effectiveDef(defender) / 2) : effectiveDef(defender);
  const damage = Math.max(1, attacker.atk - armour);
  return { hit, damage, crit: attacker.crit, magic };
}

// The full exchange: your strike, then their counter if they live and reach.
export function exchangeForecast(attacker, defender, options = {}) {
  const strike = strikeForecast(attacker, defender, options);
  const distance = manhattan(attacker, defender);
  const canCounter =
    distance >= defender.range[0] && distance <= defender.range[1] && !options.noCounter;
  const counter = canCounter ? strikeForecast(defender, attacker) : null;
  return { strike, counter, lethal: strike.damage >= defender.hp };
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

// Resolve one strike. Returns an event the renderer animates and logs.
export function resolveStrike(rng, attacker, defender, options = {}) {
  const f = strikeForecast(attacker, defender, options);
  const roll = rollPercent(rng);
  if (roll >= f.hit) {
    return {
      kind: "miss", attacker, defender, damage: 0, crit: false,
      note: missReason(defender, roll, f.hit),
    };
  }
  const crit = rollPercent(rng) < f.crit;
  const damage = crit ? Math.round(f.damage * 1.6) : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  const killed = defender.hp === 0;
  if (killed) defender.alive = false;
  return { kind: "hit", attacker, defender, damage, crit, killed, magic: f.magic };
}

function missReason(defender, roll, hit) {
  const ground = terrainAt(defender.x, defender.y).name;
  if (ground === "Pinewood") return "the pines swallow the shot";
  if (ground === "Ruined fort") return "it sparks off the old stone";
  if (ground === "High ground") return "the slope throws the aim";
  return roll > hit + 25 ? "wild — nowhere near" : "a hand's breadth wide";
}

// Emberfall: fixed fire damage to every enemy on the plus-shaped footprint.
export const EMBERFALL_DAMAGE = 9;

export function emberfallTiles(cx, cy) {
  return [
    { x: cx, y: cy }, { x: cx + 1, y: cy }, { x: cx - 1, y: cy },
    { x: cx, y: cy + 1 }, { x: cx, y: cy - 1 },
  ];
}

export function applyEmberfall(units, cx, cy) {
  const events = [];
  for (const tile of emberfallTiles(cx, cy)) {
    const victim = units.find((u) => u.alive && u.side === "enemy" && u.x === tile.x && u.y === tile.y);
    if (!victim) continue;
    victim.hp = Math.max(0, victim.hp - EMBERFALL_DAMAGE);
    const killed = victim.hp === 0;
    if (killed) victim.alive = false;
    events.push({ kind: "hit", defender: victim, damage: EMBERFALL_DAMAGE, crit: false, killed, magic: true });
  }
  return events;
}

export const MEND_AMOUNT = 13;

export function applyMend(cleric, ally) {
  const healed = Math.min(MEND_AMOUNT, ally.maxHp - ally.hp);
  ally.hp += healed;
  return { kind: "heal", attacker: cleric, defender: ally, damage: healed };
}

// Shieldwall: the knight and every adjacent ally gain guard until next round.
export function applyShieldwall(units, knight) {
  const covered = units.filter(
    (u) => u.alive && u.side === knight.side && manhattan(u, knight) <= 1,
  );
  for (const ally of covered) ally.guardBonus = Math.max(ally.guardBonus, 4);
  return covered;
}
