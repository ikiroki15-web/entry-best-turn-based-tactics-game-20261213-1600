// data.js — every number and name the battle is built from: unit classes,
// terrain, the map of the Ashen Ford, and who stands where when it starts.

export const COLS = 12;
export const ROWS = 8;

// Terrain: move = steps to enter (99 = impassable), evade = hit chance the
// defender shakes off, def = armour bonus, heal = HP restored at round start.
export const TERRAIN = {
  ".": { name: "Meadow", move: 1, evade: 0, def: 0, heal: 0 },
  F: { name: "Pinewood", move: 2, evade: 20, def: 1, heal: 0 },
  H: { name: "High ground", move: 2, evade: 10, def: 1, heal: 0 },
  W: { name: "River", move: 99, evade: 0, def: 0, heal: 0 },
  B: { name: "Stone bridge", move: 1, evade: 0, def: 0, heal: 0 },
  R: { name: "Ruined fort", move: 1, evade: 15, def: 2, heal: 3 },
  S: { name: "Ashen shore", move: 1, evade: 5, def: 0, heal: 0 },
};

// The Ashen Ford: heroes land on the west bank, the warband holds the east.
// A river splits the field; one bridge, one shallow shore crossing.
export const MAP = [
  "..FF..WW..RR",
  ".F....WW.FR.",
  "....H.WW....",
  "..F...BB..F.",
  "......BB.H..",
  ".H....WW...F",
  "....F.WW.F..",
  "..F...SS..H.",
];

// Classes: hp, atk, def, move (tiles per activation), range [min, max],
// speed decides the turn order each round, crit is a percent chance.
export const CLASSES = {
  knight: {
    title: "Knight", hp: 40, atk: 13, def: 6, move: 4, range: [1, 1],
    speed: 5, crit: 10, color: "#3f6fb5", trim: "#cfe0f4",
    ability: "Shieldwall", abilityText: "+4 DEF to self and adjacent allies for a round",
    blurb: "Holds the bridge. Hard to move, harder to kill.",
  },
  archer: {
    title: "Archer", hp: 26, atk: 12, def: 2, move: 5, range: [2, 3],
    speed: 8, crit: 15, color: "#4d8a4a", trim: "#e4f0d2",
    ability: "Piercing shot", abilityText: "Range +1 and ignores cover evasion",
    blurb: "Kills from the treeline. Dead if cornered.",
  },
  mage: {
    title: "Ember mage", hp: 26, atk: 14, def: 1, move: 4, range: [1, 2],
    speed: 6, crit: 10, color: "#7a4fa3", trim: "#f2d8ff",
    ability: "Emberfall", abilityText: "Fire rains on a tile and its neighbours",
    blurb: "Glass cannon. Her fire does not ask about armour.",
  },
  cleric: {
    title: "Cleric", hp: 30, atk: 9, def: 3, move: 5, range: [1, 1],
    speed: 7, crit: 5, color: "#c9a227", trim: "#fff6da",
    ability: "Mend", abilityText: "Restore 13 HP to an ally within 2 tiles",
    blurb: "Keeps the line standing. Swings a mace when she must.",
  },
  brute: {
    title: "Brute", hp: 26, atk: 11, def: 3, move: 4, range: [1, 1],
    speed: 4, crit: 10, color: "#a33b32", trim: "#f4d2c8",
    ability: "—", abilityText: "", blurb: "All axe, no plan.",
  },
  skirmisher: {
    title: "Skirmisher", hp: 22, atk: 8, def: 2, move: 6, range: [1, 1],
    speed: 9, crit: 20, color: "#b56a32", trim: "#ffe3c2",
    ability: "—", abilityText: "", blurb: "Fast knives, faster feet.",
  },
  hexer: {
    title: "Hexer", hp: 20, atk: 10, def: 1, move: 4, range: [1, 2],
    speed: 6, crit: 10, color: "#4a3b63", trim: "#d8ccff",
    ability: "—", abilityText: "", blurb: "Curses from the back rank.",
  },
  warlord: {
    title: "Warlord", hp: 38, atk: 13, def: 5, move: 4, range: [1, 1],
    speed: 6, crit: 15, color: "#6e1423", trim: "#ffd9a0",
    ability: "—", abilityText: "", blurb: "Varg the Ashen. The ford is his toll road.",
  },
};

export const ABILITY_COOLDOWN = 3;

// Starting roster: [class, name, x, y]. Heroes west, warband east.
export const HEROES = [
  ["knight", "Bram", 1, 3],
  ["archer", "Wren", 0, 5],
  ["mage", "Sella", 0, 2],
  ["cleric", "Odile", 1, 4],
];

export const ENEMIES = [
  ["skirmisher", "Pike", 8, 2],
  ["brute", "Hodd", 8, 4],
  ["hexer", "Mirela", 10, 3],
  ["brute", "Garr", 9, 6],
  ["skirmisher", "Vess", 10, 5],
  ["hexer", "Old Tam", 11, 2],
  ["warlord", "Varg", 10, 0],
];

export const OBJECTIVE = "Defeat Varg's warband — every last one of them.";
