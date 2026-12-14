// sprites.js — all of the art is drawn with canvas paths at runtime:
// terrain tiles with texture, and unit silhouettes you can tell apart
// across the board by shape alone, not just colour.

import { CLASSES } from "./data.js";
import { tileHash } from "./rng.js";

export const TILE = 72;

const GRASS_A = "#5d7d3c";
const GRASS_B = "#557539";
const ASH = "#8a7a5f";

export function drawTerrain(ctx, glyph, x, y, px, py, time) {
  const s = TILE;
  ctx.save();
  ctx.translate(px, py);
  // Base coat: meadow checker, ashier toward the warband's bank.
  const east = x >= 8;
  ctx.fillStyle = (x + y) % 2 === 0 ? GRASS_A : GRASS_B;
  if (east) ctx.fillStyle = (x + y) % 2 === 0 ? "#6d7a3e" : "#647238";
  if (glyph === "S") ctx.fillStyle = "#a08b62";
  if (glyph === "W") ctx.fillStyle = "#2e5f7a";
  if (glyph === "R") ctx.fillStyle = "#7d7a72";
  ctx.fillRect(0, 0, s, s);
  speckle(ctx, x, y, glyph);
  if (glyph === "F") drawPines(ctx, x, y);
  else if (glyph === "H") drawHill(ctx);
  else if (glyph === "W") drawWater(ctx, x, y, time);
  else if (glyph === "B") drawBridge(ctx);
  else if (glyph === "R") drawFort(ctx, x, y);
  else if (glyph === "S") drawShore(ctx, x, y);
  ctx.strokeStyle = "rgba(20, 26, 14, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, s - 1, s - 1);
  ctx.restore();
}

function speckle(ctx, x, y, glyph) {
  const s = TILE;
  for (let i = 0; i < 14; i++) {
    const hx = tileHash(x, y, i * 3 + 1) * s;
    const hy = tileHash(x, y, i * 3 + 2) * s;
    ctx.fillStyle = glyph === "W" ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.13)";
    ctx.fillRect(hx, hy, 2.4, 2.4);
  }
  if (glyph === "." && tileHash(x, y, 77) > 0.72) {
    // A lone tuft of ember-red poppies on some meadow tiles.
    ctx.fillStyle = "#c8543a";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(12 + tileHash(x, y, 80 + i) * 48, 12 + tileHash(x, y, 90 + i) * 48, 2.2, 0, 7);
      ctx.fill();
    }
  }
}

