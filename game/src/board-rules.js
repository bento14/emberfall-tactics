// board-rules.js — the tactics maths (v2): Dijkstra movement over terrain
// costs, line of sight, attack forecasts with named reasons, damage rolls,
// Guard/Support modifiers and the enemy threat zone. Pure functions over
// game state; main.js owns the state machine and never re-derives a number
// the forecast did not show first.

import { CLASSES, TERRAIN } from "./classes-and-enemies.js";
import { MAP_W, MAP_H, terrainAt } from "./maps-and-campaign.js";

export const key = (x, y) => x + "," + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const alive = (state, team) =>
  state.units.filter(u => u.hp > 0 && (!team || u.team === team));

export function unitAt(state, x, y) {
  return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function movePoints(unit) {
  const base = CLASSES[unit.cls].move;
  return unit.slowed ? Math.max(1, base - 2) : base;
}

// Dijkstra reach: "x,y" -> {cost, from}. Allies may be passed through,
// enemies block, nobody ends on an occupied tile. Wraiths fly: flat cost 1
// and water/walls are open to them.
export function reachableTiles(state, unit, extraPoints = 0, throughEnemies = false) {
  const cls = CLASSES[unit.cls];
  const budget = movePoints(unit) + extraPoints;
  const best = new Map([[key(unit.x, unit.y), { cost: 0, from: null }]]);
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = queue.shift();
    if (cost > best.get(key(x, y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const terr = TERRAIN[terrainAt(state.map, nx, ny)];
      const step = cls.flying ? 1 : terr.cost;
      if (step >= 99 && !cls.flying) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.team !== unit.team && !throughEnemies) continue;
      const total = cost + step;
      if (total > budget) continue;
      const k = key(nx, ny);
      if (!best.has(k) || total < best.get(k).cost) {
        best.set(k, { cost: total, from: key(x, y) });
        queue.push([total, nx, ny]);
      }
    }
  }
  for (const [k] of [...best]) {
    const [x, y] = k.split(",").map(Number);
    const occ = unitAt(state, x, y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) {
    const [px, py] = k.split(",").map(Number);
    path.unshift({ x: px, y: py });
    k = reach.get(k)?.from;
  }
  return path;
}

// Bresenham line of sight; ruin walls block, forest gives cover instead.
export function hasLineOfSight(state, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - x), dy = Math.abs(b.y - y);
  const sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
  let err = dx - dy;
  while (!(x === b.x && y === b.y)) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === b.x && y === b.y) break;
    if (TERRAIN[terrainAt(state.map, x, y)].blocksSight) return false;
  }
  return true;
}

export function effectiveRange(state, unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const onHill = terrainAt(state.map, unit.x, unit.y) === "H";
  return [lo, hi + (onHill && hi > 1 ? 1 : 0)];
}

export function canAttackFrom(state, unit, from, target) {
  const [lo, hi] = effectiveRange(state, { ...unit, x: from.x, y: from.y });
  const d = Math.abs(from.x - target.x) + Math.abs(from.y - target.y);
  return d >= lo && d <= hi && hasLineOfSight(state, from, target);
}

// Support bond (v2): an ally standing beside the attacker steadies the blow.
export function supportAlly(state, attacker) {
  return alive(state, attacker.team).find(u =>
    u !== attacker && manhattan(u, attacker) === 1) || null;
}

// Effective defence folds in Shield (Mend) and Guard stance, so the unit
// card, the forecast and the actual roll always agree.
export function effectiveDef(defender) {
  return CLASSES[defender.cls].def
    + (defender.shielded ? 4 : 0)
    + (defender.guarding ? 3 : 0);
}

// The forecast shown before committing — with the "why" behind every number
// so a miss never feels arbitrary, plus HP before→after for both sides.
export function forecastAttack(state, attacker, defender, opts = {}) {
  const a = CLASSES[attacker.cls];
  const terr = TERRAIN[terrainAt(state.map, defender.x, defender.y)];
  const reasons = [];
  let hit = a.hit;
  if (terr.cover) { hit -= terr.cover; reasons.push(`${terr.name} cover −${terr.cover}% hit`); }
  if (terrainAt(state.map, attacker.x, attacker.y) === "H") {
    hit += 10; reasons.push("high ground +10% hit");
  }
  const ally = supportAlly(state, attacker);
  if (ally) { hit += 10; reasons.push(`Support (${ally.name} beside you) +10% hit`); }
  if (defender.guarding) reasons.push("Guarding −3 damage");
  if (defender.shielded) reasons.push("Shielded −4 damage");
  let dmg = Math.max(1, a.atk + (attacker.atkBonus || 0) - effectiveDef(defender));
  let backstab = false;
  if (attacker.cls === "skirmisher" && defender.facing) {
    const dx = attacker.x - defender.x, dy = attacker.y - defender.y;
    backstab = (dx === -defender.facing[0] && dy === 0)
      || (dy === -defender.facing[1] && dx === 0);
    if (backstab) { dmg = Math.round(dmg * 1.6); reasons.push("BACKSTAB +60% damage"); }
  }
  if (opts.scale) dmg = Math.max(1, Math.round(dmg * opts.scale));
  hit = Math.max(5, Math.min(100, hit));
  const counter = !opts.noCounter && defender.hp > dmg
    && canAttackFrom(state, defender, defender, attacker)
    ? forecastAttack(state, defender, attacker, { noCounter: true }) : null;
  return {
    dmg, hit, crit: a.crit, critDmg: Math.round(dmg * 1.5), reasons,
    backstab, counter, kills: dmg >= defender.hp, weapon: a.weapon,
    defenderHpAfter: Math.max(0, defender.hp - dmg),
    attackerHpAfter: counter ? Math.max(0, attacker.hp - counter.dmg) : attacker.hp,
  };
}

export function rollAttack(state, attacker, defender, opts = {}) {
  const f = forecastAttack(state, attacker, defender, opts);
  const roll = Math.floor(state.rng() * 100);
  if (roll >= f.hit) return { hit: false, dmg: 0, crit: false, forecast: f, roll };
  const crit = state.rng() * 100 < f.crit;
  const dmg = crit ? f.critDmg : f.dmg;
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.facing = [Math.sign(attacker.x - defender.x),
                     Math.sign(attacker.y - defender.y)];
  return { hit: true, dmg, crit, forecast: f, roll, killed: defender.hp <= 0 };
}

// Threat zone (v2, toggle T): every tile any living foe could strike next
// enemy phase — its movement reach expanded by its weapon range, sight
// checked from each firing tile. This is the "do not end your turn here"
// map a real tactics player plans around.
export function threatTiles(state) {
  const danger = new Set();
  for (const foe of alive(state, "enemy")) {
    const reach = reachableTiles(state, foe);
    const [lo, hi] = CLASSES[foe.cls].range;
    for (const [k] of reach) {
      const [fx, fy] = k.split(",").map(Number);
      const hillBonus = terrainAt(state.map, fx, fy) === "H" && hi > 1 ? 1 : 0;
      for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
        const d = Math.abs(x - fx) + Math.abs(y - fy);
        if (d < lo || d > hi + hillBonus) continue;
        if (hasLineOfSight(state, { x: fx, y: fy }, { x, y })) danger.add(key(x, y));
      }
    }
  }
  return [...danger].map(k => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });
}
