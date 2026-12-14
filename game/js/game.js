// game.js — the battle's state machine: whose activation it is, what the
// player is choosing right now, the animation queue, and every rule that
// moves the fight from the title screen to victory or defeat.

import {
  freshRoster, movementRange, pathTo, targetsFrom, threatTiles,
  unitAt, living, terrainAt, manhattan, key, ringTiles,
} from "./board.js";
import {
  exchangeForecast, resolveStrike, applyEmberfall, applyMend,
  applyShieldwall, emberfallTiles, EMBERFALL_DAMAGE, MEND_AMOUNT,
} from "./combat.js";
import { planActivation } from "./ai.js";
import { CLASSES, ABILITY_COOLDOWN, OBJECTIVE } from "./data.js";
import { makeRng } from "./rng.js";
import { sfx, wakeAudio } from "./audio.js";

export const BOARD_X = 16;
export const BOARD_Y = 78;
export const PANEL_X = 892;

export function newGame(seed = Date.now() % 2147483647) {
  return {
    screen: "title",
    rng: makeRng(seed),
    units: freshRoster(),
    round: 1,
    order: [],
    turnPos: -1,
    phase: "idle", // move | action | target | ability | animating | over
    cursor: { x: 1, y: 3 },
    hover: null,
    stops: new Map(),
    cameFrom: new Map(),
    threat: [],
    targets: [],
    forecast: null,
    abilityTiles: [],
    preMove: null,
    moved: false,
    log: [],
    floaters: [],
    particles: [],
    banner: null,
    buttons: [],
    stats: { kills: 0, heroesLost: 0, damageDealt: 0 },
    time: 0,
    objective: OBJECTIVE,
  };
}

export function actor(state) {
  const id = state.order[state.turnPos];
  return state.units.find((u) => u.id === id) || null;
}

export function startBattle(state) {
  state.screen = "battle";
  state.round = 1;
  state.log = [];
  log(state, "The warband holds the far bank. Take the ford.");
  beginRound(state, true);
}

function log(state, text, tone = "info") {
  state.log.unshift({ text, tone });
  state.log = state.log.slice(0, 30);
}

function banner(state, text, sub = "") {
  state.banner = { text, sub, t: 0, dur: 1500 };
}

// --- Turn order -----------------------------------------------------------

function buildOrder(state) {
  return living(state.units)
    .sort((a, b) =>
      b.speed - a.speed ||
      (a.side === b.side ? a.id - b.id : a.side === "hero" ? -1 : 1))
    .map((u) => u.id);
}

function beginRound(state, first = false) {
  for (const u of state.units) {
    u.acted = false;
    u.guardBonus = 0;
    if (u.cooldown > 0) u.cooldown -= 1;
    if (u.alive && terrainAt(u.x, u.y).heal > 0 && u.hp < u.maxHp) {
      const healed = Math.min(terrainAt(u.x, u.y).heal, u.maxHp - u.hp);
      u.hp += healed;
      addFloater(state, u, "+" + healed, "#8fe388");
      log(state, `${u.name} rests in the fort (+${healed} HP).`, "good");
    }
  }
  state.order = buildOrder(state);
  state.turnPos = -1;
  if (!first) banner(state, "Round " + state.round, "The fastest strike first");
  advance(state);
}

function advance(state) {
  if (checkEnd(state)) return;
  state.forecast = null;
  state.targets = [];
  state.abilityTiles = [];
  state.moved = false;
  state.preMove = null;
  let next = state.turnPos + 1;
  while (next < state.order.length) {
    const u = state.units.find((x) => x.id === state.order[next]);
    if (u && u.alive && !u.acted) break;
    next += 1;
  }
  if (next >= state.order.length) {
    state.round += 1;
    beginRound(state);
    return;
  }
  state.turnPos = next;
  const u = actor(state);
  state.cursor = { x: u.x, y: u.y };
  if (u.side === "hero") {
    state.phase = "move";
    refreshMove(state);
    sfx.turn();
  } else {
    state.phase = "animating";
    queueEnemy(state, u);
  }
}

