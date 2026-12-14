# Emberfall Tactics — The Ashen Ford

A complete turn-based tactics game in the browser. Four heroes — Bram the
knight, Wren the archer, Sella the ember mage and Odile the cleric — must
cross a river ford and break Varg the Ashen's warband on the far bank.

## How it plays

- **Turn order by speed.** Every round, all eleven units act in speed
  order, fastest first. The strip along the top shows who is next.
- **Move, then act.** Blue tiles are reachable ground (pinewood and high
  ground cost double, the river is impassable except at the bridge and the
  ashen shore); the red wash is everywhere you could strike from.
- **Cover matters.** Pinewood shakes off 20% of incoming hits, the ruined
  fort gives evasion, armour and healing. Hover any foe to see the full
  forecast — damage, hit chance, crit, and the counterattack — before you
  commit.
- **Abilities on cooldown.** Shieldwall, Piercing shot, Emberfall (fire on
  a tile and its neighbours) and Mend combine with positioning.
- **The warband thinks.** Enemies hunt wounded and fragile heroes, take
  cover, and Varg holds his fort until you cross — or until round three.
- Mouse, or WASD/arrows + Enter. `1`–`4` pick actions, `Esc` steps back,
  `M` mutes the synthesised sound effects.

## Running it

Serve `game/` with any static file server and open `index.html` in a
desktop browser. No build step, no network requests: every script, style
and sound is generated or shipped inside `game/`.

`node main.ts` copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR`
(or `/output`) and writes `dossier.json` — the make.fun hand-in.

## Layout

- `game/js/data.js` — classes, terrain, the map, the roster
- `game/js/board.js` — movement ranges, attack footprints, danger zones
- `game/js/combat.js` — forecasts, strikes, counters, abilities
- `game/js/ai.js` — how the warband chooses its moves
- `game/js/game.js` — the battle state machine and input
- `game/js/sprites.js` — terrain and unit art, drawn with canvas paths
- `game/js/render.js` — board, overlays, forecast panel, screens
- `game/js/audio.js` — WebAudio sound effects, no audio files
- `game/js/main.js` — boot, frame loop, screenshot scenes

MIT licensed. Built for the make.fun "best turn-based tactics game" bounty.
