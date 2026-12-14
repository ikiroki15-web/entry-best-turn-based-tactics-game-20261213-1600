// main.js — boot, the frame loop, mouse and keyboard wiring, and the
// staged scenes (?scene=move / forecast / battle / victory) the maker
// uses to photograph the game at its most complete.

import {
  newGame, startBattle, update, clickAt, hoverAt, pressKey, actor,
} from "./game.js";
import { render } from "./render.js";
import { movementRange, threatTiles, targetsFrom } from "./board.js";
import { exchangeForecast } from "./combat.js";
import { toggleMute } from "./audio.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
if (!ctx) document.body.classList.add("no-canvas");

const params = new URLSearchParams(location.search);
const scene = params.get("scene");
const state = newGame(scene ? 20261213 : undefined);

function place(state, name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name);
  u.x = x; u.y = y; u.drawX = x; u.drawY = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

// Put one hero in the spotlight mid-battle: order, overlays and all.
function spotlight(state, heroName, round) {
  state.screen = "battle";
  state.round = round;
  const hero = state.units.find((u) => u.name === heroName);
  state.order = [...state.units]
    .filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || a.id - b.id)
    .map((u) => u.id);
  state.turnPos = state.order.indexOf(hero.id);
  for (const u of state.units) {
    u.acted = state.order.indexOf(u.id) < state.turnPos;
  }
  state.cursor = { x: hero.x, y: hero.y };
  const { stops, cameFrom } = movementRange(state.units, hero);
  state.stops = stops;
  state.cameFrom = cameFrom;
  state.threat = threatTiles(state.units, hero, stops);
  state.targets = targetsFrom(state.units, hero);
  state.phase = "move";
  state.banner = null;
  return hero;
}

function stageScene(name) {
  if (name === "move") {
    // Round 2: the heroes are crossing; Wren picks her ground.
    place(state, "Bram", 4, 3, 29);
    place(state, "Wren", 3, 5, 24);
    place(state, "Sella", 2, 2, 22);
    place(state, "Odile", 3, 4, 26);
    place(state, "Pike", 7, 3, 15);
    place(state, "Hodd", 8, 4, 26);
    place(state, "Mirela", 9, 3, 20);
    place(state, "Garr", 8, 6, 24);
    place(state, "Vess", 9, 5, 22);
    place(state, "Old Tam", 10, 2, 20);
    place(state, "Varg", 10, 0, 38);
    state.log = [
      { text: "Bram hits Pike for 8.", tone: "good" },
      { text: "Pike strikes at Bram — the pines swallow the shot.", tone: "bad" },
      { text: "The warband holds the far bank. Take the ford.", tone: "info" },
    ];
    spotlight(state, "Wren", 2);
    state.hover = { x: 5, y: 5 };
  } else if (name === "forecast") {
    // Bram face to face with Hodd on the bridge, forecast open.
    place(state, "Bram", 6, 3, 26);
    place(state, "Wren", 4, 5, 24);
    place(state, "Sella", 4, 2, 18);
    place(state, "Odile", 5, 4, 26);
    place(state, "Pike", 8, 2, 9);
    place(state, "Hodd", 7, 3, 17);
    place(state, "Mirela", 9, 3, 20);
    place(state, "Garr", 8, 5, 24);
    place(state, "Vess", 9, 4, 13);
    place(state, "Old Tam", 10, 2, 20);
    place(state, "Varg", 10, 1, 38);
    state.log = [
      { text: "Sella calls Emberfall — 2 foes burned for 9.", tone: "good" },
      { text: "Vess hits Odile for 5.", tone: "bad" },
      { text: "Bram raises the Shieldwall over Bram, Odile.", tone: "good" },
    ];
    const bram = spotlight(state, "Bram", 3);
    state.phase = "target";
    state.targets = targetsFrom(state.units, bram);
    const hodd = state.units.find((u) => u.name === "Hodd");
    state.hover = { x: hodd.x, y: hodd.y };
    state.cursor = { x: hodd.x, y: hodd.y };
    state.forecast = { attacker: bram, defender: hodd, ...exchangeForecast(bram, hodd) };
  } else if (name === "battle") {
    // Sella lines up Emberfall on the bridge choke point.
    place(state, "Bram", 6, 4, 19);
    place(state, "Wren", 5, 6, 24);
    place(state, "Sella", 5, 3, 22);
    place(state, "Odile", 5, 4, 21);
    place(state, "Pike", 7, 3, 15);
    place(state, "Hodd", 7, 4, 21);
    place(state, "Mirela", 8, 3, 11);
    place(state, "Garr", 8, 5, 26);
    place(state, "Vess", 8, 4, 22);
    place(state, "Old Tam", 10, 2, 20);
    place(state, "Varg", 9, 2, 38);
    state.log = [
      { text: "Hodd hits Bram for 7.", tone: "bad" },
      { text: "Wren hits Mirela for 9 — a critical blow!", tone: "good" },
      { text: "Odile mends Bram for 13 HP.", tone: "good" },
    ];
    const sella = spotlight(state, "Sella", 4);
    state.phase = "ability";
    state.abilityTiles = [];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 12; x++) {
        const d = Math.abs(x - sella.x) + Math.abs(y - sella.y);
        if (d >= 1 && d <= 3) state.abilityTiles.push({ x, y });
      }
    }
    state.hover = { x: 7, y: 4 };
    state.cursor = { x: 7, y: 4 };
    state.floaters = [
      { x: 6, y: 4, text: "-7", color: "#ff7a5c", t: 300, big: false, drift: 0 },
      { x: 8, y: 3, text: "CRIT -9", color: "#ffd23c", t: 520, big: true, drift: 0.1 },
    ];
  } else if (name === "victory") {
    place(state, "Bram", 8, 3, 14);
    place(state, "Wren", 7, 5, 24);
    place(state, "Sella", 7, 2, 9);
    place(state, "Odile", 8, 4, 21);
    for (const foe of state.units.filter((u) => u.side === "enemy")) {
      foe.alive = false;
      foe.hp = 0;
      foe.deathFade = 1;
    }
    state.screen = "victory";
    state.round = 6;
    state.order = state.units.map((u) => u.id);
    state.turnPos = 0;
    state.stats = { kills: 7, heroesLost: 0, damageDealt: 168 };
    state.log = [{ text: "Sella hits Varg for 11. Varg falls!", tone: "good" }];
  }
}

if (scene) stageScene(scene);

function toCanvas(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener("mousemove", (event) => {
  const p = toCanvas(event);
  hoverAt(state, p.x, p.y);
});
canvas.addEventListener("click", (event) => {
  const p = toCanvas(event);
  clickAt(state, p.x, p.y);
});
window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) {
    event.preventDefault();
  }
  if (event.key === "m" || event.key === "M") {
    toggleMute();
    return;
  }
  pressKey(state, event.key);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  update(state, dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for the maker's own playtesting in the console.
window.emberfall = { state, startBattle, actor };