function refreshMove(state) {
  const u = actor(state);
  const { stops, cameFrom } = movementRange(state.units, u);
  state.stops = stops;
  state.cameFrom = cameFrom;
  state.threat = threatTiles(state.units, u, stops);
  state.targets = targetsFrom(state.units, u);
}

function checkEnd(state) {
  if (state.screen !== "battle") return true;
  if (living(state.units, "enemy").length === 0) {
    state.screen = "victory";
    state.phase = "over";
    sfx.victory();
    return true;
  }
  if (living(state.units, "hero").length === 0) {
    state.screen = "defeat";
    state.phase = "over";
    sfx.defeat();
    return true;
  }
  return false;
}

// --- Animation queue --------------------------------------------------------

const queue = [];

function enqueue(step) {
  queue.push(step);
}

export function update(state, dt) {
  state.time += dt;
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.dur) state.banner = null;
  }
  for (const u of state.units) {
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 220);
    if (!u.alive && u.deathFade < 1) u.deathFade = Math.min(1, u.deathFade + dt / 600);
  }
  state.floaters = state.floaters.filter((f) => (f.t += dt) < 1150);
  state.particles = state.particles.filter((p) => {
    p.t += dt;
    p.x += p.vx * dt / 16;
    p.y += p.vy * dt / 16;
    p.vy += p.gravity * dt / 16;
    return p.t < p.life;
  });
  if (queue.length) {
    const step = queue[0];
    step.t = (step.t || 0) + dt;
    if (step.tick) step.tick(Math.min(1, step.t / step.dur));
    if (step.t >= step.dur) {
      queue.shift();
      if (step.done) step.done();
    }
  }
}

function waitStep(dur, done) {
  enqueue({ dur, done });
}

function moveAlong(state, unit, path, done) {
  if (path.length <= 1) {
    if (done) done();
    return;
  }
  let seg = 0;
  const stepDur = 130;
  const advanceSeg = () => {
    if (seg >= path.length - 1) {
      unit.drawX = unit.x;
      unit.drawY = unit.y;
      if (done) done();
      return;
    }
    const from = path[seg];
    const to = path[seg + 1];
    seg += 1;
    sfx.step();
    enqueue({
      dur: stepDur,
      tick: (k) => {
        unit.drawX = from.x + (to.x - from.x) * k;
        unit.drawY = from.y + (to.y - from.y) * k;
      },
      done: advanceSeg,
    });
  };
  advanceSeg();
}

function addFloater(state, unit, text, color, big = false) {
  state.floaters.push({
    x: unit.drawX, y: unit.drawY, text, color, t: 0, big,
    drift: (state.floaters.length % 3 - 1) * 0.12,
  });
}

function burst(state, unit, color, count = 16, speed = 2.4) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + unit.id;
    state.particles.push({
      x: unit.drawX, y: unit.drawY,
      vx: Math.cos(angle) * speed * (0.5 + (i % 5) / 6),
      vy: Math.sin(angle) * speed * 0.7 - 1.2,
      gravity: 0.09, t: 0, life: 520 + (i % 4) * 90, color,
      size: 2.4 + (i % 3),
    });
  }
}

// --- Combat resolution with theatre ----------------------------------------

