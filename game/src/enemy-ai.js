// enemy-ai.js — utility-scored enemy turns. Each foe considers every tile it
// can reach and every hero it could strike from there, then picks the plan
// with the best expected value: kills first, then damage, discounted by the
// counterattack it would eat, with small bonuses for cover and for closing
// on the objective. No foe ever stands idle while a hero is reachable.

import { CLASSES, TERRAIN } from "./classes-and-enemies.js";
import { terrainAt } from "./maps-and-campaign.js";
import { reachableTiles, canAttackFrom, forecastAttack, manhattan } from "./board-rules.js";

export function planEnemyTurn(state, foe) {
  const heroes = state.units.filter(u => u.team === "player" && u.hp > 0);
  if (!heroes.length) return { moveTo: null, target: null };
  const reach = reachableTiles(state, foe);
  let best = null;

  for (const [k] of reach) {
    const [x, y] = k.split(",").map(Number);
    const ghost = { ...foe, x, y };
    const cover = TERRAIN[terrainAt(state.map, x, y)].cover;
    for (const hero of heroes) {
      if (!canAttackFrom(state, ghost, ghost, hero)) continue;
      const f = forecastAttack(state, ghost, hero);
      let score = f.dmg * (f.hit / 100) * 10;
      if (f.kills) score += 500;                       // finish the wounded
      if (hero.cls === "cleric") score += 60;          // hunt the healer
      if (hero.cls === "pyromancer") score += 35;      // hunt the glass cannon
      if (f.counter) score -= f.counter.dmg * (f.counter.hit / 100) * 6;
      score += cover * 0.8;                            // prefer fighting from cover
      if (!best || score > best.score) best = { score, moveTo: { x, y }, target: hero, reach };
    }
  }
  if (best) return best;

  // Nobody in range: advance on the nearest hero (or the beacon/shrine),
  // preferring covered tiles and tiles that threaten a hero next turn.
  const focus = state.map.objectiveType === "seize" ? beaconTile(state)
    : heroes.reduce((a, b) => manhattan(foe, a) <= manhattan(foe, b) ? a : b);
  let bestMove = null;
  for (const [k] of reach) {
    const [x, y] = k.split(",").map(Number);
    const ghost = { ...foe, x, y };
    let score = -manhattan(ghost, focus) * 10;
    score += TERRAIN[terrainAt(state.map, x, y)].cover * 0.6;
    if (heroes.some(h => canAttackFrom(state, ghost, ghost, h))) score += 25;
    if (!bestMove || score > bestMove.score) bestMove = { score, moveTo: { x, y }, target: null, reach };
  }
  return bestMove || { moveTo: null, target: null, reach };
}

function beaconTile(state) {
  for (let y = 0; y < state.map.grid.length; y++)
    for (let x = 0; x < state.map.grid[y].length; x++)
      if (state.map.grid[y][x] === "*") return { x, y };
  return { x: 6, y: 4 };
}

export function enemyOrder(state) {
  // Turn order within the enemy phase: fastest first, boss last for drama.
  return state.units
    .filter(u => u.team === "enemy" && u.hp > 0)
    .sort((a, b) => (CLASSES[a.cls].boss ? 1 : 0) - (CLASSES[b.cls].boss ? 1 : 0)
      || CLASSES[b.cls].speed - CLASSES[a.cls].speed);
}
