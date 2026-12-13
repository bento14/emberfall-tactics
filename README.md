# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bento14/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bento14/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics campaign in the browser — no build step, no
dependencies, no network. Open `game/index.html` via any static server
(`node serve.ts`, then http://localhost:8080).

Five heroes (Bladewarden, Longbow, Pyromancer, Dawn Cleric, Skirmisher) fight
the ember host across four maps with different objectives: rout the host at
Ashen Ford, seize the beacon, hold the shrine for seven turns, and slay Vael
the Emberlord. Three difficulties; survivors level up between maps.

## How it plays

- Each hero has 2 action points per turn: move, attack, ability, or Wait.
- Blue tiles are movement (Dijkstra over terrain costs), red tiles are
  attack targets. Clicking a foe shows a forecast — damage, hit %, crit %,
  the counterattack you would eat, and *why* (forest cover, high ground,
  shield, backstab) — click again to commit.
- Terrain matters: forest gives cover, hills extend range, walls block line
  of sight, rivers stop everyone except Wraiths.
- Abilities combine: Pinning Volley slows, Fireball splashes and burns,
  Cleave hits every adjacent foe, Mend heals and shields, Shadow Dash
  repositions for a +60% backstab.
- Enemy AI is utility-scored: it takes kills, hunts your cleric, discounts
  counterattacks, and fights from cover.
- Mouse or keyboard (Tab cycles heroes, arrows + Enter, E ends turn, H help).
  Sound is synthesised with WebAudio; all art is drawn in canvas code.

## Layout

- `game/src/classes-and-enemies.js` — unit classes, terrain, difficulties
- `game/src/maps-and-campaign.js` — the four campaign maps and objectives
- `game/src/board-rules.js` — movement reach, line of sight, forecasts, rolls
- `game/src/enemy-ai.js` — utility-scored enemy planning
- `game/src/render-board.js` — canvas terrain, overlays, class silhouettes
- `game/src/hud-panels.js` — turn strip, unit card, forecast, log, overlays
- `game/src/audio-synth.js` — WebAudio sound effects
- `game/src/main.js` — state machine, input, turn flow, screenshot staging
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes dossier)

MIT licensed. Original names, art, maps and sounds.