function strikeTheatre(state, attacker, defender, options, done) {
  const dx = Math.sign(defender.x - attacker.x) * 13;
  const dy = Math.sign(defender.y - attacker.y) * 9;
  enqueue({
    dur: 150,
    tick: (k) => { attacker.lungeX = dx * k; attacker.lungeY = dy * k; },
    done: () => {
      const ev = resolveStrike(state.rng, attacker, defender, options);
      if (attacker.cls === "archer") sfx.bow();
      else if (attacker.cls === "mage" || attacker.cls === "hexer") sfx.fire();
      else sfx.sword();
      if (ev.kind === "miss") {
        sfx.miss();
        addFloater(state, defender, "MISS", "#cfd8e3");
        log(state, `${attacker.name} strikes at ${defender.name} — ${ev.note}.`, "bad");
      } else {
        defender.flash = 0.9;
        sfx.hurt();
        addFloater(state, defender, (ev.crit ? "CRIT " : "") + "-" + ev.damage,
          ev.crit ? "#ffd23c" : "#ff7a5c", ev.crit);
        burst(state, defender, ev.magic ? "#ff9a3c" : "#e8eef4", ev.crit ? 24 : 13);
        if (attacker.side === "hero") state.stats.damageDealt += ev.damage;
        log(state, `${attacker.name} hits ${defender.name} for ${ev.damage}` +
          (ev.crit ? " — a critical blow!" : ".") +
          (ev.killed ? ` ${defender.name} falls!` : ""),
          attacker.side === "hero" ? "good" : "bad");
        if (ev.killed) {
          sfx.death();
          if (defender.side === "enemy") state.stats.kills += 1;
          else state.stats.heroesLost += 1;
        }
      }
      enqueue({
        dur: 170,
        tick: (k) => { attacker.lungeX = dx * (1 - k); attacker.lungeY = dy * (1 - k); },
        done: () => {
          attacker.lungeX = 0;
          attacker.lungeY = 0;
          if (done) done(ev);
        },
      });
    },
  });
}

// Attack plus the defender's counter, then hand the turn on.
function fullExchange(state, attacker, defender, options, done) {
  strikeTheatre(state, attacker, defender, options, (ev) => {
    const distance = manhattan(attacker, defender);
    const canCounter = defender.alive && !options.noCounter &&
      distance >= defender.range[0] && distance <= defender.range[1];
    if (!canCounter || checkEnd(state)) {
      if (done) done();
      return;
    }
    waitStep(240, () => strikeTheatre(state, defender, attacker, {}, () => {
      if (done) done();
    }));
  });
}

function finishActivation(state) {
  const u = actor(state);
  if (u) u.acted = true;
  state.phase = "animating";
  waitStep(260, () => advance(state));
}

// --- Enemy activations ------------------------------------------------------

function queueEnemy(state, enemy) {
  waitStep(420, () => {
    if (!enemy.alive || checkEnd(state)) { advance(state); return; }
    const plan = planActivation(state.units, enemy, state.round);
    const { cameFrom } = movementRange(state.units, enemy);
    const path = pathTo(cameFrom, enemy, plan.stop.x, plan.stop.y);
    enemy.x = plan.stop.x;
    enemy.y = plan.stop.y;
    moveAlong(state, enemy, path, () => {
      if (plan.target && plan.target.alive) {
        fullExchange(state, enemy, plan.target, {}, () => finishActivation(state));
      } else {
        log(state, `${enemy.name} advances through the ${terrainAt(enemy.x, enemy.y).name.toLowerCase()}.`);
        finishActivation(state);
      }
    });
  });
}

// --- Player choices ---------------------------------------------------------

export function abilityReady(unit) {
  return unit.cooldown <= 0;
}

export function abilityTargets(state, unit) {
  if (unit.cls === "archer") {
    return targetsFrom(state.units, unit, unit.x, unit.y, [unit.range[0], unit.range[1] + 1]);
  }
  if (unit.cls === "cleric") {
    return living(state.units, "hero").filter(
      (ally) => ally.hp < ally.maxHp && manhattan(unit, ally) <= 2);
  }
  if (unit.cls === "mage") {
    return ringTiles(unit.x, unit.y, 1, 3);
  }
  return [];
}

function doMove(state, tx, ty) {
  const u = actor(state);
  state.preMove = { x: u.x, y: u.y };
  const path = pathTo(state.cameFrom, u, tx, ty);
  u.x = tx;
  u.y = ty;
  state.moved = true;
  state.phase = "animating";
  moveAlong(state, u, path, () => {
    state.phase = "action";
    state.targets = targetsFrom(state.units, u);
    state.forecast = null;
  });
}

function undoMove(state) {
  const u = actor(state);
  if (!state.preMove) return;
  u.x = state.preMove.x;
  u.y = state.preMove.y;
  u.drawX = u.x;
  u.drawY = u.y;
  state.moved = false;
  state.preMove = null;
  state.phase = "move";
  refreshMove(state);
}