function pine(ctx, cx, baseY, h, shade) {
  ctx.fillStyle = "#4a3520";
  ctx.fillRect(cx - 2, baseY - 6, 4, 7);
  ctx.fillStyle = shade;
  for (let i = 0; i < 3; i++) {
    const w = h * (0.52 - i * 0.13);
    const top = baseY - h + i * h * 0.26;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, top + h * 0.34);
    ctx.lineTo(cx, top);
    ctx.lineTo(cx + w / 2, top + h * 0.34);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPines(ctx, x, y) {
  ctx.fillStyle = "rgba(24, 46, 24, 0.55)";
  ctx.fillRect(0, 0, TILE, TILE);
  pine(ctx, 20 + tileHash(x, y, 5) * 8, 52, 44, "#2c5230");
  pine(ctx, 48 - tileHash(x, y, 6) * 8, 58, 50, "#234a29");
  pine(ctx, 36, 34, 34, "#35663a");
}

function drawHill(ctx) {
  ctx.fillStyle = "#8f7a4e";
  ctx.beginPath();
  ctx.ellipse(36, 46, 30, 20, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#a68c5a";
  ctx.beginPath();
  ctx.ellipse(36, 40, 24, 15, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(70, 52, 26, 0.8)";
  ctx.lineWidth = 2.4;
  for (const dy of [-6, 2]) {
    ctx.beginPath();
    ctx.moveTo(24, 38 + dy);
    ctx.lineTo(36, 30 + dy);
    ctx.lineTo(48, 38 + dy);
    ctx.stroke();
  }
}

function drawWater(ctx, x, y, time) {
  const drift = (time * 0.02 + tileHash(x, y, 3) * 20) % 24;
  ctx.strokeStyle = "rgba(190, 225, 245, 0.55)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    const wy = 14 + row * 22;
    ctx.beginPath();
    for (let wx = -24; wx <= TILE; wx += 6) {
      const yy = wy + Math.sin((wx + drift * 2 + row * 9) * 0.22) * 2.4;
      if (wx === -24) ctx.moveTo(wx + drift, yy);
      else ctx.lineTo(wx + drift, yy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(0, 0, TILE, 8);
}

function drawBridge(ctx) {
  ctx.fillStyle = "#2e5f7a";
  ctx.fillRect(0, 0, TILE, TILE);
  ctx.fillStyle = "#8a6a42";
  ctx.fillRect(0, 8, TILE, TILE - 16);
  ctx.fillStyle = "#77572f";
  for (let i = 0; i < 6; i++) ctx.fillRect(i * 12 + 1, 8, 2, TILE - 16);
  ctx.fillStyle = "#5d4426";
  ctx.fillRect(0, 8, TILE, 5);
  ctx.fillRect(0, TILE - 13, TILE, 5);
  ctx.fillStyle = "#3f2d18";
  for (const bx of [4, 34, 64]) {
    ctx.beginPath(); ctx.arc(bx, 10.5, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(bx, TILE - 10.5, 2.2, 0, 7); ctx.fill();
  }
}

function drawFort(ctx, x, y) {
  ctx.strokeStyle = "rgba(40, 38, 34, 0.55)";
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(0, i * 24); ctx.lineTo(TILE, i * 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i * 24 + ((y + i) % 2) * 8, 0); ctx.lineTo(i * 24, TILE); ctx.stroke();
  }
  // Broken battlement along the top edge.
  ctx.fillStyle = "#948f83";
  for (let i = 0; i < 4; i++) {
    if (tileHash(x, y, 40 + i) > 0.25) ctx.fillRect(3 + i * 18, 0, 12, 9);
  }
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(0, TILE - 7, TILE, 7);
}

function drawShore(ctx, x, y) {
  ctx.fillStyle = "rgba(46, 95, 122, 0.5)";
  ctx.beginPath();
  ctx.ellipse(36, 66, 38, 12, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#7c6a4a";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(8 + tileHash(x, y, 50 + i) * 56, 10 + tileHash(x, y, 60 + i) * 40, 3, 0, 7);
    ctx.fill();
  }
}

// --- Units ---------------------------------------------------------------

export function drawUnit(ctx, unit, cx, cy, time, options = {}) {
  const c = CLASSES[unit.cls];
  const big = unit.cls === "warlord" || unit.cls === "brute";
  const scale = (big ? 1.16 : 1) * (options.scale || 1);
  ctx.save();
  ctx.translate(cx, cy);
  if (unit.deathFade > 0) ctx.globalAlpha = Math.max(0, 1 - unit.deathFade);
  // Ground shadow and team ring.
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath(); ctx.ellipse(0, 24 * scale, 17 * scale, 6 * scale, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = unit.side === "hero" ? "#7ec3ff" : "#ff8a6b";
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 24 * scale, 18 * scale, 6.5 * scale, 0, 0, 7); ctx.stroke();
  const bob = Math.sin(time * 0.004 + unit.id * 1.7) * 1.4;
  ctx.translate(unit.lungeX || 0, (unit.lungeY || 0) + bob);
  ctx.scale(scale, scale);
  drawBody(ctx, unit, c);
  drawGear(ctx, unit, c);
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(0, 2, 17, 27, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (unit.acted && unit.alive && !options.fresh) {
    ctx.fillStyle = "rgba(28, 28, 34, 0.42)";
    ctx.beginPath(); ctx.ellipse(0, 2, 18, 28, 0, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (!options.noBars) drawHealthBar(ctx, unit, cx, cy - 40 * scale);
}

function drawBody(ctx, unit, c) {
  // Cloak: a tapered trapezoid, wider for the big frames.
  const wide = unit.cls === "brute" || unit.cls === "warlord" ? 19 : 15;
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(-wide, 24);
  ctx.quadraticCurveTo(-wide - 2, -2, -8, -14);
  ctx.lineTo(8, -14);
  ctx.quadraticCurveTo(wide + 2, -2, wide, 24);
  ctx.closePath();
  ctx.fill();
  // Trim down the front and a belt.
  ctx.fillStyle = c.trim;
  ctx.fillRect(-2, -13, 4, 36);
  ctx.fillStyle = "rgba(30, 20, 12, 0.85)";
  ctx.fillRect(-wide + 2, 8, (wide - 2) * 2, 4);
  ctx.fillStyle = "#d9b45b";
  ctx.fillRect(-3, 8, 6, 4);
  // Head.
  ctx.fillStyle = "#e8b98d";
  ctx.beginPath(); ctx.arc(0, -21, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.arc(0, -18, 8.5, 0.15, Math.PI - 0.15); ctx.fill();
}

function drawGear(ctx, unit, c) {
  ctx.lineCap = "round";
  switch (unit.cls) {
    case "knight": {
      ctx.fillStyle = "#b9c4cf"; // helm
      ctx.beginPath(); ctx.arc(0, -23, 9.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-9.5, -23, 19, 4);
      ctx.strokeStyle = "#c8543a"; ctx.lineWidth = 3.4; // plume
      ctx.beginPath(); ctx.moveTo(0, -32); ctx.quadraticCurveTo(7, -36, 11, -30); ctx.stroke();
      ctx.fillStyle = "#8fa5ba"; // shield
      ctx.beginPath();
      ctx.moveTo(-19, -8); ctx.lineTo(-8, -8); ctx.lineTo(-8, 8);
      ctx.quadraticCurveTo(-13, 15, -19, 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#e8eef4"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13.5, -6); ctx.lineTo(-13.5, 9); ctx.stroke();
      sword(ctx, 15, 2, -0.5);
      break;
    }
    case "archer": {
      ctx.fillStyle = "#33582f"; // hood
      ctx.beginPath(); ctx.arc(0, -22, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(0, -36); ctx.lineTo(10, -22); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 3; // bow
      ctx.beginPath(); ctx.arc(16, -2, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = "rgba(240,240,230,0.9)"; ctx.lineWidth = 1.2;
      const bx = 16 + Math.cos(1.25) * 17, by = Math.sin(1.25) * 17;
      ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(bx, -2 + by); ctx.stroke();
      ctx.strokeStyle = "#d9c9a0"; ctx.lineWidth = 2; // arrow
      ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(26, -2); ctx.stroke();
      break;
    }
    case "mage": {
      ctx.fillStyle = "#5b3a7d"; // pointed hat, bent tip
      ctx.beginPath();
      ctx.moveTo(-11, -25); ctx.quadraticCurveTo(-2, -46, 9, -50);
      ctx.quadraticCurveTo(4, -38, 11, -25); ctx.closePath(); ctx.fill();
      ctx.fillRect(-13, -27, 26, 4);
      staff(ctx, 16, "#ff9a3c", 6);
      break;
    }
    case "cleric": {
      ctx.strokeStyle = "#f4d878"; ctx.lineWidth = 2.6; // halo circlet
      ctx.beginPath(); ctx.ellipse(0, -31, 9, 3.4, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = "#8a6a42"; ctx.lineWidth = 3.4; // mace
      ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(20, -12); ctx.stroke();
      ctx.fillStyle = "#c9cfd6";
      ctx.beginPath(); ctx.arc(20.5, -15, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = "#f4d878";
      ctx.beginPath(); ctx.arc(20.5, -15, 2.2, 0, 7); ctx.fill();
      break;
    }
    case "brute": {
      ctx.fillStyle = "#5d4a38"; // bare shoulders
      ctx.beginPath(); ctx.ellipse(-15, -12, 8, 6, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(15, -12, 8, 6, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "#6e4f30"; ctx.lineWidth = 4; // axe haft
      ctx.beginPath(); ctx.moveTo(13, 12); ctx.lineTo(22, -18); ctx.stroke();
      ctx.fillStyle = "#b9c4cf"; // axe head
      ctx.beginPath();
      ctx.moveTo(22, -24); ctx.quadraticCurveTo(34, -20, 33, -8);
      ctx.quadraticCurveTo(27, -13, 21, -12); ctx.closePath(); ctx.fill();
      break;
    }
    case "skirmisher": {
      ctx.fillStyle = "#6e4525"; // hood
      ctx.beginPath(); ctx.arc(0, -22, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(2, -34); ctx.lineTo(10, -22); ctx.closePath(); ctx.fill();
      dagger(ctx, -15, 4, 0.7);
      dagger(ctx, 15, 4, -0.7);
      break;
    }
    case "hexer": {
      ctx.fillStyle = "#33284a"; // tall crooked hat
      ctx.beginPath();
      ctx.moveTo(-10, -25); ctx.lineTo(-3, -48); ctx.lineTo(6, -42); ctx.lineTo(10, -25);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-12, -27, 24, 4);
      staff(ctx, 16, "#8fe388", 5.4);
      break;
    }
    case "warlord": {
      ctx.fillStyle = "#3d3d46"; // horned helm
      ctx.beginPath(); ctx.arc(0, -23, 10, Math.PI, 0); ctx.fill();
      ctx.fillRect(-10, -23, 20, 5);
      ctx.strokeStyle = "#e3d3ae"; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(-9, -27); ctx.quadraticCurveTo(-19, -30, -20, -40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, -27); ctx.quadraticCurveTo(19, -30, 20, -40); ctx.stroke();
      ctx.fillStyle = "#8c1f2f"; // cape clasp
      ctx.beginPath(); ctx.arc(0, -12, 4, 0, 7); ctx.fill();
      sword(ctx, 17, 4, -0.35, 1.25);
      break;
    }
  }
}

function sword(ctx, x, y, tilt, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.strokeStyle = "#dfe6ec"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.stroke();
  ctx.strokeStyle = "#d9b45b"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(5, -2); ctx.stroke();
  ctx.strokeStyle = "#5d4426";
  ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 5); ctx.stroke();
  ctx.restore();
}

function dagger(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.strokeStyle = "#dfe6ec"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -13); ctx.stroke();
  ctx.strokeStyle = "#5d4426"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 5); ctx.stroke();
  ctx.restore();
}

function staff(ctx, x, orbColor, orbR) {
  ctx.strokeStyle = "#6e4f30"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x + 2, -26); ctx.stroke();
  const glow = ctx.createRadialGradient(x + 2, -30, 1, x + 2, -30, orbR * 2.6);
  glow.addColorStop(0, orbColor);
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x + 2, -30, orbR * 2.6, 0, 7); ctx.fill();
  ctx.fillStyle = orbColor;
  ctx.beginPath(); ctx.arc(x + 2, -30, orbR, 0, 7); ctx.fill();
}

export function drawHealthBar(ctx, unit, cx, topY) {
  const w = 46, h = 6;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "rgba(10, 10, 12, 0.72)";
  ctx.fillRect(cx - w / 2 - 1, topY - 1, w + 2, h + 2);
  ctx.fillStyle = frac > 0.5 ? "#69c24a" : frac > 0.25 ? "#e0b73c" : "#d84a35";
  ctx.fillRect(cx - w / 2, topY, w * frac, h);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(String(unit.hp), cx, topY - 3);
  if (unit.guardBonus > 0) {
    ctx.fillStyle = "#9fd0ff";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText("⛨", cx + w / 2 + 8, topY + 6);
  }
}
