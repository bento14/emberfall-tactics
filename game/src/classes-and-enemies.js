// classes-and-enemies.js — every unit class in Emberfall Tactics: the five
// heroes of the Ember Company and the five kinds of ember-host foe. Stats are
// plain data; board-rules.js turns them into moves, ranges and forecasts.
// Range is [min, max] in Manhattan tiles. Each unit gets 2 action points a
// turn: moving costs 1, attacking or using an ability costs 1.

export const CLASSES = {
  warden: {
    name: "Bladewarden", glyph: "W", color: "#4d7fb8", trim: "#cfe4ff",
    hp: 34, atk: 11, def: 5, move: 4, range: [1, 1], hit: 90, crit: 10, speed: 5,
    weapon: "Oathblade", desc: "Armoured anchor. Cleave hits every adjacent foe; holds chokepoints.",
    ability: { id: "cleave", name: "Cleave", desc: "Strike ALL adjacent enemies for 70% damage." },
  },
  longbow: {
    name: "Longbow", glyph: "L", color: "#5da85d", trim: "#e2ffd2",
    hp: 24, atk: 10, def: 2, move: 5, range: [2, 4], hit: 85, crit: 20, speed: 7,
    weapon: "Yew Longbow", desc: "Deadly at 2–4 tiles, helpless up close. Hills extend her range.",
    ability: { id: "volley", name: "Pinning Volley", desc: "Shot that also Slows the target (move −2 next turn)." },
  },
  pyromancer: {
    name: "Pyromancer", glyph: "P", color: "#e07b39", trim: "#ffe3c2",
    hp: 22, atk: 12, def: 1, move: 4, range: [1, 3], hit: 80, crit: 15, speed: 6,
    weapon: "Ember Staff", desc: "Glass cannon. Fireball splashes and leaves foes Burning.",
    ability: { id: "fireball", name: "Fireball", desc: "3×3 blast: full damage centre, half at edges, sets Burning." },
  },
  cleric: {
    name: "Dawn Cleric", glyph: "C", color: "#d9b84a", trim: "#fff6d8",
    hp: 26, atk: 8, def: 3, move: 4, range: [1, 2], hit: 85, crit: 5, speed: 4,
    weapon: "Dawn Mace", desc: "Keeps the company standing. Mend heals and shields an ally.",
    ability: { id: "mend", name: "Mend", desc: "Heal an ally in 3 tiles for 14 and Shield them (+4 def, 1 turn)." },
  },
  skirmisher: {
    name: "Skirmisher", glyph: "S", color: "#8a5fb8", trim: "#ecd9ff",
    hp: 26, atk: 9, def: 2, move: 6, range: [1, 1], hit: 95, crit: 30, speed: 9,
    weapon: "Twin Fangs", desc: "Fastest blade alive. Backstab: +60% damage from behind a foe.",
    ability: { id: "dash", name: "Shadow Dash", desc: "Move up to 4 extra tiles, even through enemies." },
  },
  husk: {
    name: "Cinder Husk", glyph: "h", color: "#9c4a3c", trim: "#ffd2c2",
    hp: 22, atk: 9, def: 2, move: 4, range: [1, 1], hit: 80, crit: 5, speed: 3,
    weapon: "Rusty Cleaver", desc: "Shambling ash-soldier. Weak alone, endless in a pack.",
  },
  spitter: {
    name: "Gloom Spitter", glyph: "g", color: "#6b8e4e", trim: "#e6ffd2",
    hp: 18, atk: 9, def: 1, move: 4, range: [2, 3], hit: 75, crit: 10, speed: 6,
    weapon: "Acid Spit", desc: "Lobs burning bile from behind the husks. Fragile if reached.",
  },
  brute: {
    name: "Ash Brute", glyph: "B", color: "#7a3b2e", trim: "#ffc9b0",
    hp: 44, atk: 14, def: 4, move: 3, range: [1, 1], hit: 75, crit: 10, speed: 2,
    weapon: "Slag Maul", desc: "A walking siege engine. Slow, but one hit ruins a hero.",
  },
  wraith: {
    name: "Ember Wraith", glyph: "w", color: "#5a4a7a", trim: "#d9c9ff",
    hp: 20, atk: 11, def: 1, move: 6, range: [1, 2], hit: 85, crit: 25, speed: 8,
    weapon: "Soul Flare", desc: "Drifts over water and walls alike, hunting your back line.",
    flying: true,
  },
  emberlord: {
    name: "Vael, the Emberlord", glyph: "V", color: "#c22e2e", trim: "#ffe2b0",
    hp: 62, atk: 15, def: 5, move: 4, range: [1, 3], hit: 85, crit: 20, speed: 7,
    weapon: "Heart of Cinders", desc: "The fire that ate the ford. Burns everyone near him each turn.",
    boss: true,
  },
};

export const HERO_NAMES = {
  warden: "Bram", longbow: "Sella", pyromancer: "Ivo", cleric: "Mira", skirmisher: "Kett",
};

export const DIFFICULTIES = {
  story:   { name: "Story",   enemyHp: 0.8,  enemyAtk: -2, note: "A gentler fire. Learn the ropes." },
  veteran: { name: "Veteran", enemyHp: 1.0,  enemyAtk: 0,  note: "The intended campaign." },
  ember:   { name: "Ember",   enemyHp: 1.25, enemyAtk: 2,  note: "For tacticians who like scars." },
};

export const TERRAIN = {
  ".": { name: "Meadow", cost: 1, cover: 0,  desc: "Open ground." },
  "F": { name: "Forest", cost: 2, cover: 20, desc: "Cover: attackers −20% hit. Move cost 2." },
  "H": { name: "Hill",   cost: 2, cover: 10, desc: "High ground: +1 range, +10% hit. Move cost 2." },
  "~": { name: "River",  cost: 99, cover: 0, desc: "Impassable except to Wraiths." },
  "#": { name: "Ruin Wall", cost: 99, cover: 0, desc: "Blocks movement and line of sight.", blocksSight: true },
  "*": { name: "Beacon", cost: 1, cover: 10, desc: "Seize it: end a hero's turn here to win the map." },
  "=": { name: "Bridge", cost: 1, cover: 0,  desc: "The only dry crossing." },
  "S": { name: "Shrine", cost: 1, cover: 10, desc: "Heals the unit standing here 4 HP each turn." },
};