function doAttack(state, defender, options = {}) {
  const u = actor(state);
  state.phase = "animating";
  state.forecast = null;
  if (options.ability) u.cooldown = ABILITY_COOLDOWN;
  fullExchange(state, u, defender, options, () => finishActivation(state));
}

function doAbility(state, tileOrUnit) {
  const u = actor(state);
  state.phase = "animating";
  state.forecast = null;
  u.cooldown = ABILITY_COOLDOWN;
  if (u.cls === "knight") {
    const covered = applyShieldwall(state.units, u);
    sfx.shield();
    for (const ally of covered) {
      addFloater(state, ally, "⛨ +4 DEF", "#9fd0ff");
      burst(state, ally, "#9fd0ff", 10, 1.6);
    }
    log(state, `${u.name} raises the Shieldwall over ${covered.map((a) => a.name).join(", ")}.`, "good");
    waitStep(520, () => finishActivation(state));
  } else if (u.cls === "archer") {
    doAttack(state, tileOrUnit, { piercing: true, ability: true });
  } else if (u.cls === "cleric") {
    const ev = applyMend(u, tileOrUnit);
    sfx.heal();
    addFloater(state, tileOrUnit, "+" + ev.damage, "#8fe388", true);
    burst(state, tileOrUnit, "#8fe388", 18, 1.8);
    log(state, `${u.name} mends ${tileOrUnit.name} for ${ev.damage} HP.`, "good");
    waitStep(560, () => finishActivation(state));
  } else if (u.cls === "mage") {
    const { x, y } = tileOrUnit;
    sfx.fire();
    for (const t of emberfallTiles(x, y)) {
      burst(state, { drawX: t.x, drawY: t.y, id: t.x * 7 + t.y }, "#ff9a3c", 12, 2.8);
    }
    const events = applyEmberfall(state.units, x, y);
    for (const ev of events) {
      ev.defender.flash = 0.9;
      addFloater(state, ev.defender, "-" + ev.damage, "#ffb03c", true);
      state.stats.damageDealt += ev.damage;
      if (ev.killed) { state.stats.kills += 1; sfx.death(); }
    }
    log(state, events.length
      ? `${u.name} calls Emberfall — ${events.length} foe${events.length > 1 ? "s" : ""} burned for ${EMBERFALL_DAMAGE}.`
      : `${u.name} calls Emberfall on empty ground.`, events.length ? "good" : "bad");
    waitStep(640, () => finishActivation(state));
  }
}

export function menuActions(state) {
  const u = actor(state);
  if (!u || u.side !== "hero") return [];
  const actions = [];
  const targets = targetsFrom(state.units, u);
  actions.push({
    id: "attack", label: "⚔ Attack", hint: targets.length ? targets.length + " in range" : "none in range",
    enabled: targets.length > 0,
  });
  const c = CLASSES[u.cls];
  const ready = abilityReady(u);
  const usable = u.cls === "knight" || abilityTargets(state, u).length > 0;
  actions.push({
    id: "ability", label: "✦ " + c.ability,
    hint: ready ? c.abilityText : "ready in " + u.cooldown + " round" + (u.cooldown > 1 ? "s" : ""),
    enabled: ready && usable,
  });
  actions.push({ id: "wait", label: "◷ Wait", hint: "end this activation", enabled: true });
  if (state.moved) actions.push({ id: "undo", label: "↩ Undo move", hint: "back to choosing", enabled: true });
  return actions;
}

function chooseAction(state, id) {
  const u = actor(state);
  if (id === "attack") {
    state.phase = "target";
    state.targets = targetsFrom(state.units, u);
    sfx.select();
  } else if (id === "ability") {
    if (u.cls === "knight") doAbility(state, null);
    else {
      state.phase = "ability";
      state.abilityTiles = abilityTargets(state, u);
      sfx.select();
    }
  } else if (id === "wait") {
    log(state, `${u.name} holds position.`);
    finishActivation(state);
  } else if (id === "undo") {
    undoMove(state);
  }
}

// --- Input ------------------------------------------------------------------

