// render.js — one frame of Emberfall Tactics: the board with its overlays,
// the turn-order strip, the side panel with forecast and action menu,
// and the title / victory / defeat screens.

import { COLS, ROWS, CLASSES, OBJECTIVE } from "./data.js";
import { terrainGlyph, terrainAt, unitAt, living, key } from "./board.js";
import { drawTerrain, drawUnit, TILE } from "./sprites.js";
import { actor, menuActions, BOARD_X, BOARD_Y, PANEL_X } from "./game.js";
import { emberfallTiles } from "./combat.js";
import { isMuted } from "./audio.js";

const PARCHMENT = "#e8dcc0";
const GOLD = "#d9b45b";
const INK = "#241a10";

export function render(ctx, state) {
  state.buttons = [];
  ctx.fillStyle = "#1d1712";
  ctx.fillRect(0, 0, 1280, 720);
  if (state.screen === "title") return drawTitle(ctx, state);
  drawTopBar(ctx, state);
  drawBoard(ctx, state);
  drawPanel(ctx, state);
  drawBottomBar(ctx, state);
  if (state.banner) drawBanner(ctx, state);
  if (state.screen === "victory" || state.screen === "defeat") drawEndScreen(ctx, state);
}

function text(ctx, str, x, y, size, color = PARCHMENT, align = "left", bold = false) {
  ctx.fillStyle = color;
  ctx.font = (bold ? "bold " : "") + size + "px Georgia, serif";
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function panelBox(ctx, x, y, w, h, fill = "rgba(36, 26, 16, 0.92)") {
  ctx.fillStyle = fill;
  ctx.strokeStyle = "#6b4f2a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

// --- Top bar: title, round, and the turn order ------------------------------

function drawTopBar(ctx, state) {
  panelBox(ctx, 12, 8, 1256, 60);
  text(ctx, "EMBERFALL TACTICS", 28, 36, 24, GOLD, "left", true);
  text(ctx, "The Ashen Ford", 28, 58, 14, "#b8a67e");
  text(ctx, "TURN ORDER", 300, 24, 11, "#b8a67e", "left", true);
  const chipW = 52;
  state.order.forEach((id, i) => {
    const u = state.units.find((x) => x.id === id);
    if (!u) return;
    const x = 300 + i * chipW;
    const current = i === state.turnPos && state.screen === "battle";
    ctx.fillStyle = current ? "#5a4322" : "rgba(0,0,0,0.35)";
    ctx.strokeStyle = current ? GOLD : u.side === "hero" ? "#3f6fb5" : "#a33b32";
    ctx.lineWidth = current ? 3 : 1.6;
    ctx.beginPath();
    ctx.roundRect(x, 28, chipW - 6, 36, 6);
    ctx.fill();
    ctx.stroke();
    if (u.alive) {
      drawUnit(ctx, u, x + (chipW - 6) / 2, 44, state.time,
        { scale: 0.52, noBars: true, fresh: true });
    } else {
      text(ctx, "✕", x + (chipW - 6) / 2, 52, 18, "#8a7a5f", "center", true);
    }
    if (u.acted && u.alive && !current) {
      ctx.fillStyle = "rgba(20,16,12,0.55)";
      ctx.beginPath();
      ctx.roundRect(x, 28, chipW - 6, 36, 6);
      ctx.fill();
    }
  });
  const heroes = living(state.units, "hero").length;
  const foes = living(state.units, "enemy").length;
  text(ctx, "Round " + state.round, 1252, 34, 22, PARCHMENT, "right", true);
  text(ctx, `Heroes ${heroes} · Warband ${foes}`, 1252, 58, 14, "#b8a67e", "right");
}

// --- Board ------------------------------------------------------------------

function tileRect(x, y) {
  return { px: BOARD_X + x * TILE, py: BOARD_Y + y * TILE };
}

function drawBoard(ctx, state) {
  ctx.save();
  ctx.strokeStyle = "#6b4f2a";
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, COLS * TILE + 4, ROWS * TILE + 4);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const { px, py } = tileRect(x, y);
      drawTerrain(ctx, terrainGlyph(x, y), x, y, px, py, state.time);
    }
  }
  drawOverlays(ctx, state);
  const sorted = [...state.units].sort((a, b) => a.drawY - b.drawY);
  for (const u of sorted) {
    if (!u.alive && u.deathFade >= 1) continue;
    const cx = BOARD_X + u.drawX * TILE + TILE / 2;
    const cy = BOARD_Y + u.drawY * TILE + TILE / 2 + 6;
    drawUnit(ctx, u, cx, cy, state.time);
    if (actor(state) === u && state.screen === "battle") {
      const pulse = 3 + Math.sin(state.time * 0.008) * 1.6;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 24, 22 + pulse, 8 + pulse * 0.4, 0, 0, 7);
      ctx.stroke();
      text(ctx, "▼", cx, cy - 58 - pulse, 16, GOLD, "center", true);
    }
  }
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();
}

