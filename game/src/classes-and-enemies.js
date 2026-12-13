// classes-and-enemies.js — Emberfall Tactics v2 roster data.
// Five heroes of the Ember Company, five kinds of ember-host foe, three
// difficulties and the terrain table. Pure data: board-rules.js turns these
// numbers into movement reach, threat zones and attack forecasts, and
// render-board.js turns the colours/icons into readable silhouettes.
// Every unit gets 2 action points a turn: move 1, attack/ability/guard 1.
// Range is [min, max] in Manhattan tiles.

export const CLASSES = {
  warden: {
    name: "Bladewarden", glyph: "W", icon: "🛡", color: "#3f74b5", dark: "#274a75",
    trim: "#cfe4ff", hp: 34, atk: 11, def: 5, move: 4, range: [1, 1],
    hit: 90, crit: 10, speed: 5, weapon: "Oathblade",
    desc: "Armoured anchor. Cleave hits every adjacent foe; Guard makes him a wall.",
    ability: { id: "cleave", name: "Cleave", desc: "Strike ALL adjacent enemies for 70% damage." },
  },
  longbow: {
    name: "Longbow", glyph: "L", icon: "🏹", color: "#4f9e57", dark: "#2f6136",
    trim: "#e2ffd2", hp: 24, atk: 10, def: 2, move: 5, range: [2, 4],
    hit: 85, crit: 20, speed: 7, weapon: "Yew Longbow",
    desc: "Deadly at 2–4 tiles, helpless up close. Hills extend her range.",
    ability: { id: "volley", name: "Pinning Volley", desc: "Shot that also Slows the target (move −2 next turn)." },
  },
  pyromancer: {
    name: "Pyromancer", glyph: "P", icon: "🔥", color: "#e07b39", dark: "#8f4718",
    trim: "#ffe3c2", hp: 22, atk: 12, def: 1, move: 4, range: [1, 3],
    hit: 80, crit: 15, speed: 6, weapon: "Ember Staff",
    desc: "Glass cannon. Fireball splashes a 3×3 and leaves foes Burning.",
    ability: { id: "fireball", name: "Fireball", desc: "3×3 blast: full damage centre, half at edges, sets Burning." },
  },
  cleric: {
    name: "Dawn Cleric", glyph: "C", icon: "✦", color: "#d9b84a", dark: "#8a6d1e",
    trim: "#fff6d8", hp: 26, atk: 8, def: 3, move: 4, range: [1, 2],
    hit: 85, crit: 5, speed: 4, weapon: "Dawn Mace",
    desc: "Keeps the company standing. Mend heals, shields and douses Burning.",
    ability: { id: "mend", name: "Mend", desc: "Heal an ally in 3 tiles for 14 and Shield them (+4 def)." },
  },
  skirmisher: {
    name: "Skirmisher", glyph: "S", icon: "🗡", color: "#8a5fb8", dark: "#54376f",
    trim: "#ecd9ff", hp: 26, atk: 9, def: 2, move: 6, range: [1, 1],
    hit: 95, crit: 30, speed: 9, weapon: "Twin Fangs",
    desc: "Fastest blade alive. Backstab: +60% damage from behind a foe.",
    ability: { id: "dash", name: "Shadow Dash", desc: "Move up to 4 extra tiles, even through enemies." },
  },
  husk: {
    name: "Cinder Husk", glyph: "h", icon: "♟", color: "#9c4a3c", dark: "#5f2b21",
    trim: "#ffd2c2", hp: 22, atk: 9, def: 2, move: 4, range: [1, 1],
    hit: 80, crit: 5, speed: 3, weapon: "Rusty Cleaver",
    desc: "Shambling ash-soldier. Weak alone, endless in a pack.",
  },
  spitter: {
    name: "Gloom Spitter", glyph: "g", icon: "☣", color: "#6b8e4e", dark: "#3f5529",
    trim: "#e6ffd2", hp: 18, atk: 9, def: 1, move: 4, range: [2, 3],
    hit: 75, crit: 10, speed: 6, weapon: "Acid Spit",
    desc: "Lobs burning bile from behind the husks. Fragile if reached.",
  },
  brute: {
    name: "Ash Brute", glyph: "B", icon: "♜", color: "#7a3b2e", dark: "#472218",
    trim: "#ffc9b0", hp: 44, atk: 14, def: 4, move: 3, range: [1, 1],
    hit: 75, crit: 10, speed: 2, weapon: "Slag Maul",
    desc: "A walking siege engine. Slow, but one hit ruins a hero.",
  },
  wraith: {
    name: "Ember Wraith", glyph: "w", icon: "👻", color: "#6a5596", dark: "#3d2a55",
    trim: "#d9c9ff", hp: 20, atk: 11, def: 1, move: 6, range: [1, 2],
    hit: 85, crit: 25, speed: 8, weapon: "Soul Flare", flying: true,
    desc: "Drifts over water and walls alike, hunting your back line.",
  },
  emberlord: {
    name: "Vael, the Emberlord", glyph: "V", icon: "★", color: "#c22e2e", dark: "#6e1414",
    trim: "#ffe2b0", hp: 62, atk: 15, def: 5, move: 4, range: [1, 3],
    hit: 85, crit: 20, speed: 7, weapon: "Heart of Cinders", boss: true,
    desc: "The fire that ate the ford. Burns everyone near him each turn.",
  },
};

export const HERO_NAMES = {
  warden: "Bram", longbow: "Sella", pyromancer: "Ivo",
  cleric: "Mira", skirmisher: "Kett",
};

export const DIFFICULTIES = {
  story:   { name: "Story",   enemyHp: 0.8,  enemyAtk: -2, note: "A gentler fire. Learn the ropes." },
  veteran: { name: "Veteran", enemyHp: 1.0,  enemyAtk: 0,  note: "The intended campaign." },
  ember:   { name: "Ember",   enemyHp: 1.25, enemyAtk: 2,  note: "For tacticians who like scars." },
};

// Terrain drives movement cost, cover and sight. The inspector card and the
// forecast "why" line both read this table, so the board never lies.
export const TERRAIN = {
  ".": { name: "Meadow",    icon: "🌿", cost: 1,  cover: 0,
         desc: "Open ground. Adjacent allies grant Support: +10% hit." },
  "F": { name: "Forest",    icon: "🌲", cost: 2,  cover: 20,
         desc: "Cover: attackers −20% hit. Move cost 2." },
  "H": { name: "Hill",      icon: "⛰", cost: 2,  cover: 10,
         desc: "High ground: +1 range (ranged), +10% hit, 10 cover. Cost 2." },
  "~": { name: "River",     icon: "🌊", cost: 99, cover: 0,
         desc: "Impassable except to flying Wraiths. Bridges cross it." },
  "#": { name: "Ruin Wall", icon: "🧱", cost: 99, cover: 0, blocksSight: true,
         desc: "Blocks movement and line of sight." },
  "*": { name: "Beacon",    icon: "🔥", cost: 1,  cover: 10,
         desc: "Seize it: end a hero's turn here to win the map." },
  "=": { name: "Bridge",    icon: "🌉", cost: 1,  cover: 0,
         desc: "The only dry crossing — and a chokepoint worth Guarding." },
  "S": { name: "Shrine",    icon: "✦",  cost: 1,  cover: 10,
         desc: "Heals the unit standing here 4 HP each turn. 10 cover." },
};