export function tileFromPoint(px, py) {
  const x = Math.floor((px - BOARD_X) / 72);
  const y = Math.floor((py - BOARD_Y) / 72);
  return x >= 0 && y >= 0 && x < 12 && y < 8 ? { x, y } : null;
}

export function hoverAt(state, px, py) {
  state.hover = tileFromPoint(px, py);
  updateForecast(state);
}

function updateForecast(state) {
  const u = actor(state);
  state.forecast = null;
  if (!u || u.side !== "hero" || !state.hover) return;
  const target = unitAt(state.units, state.hover.x, state.hover.y);
  if (!target || target.side === "hero") return;
  if (state.phase === "target" && state.targets.includes(target)) {
    state.forecast = { attacker: u, defender: target, ...exchangeForecast(u, target) };
  } else if (state.phase === "ability" && u.cls === "archer" &&
    state.abilityTiles.includes(target)) {
    state.forecast = {
      attacker: u, defender: target, piercing: true,
      ...exchangeForecast(u, target, { piercing: true }),
    };
  } else if (state.phase === "move" && state.targets.includes(target)) {
    state.forecast = { attacker: u, defender: target, ...exchangeForecast(u, target) };
  }
}

export function clickAt(state, px, py) {
  wakeAudio();
  if (state.screen === "title") {
    startBattle(state);
    return;
  }
  if (state.screen === "victory" || state.screen === "defeat") {
    Object.assign(state, newGame());
    return;
  }
  const button = state.buttons.find(
    (b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (button && button.enabled) {
    chooseAction(state, button.id);
    return;
  }
  const tile = tileFromPoint(px, py);
  if (!tile) return;
  state.cursor = tile;
  const u = actor(state);
  if (!u || u.side !== "hero") return;
  const clicked = unitAt(state.units, tile.x, tile.y);

  if (state.phase === "move") {
    if (clicked && clicked.side === "enemy" && state.targets.includes(clicked)) {
      doAttack(state, clicked);
    } else if (state.stops.has(key(tile.x, tile.y))) {
      if (tile.x === u.x && tile.y === u.y) {
        state.phase = "action";
        state.targets = targetsFrom(state.units, u);
      } else doMove(state, tile.x, tile.y);
    }
  } else if (state.phase === "target") {
    if (clicked && state.targets.includes(clicked)) doAttack(state, clicked);
    else state.phase = "action";
  } else if (state.phase === "ability") {
    if (u.cls === "mage") {
      if (state.abilityTiles.some((t) => t.x === tile.x && t.y === tile.y)) {
        doAbility(state, tile);
      } else state.phase = "action";
    } else if (clicked && state.abilityTiles.includes(clicked)) {
      doAbility(state, clicked);
    } else state.phase = "action";
  }
  updateForecast(state);
}

export function pressKey(state, name) {
  wakeAudio();
  if (state.screen === "title") {
    if (name === "Enter" || name === " ") startBattle(state);
    return;
  }
  if (state.screen === "victory" || state.screen === "defeat") {
    if (name === "Enter" || name === "r" || name === "R") Object.assign(state, newGame());
    return;
  }
  const u = actor(state);
  const moves = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
  };
  if (moves[name]) {
    const [dx, dy] = moves[name];
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + dx)),
      y: Math.max(0, Math.min(7, state.cursor.y + dy)),
    };
    state.hover = state.cursor;
    updateForecast(state);
    return;
  }
  if (!u || u.side !== "hero") return;
  if (name === "Enter" || name === " ") {
    clickAt(state, BOARD_X + state.cursor.x * 72 + 36, BOARD_Y + state.cursor.y * 72 + 36);
  } else if (name === "Escape") {
    if (state.phase === "target" || state.phase === "ability") state.phase = "action";
    else if (state.phase === "action" && state.moved) undoMove(state);
  } else if (state.phase === "action" || state.phase === "move") {
    const actions = menuActions(state);
    const index = ["1", "2", "3", "4"].indexOf(name);
    if (index >= 0 && actions[index] && actions[index].enabled) {
      if (state.phase === "move" && actions[index].id !== "wait") {
        state.phase = "action";
      }
      chooseAction(state, actions[index].id);
    }
  }
}