function fillTile(ctx, x, y, style) {
  const { px, py } = tileRect(x, y);
  ctx.fillStyle = style;
  ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
}

function ringTile(ctx, x, y, style, width = 3) {
  const { px, py } = tileRect(x, y);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
}

function drawOverlays(ctx, state) {
  const u = actor(state);
  if (!u || u.side !== "hero" || state.screen !== "battle") return;
  if (state.phase === "move") {
    for (const t of state.threat) fillTile(ctx, t.x, t.y, "rgba(216, 74, 53, 0.24)");
    for (const stop of state.stops.values()) {
      fillTile(ctx, stop.x, stop.y, "rgba(84, 160, 255, 0.34)");
      ringTile(ctx, stop.x, stop.y, "rgba(160, 210, 255, 0.75)", 1.6);
    }
    for (const target of state.targets) ringTile(ctx, target.x, target.y, "#ff5c39", 3.4);
  }
  if (state.phase === "target") {
    for (const target of state.targets) {
      fillTile(ctx, target.x, target.y, "rgba(216, 74, 53, 0.30)");
      ringTile(ctx, target.x, target.y, "#ff5c39", 3.4);
    }
  }
  if (state.phase === "ability") {
    if (u.cls === "mage") {
      for (const t of state.abilityTiles) fillTile(ctx, t.x, t.y, "rgba(255, 154, 60, 0.22)");
      if (state.hover && state.abilityTiles.some(
        (t) => t.x === state.hover.x && t.y === state.hover.y)) {
        for (const t of emberfallTiles(state.hover.x, state.hover.y)) {
          if (t.x >= 0 && t.y >= 0 && t.x < COLS && t.y < ROWS) {
            fillTile(ctx, t.x, t.y, "rgba(255, 110, 30, 0.45)");
            ringTile(ctx, t.x, t.y, "#ffb03c", 2.4);
          }
        }
      }
    } else {
      for (const target of state.abilityTiles) {
        const colour = u.cls === "cleric" ? "#8fe388" : "#ff5c39";
        fillTile(ctx, target.x, target.y, "rgba(255,255,255,0.14)");
        ringTile(ctx, target.x, target.y, colour, 3.4);
      }
    }
  }
  if (state.hover) ringTile(ctx, state.hover.x, state.hover.y, "rgba(255,255,255,0.85)", 2.2);
  ringTile(ctx, state.cursor.x, state.cursor.y, "rgba(217, 180, 91, 0.9)", 2.2);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const cx = BOARD_X + p.x * TILE + TILE / 2;
    const cy = BOARD_Y + p.y * TILE + TILE / 2;
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(cx, cy, p.size, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    const cx = BOARD_X + (f.x + f.drift * f.t / 400) * TILE + TILE / 2;
    const cy = BOARD_Y + f.y * TILE - 6 - f.t * 0.045;
    ctx.globalAlpha = f.t < 850 ? 1 : 1 - (f.t - 850) / 300;
    ctx.font = "bold " + (f.big ? 27 : 20) + "px Georgia, serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(20, 14, 8, 0.9)";
    ctx.strokeText(f.text, cx, cy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, state) {
  const b = state.banner;
  const k = b.t < 220 ? b.t / 220 : b.t > b.dur - 320 ? (b.dur - b.t) / 320 : 1;
  ctx.globalAlpha = Math.max(0, Math.min(1, k));
  panelBox(ctx, 340, 300, 600, 104, "rgba(24, 17, 11, 0.94)");
  text(ctx, b.text, 640, 348, 40, GOLD, "center", true);
  if (b.sub) text(ctx, b.sub, 640, 382, 17, PARCHMENT, "center");
  ctx.globalAlpha = 1;
}

// --- Side panel ---------------------------------------------------------------

function drawPanel(ctx, state) {
  panelBox(ctx, PANEL_X, BOARD_Y, 372, ROWS * TILE);
  const u = actor(state);
  let y = BOARD_Y + 16;
  if (u && state.screen === "battle") y = drawUnitCard(ctx, state, u, y, true);
  if (state.forecast) {
    y = drawForecast(ctx, state, y + 8);
  } else if (state.hover) {
    const hovered = unitAt(state.units, state.hover.x, state.hover.y);
    if (hovered && hovered !== u) y = drawUnitCard(ctx, state, hovered, y + 8, false);
    else y = drawTerrainCard(ctx, state, y + 8);
  }
  if (u && u.side === "hero" && (state.phase === "move" || state.phase === "action" ||
      state.phase === "target" || state.phase === "ability")) {
    y = drawMenu(ctx, state, y + 10);
  }
  drawLog(ctx, state, BOARD_Y + ROWS * TILE - 148);
}

function drawUnitCard(ctx, state, unit, y, isActor) {
  const c = CLASSES[unit.cls];
  const x = PANEL_X + 14;
  const w = 372 - 28;
  panelBox(ctx, x, y, w, 118, isActor ? "rgba(58, 42, 20, 0.95)" : "rgba(0,0,0,0.35)");
  drawUnit(ctx, unit, x + 44, y + 62, state.time, { scale: 1.05, noBars: true, fresh: true });
  text(ctx, unit.name, x + 86, y + 30, 22, unit.side === "hero" ? "#a8d4ff" : "#ffb59d", "left", true);
  text(ctx, c.title + (isActor ? " — acting now" : ""), x + 86, y + 50, 14, "#b8a67e");
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(x + 86, y + 58, w - 102, 13);
  ctx.fillStyle = frac > 0.5 ? "#69c24a" : frac > 0.25 ? "#e0b73c" : "#d84a35";
  ctx.fillRect(x + 86, y + 58, (w - 102) * frac, 13);
  text(ctx, `HP ${unit.hp}/${unit.maxHp}`, x + 90, y + 69, 12, "#fff", "left", true);
  const ground = terrainAt(unit.x, unit.y);
  text(ctx,
    `ATK ${unit.atk}  DEF ${unit.def}${unit.guardBonus ? "+" + unit.guardBonus : ""}  ` +
    `MOV ${unit.move}  RNG ${unit.range[0]}–${unit.range[1]}  SPD ${unit.speed}`,
    x + 86, y + 90, 14.5, PARCHMENT);
  text(ctx, `On ${ground.name}` +
    (ground.evade ? ` · +${ground.evade} evade` : "") +
    (ground.def ? ` · +${ground.def} def` : "") +
    (unit.cooldown > 0 && unit.side === "hero" ? ` · ✦ ${unit.cooldown} rd` : ""),
    x + 86, y + 108, 13, "#b8a67e");
  return y + 118;
}

function drawTerrainCard(ctx, state, y) {
  const { x: tx, y: ty } = state.hover;
  const ground = terrainAt(tx, ty);
  const x = PANEL_X + 14;
  panelBox(ctx, x, y, 372 - 28, 74, "rgba(0,0,0,0.35)");
  text(ctx, ground.name, x + 14, y + 28, 18, PARCHMENT, "left", true);
  const bits = [];
  bits.push(ground.move >= 99 ? "impassable" : "move cost " + ground.move);
  if (ground.evade) bits.push("+" + ground.evade + " evade");
  if (ground.def) bits.push("+" + ground.def + " def");
  if (ground.heal) bits.push("heals " + ground.heal + "/round");
  text(ctx, bits.join(" · "), x + 14, y + 52, 14, "#b8a67e");
  return y + 74;
}

function drawForecast(ctx, state, y) {
  const f = state.forecast;
  const x = PANEL_X + 14;
  const w = 372 - 28;
  panelBox(ctx, x, y, w, 132, "rgba(74, 30, 20, 0.95)");
  text(ctx, "⚔ FORECAST", x + 14, y + 26, 14, GOLD, "left", true);
  text(ctx, `${f.attacker.name} → ${f.defender.name}` + (f.piercing ? " (piercing)" : ""),
    x + 14, y + 50, 18, PARCHMENT, "left", true);
  text(ctx, `Damage ${f.strike.damage}   Hit ${f.strike.hit}%   Crit ${f.strike.crit}%`,
    x + 14, y + 76, 16, "#ffd9c2");
  if (f.lethal) text(ctx, "☠ This blow kills.", x + 14, y + 100, 15, "#ffd23c", "left", true);
  else if (f.counter) {
    text(ctx, `Counter: ${f.counter.damage} dmg · ${f.counter.hit}% hit`,
      x + 14, y + 100, 15, "#ffb59d");
  } else {
    text(ctx, "No counter — out of their reach.", x + 14, y + 100, 15, "#a8d4a0");
  }
  text(ctx, "Click the target to strike · Esc to step back", x + 14, y + 122, 12.5, "#b8a67e");
  return y + 132;
}

function phasePrompt(state) {
  const u = actor(state);
  if (!u) return "";
  switch (state.phase) {
    case "move": return `${u.name}: click a blue tile to move, or a red-ringed foe to strike.`;
    case "action": return `${u.name} has moved. Choose an action:`;
    case "target": return "Choose a target — hover for the forecast.";
    case "ability":
      return u.cls === "mage" ? "Choose where the fire falls."
        : u.cls === "cleric" ? "Choose an ally to mend."
        : "Choose a target for the piercing shot.";
    default: return "";
  }
}

function drawMenu(ctx, state, y) {
  const x = PANEL_X + 14;
  const w = 372 - 28;
  text(ctx, phasePrompt(state), x, y + 14, 14.5, PARCHMENT);
  let by = y + 26;
  if (state.phase === "move" || state.phase === "action") {
    for (const action of menuActions(state)) {
      const h = 44;
      ctx.fillStyle = action.enabled ? "rgba(90, 67, 34, 0.95)" : "rgba(0,0,0,0.35)";
      ctx.strokeStyle = action.enabled ? GOLD : "#55452c";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x, by, w, h, 7);
      ctx.fill();
      ctx.stroke();
      text(ctx, action.label, x + 14, by + 20, 17,
        action.enabled ? "#ffe9b8" : "#8a7a5f", "left", true);
      text(ctx, action.hint, x + 14, by + 38, 12.5, "#c4b28a");
      state.buttons.push({ ...action, x, y: by, w, h });
      by += h + 8;
    }
  }
  return by;
}

function drawLog(ctx, state, y) {
  const x = PANEL_X + 14;
  text(ctx, "BATTLE LOG", x, y, 11, "#b8a67e", "left", true);
  state.log.slice(0, 6).forEach((entry, i) => {
    const colour = entry.tone === "good" ? "#a8d4a0"
      : entry.tone === "bad" ? "#ffb59d" : "#d8c9a8";
    wrapText(ctx, entry.text, x, y + 20 + i * 21, 372 - 28, 13.5, colour);
  });
}

function wrapText(ctx, str, x, y, maxW, size, colour) {
  ctx.font = size + "px Georgia, serif";
  ctx.fillStyle = colour;
  ctx.textAlign = "left";
  let line = str;
  while (ctx.measureText(line).width > maxW && line.length > 4) {
    line = line.slice(0, -2);
  }
  if (line !== str) line = line.trimEnd() + "…";
  ctx.fillText(line, x, y);
}

function drawBottomBar(ctx, state) {
  panelBox(ctx, 12, 662, 1256, 50);
  text(ctx, "🎯 " + OBJECTIVE, 28, 694, 16, "#ffd9a0", "left", true);
  text(ctx,
    "Mouse or WASD/arrows + Enter · 1–4 actions · Esc back · M " +
    (isMuted() ? "unmute" : "mute"),
    1252, 694, 14.5, "#b8a67e", "right");
}

// --- Title and end screens ----------------------------------------------------

function drawTitle(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, "#241a2e");
  grad.addColorStop(0.55, "#33241a");
  grad.addColorStop(1, "#1d1712");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  // Ember motes drifting up.
  for (let i = 0; i < 46; i++) {
    const px = (i * 173 + state.time * 0.014 * (1 + (i % 5) / 4)) % 1280;
    const py = 720 - ((i * 97 + state.time * 0.03 * (1 + (i % 4) / 3)) % 720);
    ctx.globalAlpha = 0.25 + (i % 4) * 0.14;
    ctx.fillStyle = i % 3 ? "#ff9a3c" : "#ffd23c";
    ctx.beginPath();
    ctx.arc(px, py, 1.6 + (i % 3), 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  text(ctx, "EMBERFALL TACTICS", 640, 128, 64, GOLD, "center", true);
  text(ctx, "— The Ashen Ford —", 640, 168, 26, PARCHMENT, "center");
  text(ctx, "Four heroes. One bridge. Varg the Ashen and his warband hold the far bank.",
    640, 208, 18, "#d8c9a8", "center");
  const heroes = state.units.filter((u) => u.side === "hero");
  const foes = state.units.filter((u) => u.side === "enemy");
  heroes.forEach((u, i) => {
    drawUnit(ctx, u, 300 + i * 120, 330, state.time, { scale: 1.7, noBars: true, fresh: true });
    text(ctx, u.name, 300 + i * 120, 412, 17, "#a8d4ff", "center", true);
    text(ctx, CLASSES[u.cls].title, 300 + i * 120, 434, 13.5, "#b8a67e", "center");
  });
  text(ctx, "⚔", 640, 345, 40, "#ff8a6b", "center", true);
  foes.slice(0, 4).forEach((u, i) => {
    drawUnit(ctx, u, 800 + i * 120, 330, state.time, { scale: 1.7, noBars: true, fresh: true });
    text(ctx, u.name, 800 + i * 120, 412, 17, "#ffb59d", "center", true);
    text(ctx, CLASSES[u.cls].title, 800 + i * 120, 434, 13.5, "#b8a67e", "center");
  });
  panelBox(ctx, 290, 470, 700, 118, "rgba(24, 17, 11, 0.88)");
  text(ctx, "Turn order runs by speed — fastest first, shown up top.", 640, 502, 16.5, PARCHMENT, "center");
  text(ctx, "Blue tiles are your move, the red wash is where you can strike.", 640, 530, 16.5, PARCHMENT, "center");
  text(ctx, "Pinewood and the ruined fort give cover. Hover any foe for the forecast.", 640, 558, 16.5, PARCHMENT, "center");
  const pulse = 0.72 + Math.sin(state.time * 0.005) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, "▶  Click or press Enter to take the ford", 640, 648, 24, "#ffe9b8", "center", true);
  ctx.globalAlpha = 1;
}

function drawEndScreen(ctx, state) {
  ctx.fillStyle = "rgba(12, 9, 7, 0.72)";
  ctx.fillRect(0, 0, 1280, 720);
  const won = state.screen === "victory";
  panelBox(ctx, 340, 168, 600, 384, "rgba(24, 17, 11, 0.97)");
  text(ctx, won ? "🏆 THE FORD IS YOURS" : "💀 THE FORD IS LOST", 640, 248, 42,
    won ? GOLD : "#ff8a6b", "center", true);
  text(ctx, won
    ? "Varg's warband is broken and the bridge stands open."
    : "The warband keeps its toll road. The river runs red.",
    640, 288, 17, PARCHMENT, "center");
  const standing = living(state.units, "hero").length;
  const rows = [
    ["Rounds fought", String(state.round)],
    ["Foes defeated", state.stats.kills + " / 7"],
    ["Heroes standing", standing + " / 4"],
    ["Damage dealt", String(state.stats.damageDealt)],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 470, 344 + i * 38, 18, "#b8a67e");
    text(ctx, value, 810, 344 + i * 38, 18, PARCHMENT, "right", true);
  });
  if (won) {
    const grade = standing === 4 && state.round <= 6 ? "S"
      : standing >= 3 ? "A" : standing === 2 ? "B" : "C";
    text(ctx, "Commander grade: " + grade, 640, 512, 22, "#ffd23c", "center", true);
  }
  text(ctx, "Click or press Enter to play again", 640, 548, 16, "#d8c9a8", "center");
}
