// main.js — Emberfall Tactics entry point. Owns the game state machine
// (title → player phase ⇄ enemy phase → map end → campaign end), input
// abstraction (mouse + keyboard both become tile actions), turn flow,
// abilities, animation, and deterministic screenshot staging (?shot=...).
// Rules maths lives in board-rules.js, foe brains in enemy-ai.js, art in
// render-board.js, panels in hud-panels.js, sound in audio-synth.js.

import { CLASSES, HERO_NAMES, DIFFICULTIES, TERRAIN } from "./classes-and-enemies.js";
import { CAMPAIGN, MAP_W, MAP_H, terrainAt } from "./maps-and-campaign.js";
import { reachableTiles, pathTo, canAttackFrom, forecastAttack, rollAttack, unitAt, manhattan, key } from "./board-rules.js";
import { planEnemyTurn, enemyOrder } from "./enemy-ai.js";
import { drawBoard, TILE } from "./render-board.js";
import { renderTurnStrip, renderHeader, renderUnitCard, renderForecast, renderActions, pushLog, showBanner, showOverlay, hideOverlay } from "./hud-panels.js";
import { sfx, setSoundEnabled, soundEnabled } from "./audio-synth.js";

const params = new URLSearchParams(location.search);
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const sleep = ms => new Promise(r => setTimeout(r, ms));

const state = {
  screen: "title", phase: "player", turn: 1, time: 0, busy: false,
  mapIndex: 0, map: CAMPAIGN[0], units: [], log: [], fx: [],
  difficulty: "veteran", difficultyName: "Veteran",
  rng: mulberry32(Number(params.get("seed")) || (Date.now() % 100000)),
  heroLevels: {}, kills: 0, shotsFired: 0,
};
const view = { selected: null, armed: null, hover: null, cursor: { x: 2, y: 4 },
               moveTiles: [], attackTiles: [], abilityTiles: [], healTiles: [], path: [],
               reach: null, pendingTarget: null, undo: null };

let nextId = 1;
function makeUnit(cls, team, x, y) {
  const c = CLASSES[cls];
  const diff = DIFFICULTIES[state.difficulty];
  const level = team === "player" ? (state.heroLevels[cls] || 1) : 1;
  const maxHp = team === "player"
    ? c.hp + (level - 1) * 3
    : Math.round(c.hp * diff.enemyHp);
  return {
    id: nextId++, cls, team, x, y, drawX: x, drawY: y,
    name: team === "player" ? HERO_NAMES[cls] : c.name,
    hp: maxHp, maxHp, ap: 2, acted: false,
    atkBonus: team === "player" ? level - 1 : diff.enemyAtk,
    burning: false, slowed: false, shielded: false,
    facing: team === "player" ? [1, 0] : [-1, 0], flashUntil: 0,
  };
}

function loadMap(index) {
  state.mapIndex = index;
  state.map = CAMPAIGN[index];
  state.turn = 1; state.phase = "player"; state.kills = 0; state.log = [];
  state.units = [
    ...state.map.heroes.map(([cls, x, y]) => makeUnit(cls, "player", x, y)),
    ...state.map.foes.map(([cls, x, y]) => makeUnit(cls, "enemy", x, y)),
  ];
  clearSelection();
  pushLog(state, state.map.intro, "sys");
  pushLog(state, state.map.objective + ".", "sys");
  refresh();
}

function heroesAlive() { return state.units.filter(u => u.team === "player" && u.hp > 0); }
function foesAlive() { return state.units.filter(u => u.team === "enemy" && u.hp > 0); }

function refresh() {
  renderHeader(state);
  renderTurnStrip(state, view.selected);
  renderUnitCard(state, view.selected || view.hoverUnit || null,
    !view.selected && view.hover ? TERRAIN[terrainAt(state.map, view.hover.x, view.hover.y)] : null);
  renderActions(state, view.selected, view.armed, onActionButton);
  document.getElementById("btn-end").disabled = state.phase !== "player" || state.busy || state.screen !== "playing";
  document.getElementById("btn-undo").disabled = !view.undo || state.busy;
}

// ---------- selection & overlays ----------
function clearSelection() {
  view.selected = null; view.armed = null; view.pendingTarget = null;
  view.moveTiles = []; view.attackTiles = []; view.abilityTiles = [];
  view.healTiles = []; view.path = []; view.reach = null; view.undo = null;
  renderForecast(state, null, null, null);
}

function select(unit) {
  view.selected = unit; view.armed = null; view.pendingTarget = null; view.undo = null;
  sfx.select();
  computeOverlays();
  refresh();
}

function computeOverlays() {
  const u = view.selected;
  view.moveTiles = []; view.attackTiles = []; view.abilityTiles = []; view.healTiles = []; view.path = [];
  if (!u || u.team !== "player" || state.phase !== "player" || u.ap < 1) { view.reach = null; return; }
  if (view.armed === "ability" && u.cls === "skirmisher") {
    view.reach = reachableTiles(state, u, 4, true);
    view.abilityTiles = [...view.reach.keys()].map(k => k.split(",").map(Number))
      .filter(([x, y]) => !(x === u.x && y === u.y)).map(([x, y]) => ({ x, y }));
    return;
  }
  if (view.armed === "ability" && u.cls === "cleric") {
    view.healTiles = heroesAlive().filter(h => manhattan(u, h) <= 3).map(h => ({ x: h.x, y: h.y }));
    return;
  }
  view.reach = reachableTiles(state, u);
  view.moveTiles = [...view.reach.keys()].map(k => k.split(",").map(Number))
    .filter(([x, y]) => !(x === u.x && y === u.y)).map(([x, y]) => ({ x, y }));
  const targets = foesAlive().filter(f => canAttackFrom(state, u, u, f));
  if (view.armed === "ability") view.abilityTiles = targets.map(f => ({ x: f.x, y: f.y }));
  else view.attackTiles = targets.map(f => ({ x: f.x, y: f.y }));
}

function onActionButton(id) {
  const u = view.selected;
  if (!u || state.busy) return;
  if (id === "wait") { u.ap = 0; view.undo = null; pushLog(state, `${u.name} waits, watching the field.`); afterHeroAction(u); return; }
  if (id === "ability" && u.cls === "warden") { doCleave(u); return; }
  view.armed = view.armed === id ? null : id;
  view.pendingTarget = null;
  computeOverlays(); refresh();
}

// ---------- combat ----------
function addFx(fx) { state.fx.push({ born: state.time, life: 0.9, seed: Math.random() * 6, ...fx }); }
function floatText(x, y, text, color, size) { addFx({ kind: "text", x, y, text, color, size, life: 1.15 }); }

async function animateMove(unit, path) {
  sfx.move();
  for (const step of path.slice(1)) {
    const sx = unit.drawX, sy = unit.drawY, t0 = performance.now();
    unit.facing = [Math.sign(step.x - unit.x), Math.sign(step.y - unit.y)];
    unit.x = step.x; unit.y = step.y;
    while (performance.now() - t0 < 95) {
      const t = (performance.now() - t0) / 95;
      unit.drawX = sx + (step.x - sx) * t; unit.drawY = sy + (step.y - sy) * t;
      await sleep(16);
    }
    unit.drawX = step.x; unit.drawY = step.y;
  }
}

async function strike(attacker, defender, opts = {}) {
  const ranged = CLASSES[attacker.cls].range[1] > 1;
  if (attacker.cls === "pyromancer" || opts.fire) sfx.fire();
  else if (ranged) sfx.bow(); else sfx.sword();
  if (ranged || opts.fire) {
    addFx({ kind: "shot", x0: attacker.x, y0: attacker.y, x1: defender.x, y1: defender.y,
            color: opts.fire ? "#ff9a3c" : "#ffe9a8", life: 0.32 });
    await sleep(300);
  } else await sleep(180);
  const r = rollAttack(state, attacker, defender, opts);
  defender.flashUntil = state.time + 0.25;
  if (!r.hit) {
    sfx.miss();
    floatText(defender.x, defender.y, "MISS", "#cfd8e3", 19);
    const why = r.forecast.reasons.length ? ` (${r.forecast.reasons.join(", ")})` : "";
    pushLog(state, `${attacker.name}'s ${CLASSES[attacker.cls].weapon} misses ${defender.name} — ${r.forecast.hit}% hit${why}.`,
      attacker.team === "player" ? "bad" : "good");
  } else {
    if (r.crit) sfx.crit(); else sfx.hurt();
    addFx({ kind: "burst", x: defender.x, y: defender.y, color: opts.fire ? "#ff9a3c" : "#ffd166", life: 0.5 });
    floatText(defender.x, defender.y, r.crit ? `CRIT −${r.dmg}` : `−${r.dmg}`,
      r.crit ? "#ffd166" : defender.team === "player" ? "#ff9a8a" : "#ffe2b0", r.crit ? 25 : 21);
    pushLog(state, `${attacker.name} hits ${defender.name} for ${r.dmg}${r.crit ? " (CRIT!)" : ""}` +
      `${r.forecast.backstab ? " — backstab!" : ""}. ${defender.name} ${defender.hp}/${defender.maxHp} HP.`,
      attacker.team === "player" ? "good" : "bad");
    if (opts.burn && defender.hp > 0) { defender.burning = true; pushLog(state, `${defender.name} is Burning! 🔥`, "bad"); }
    if (opts.slow && defender.hp > 0) { defender.slowed = true; pushLog(state, `${defender.name} is pinned and Slowed. ❄`); }
    if (defender.hp <= 0) await killUnit(defender, attacker);
  }
  refresh();
  return r;
}

async function killUnit(unit, killer) {
  sfx.death();
  addFx({ kind: "burst", x: unit.x, y: unit.y, color: unit.team === "player" ? "#6fc3ff" : "#ff7a3c", life: 0.8 });
  floatText(unit.x, unit.y, unit.team === "player" ? "FALLEN" : "SLAIN", "#ffffff", 22);
  pushLog(state, unit.team === "player"
    ? `${unit.name} has fallen! The company fights on without them.`
    : `${unit.name} is destroyed${killer ? ` by ${killer.name}` : ""}.`,
    unit.team === "player" ? "bad" : "good");
  if (unit.team === "enemy") state.kills++;
  await sleep(420);
}

async function doAttack(attacker, defender, opts = {}) {
  state.busy = true;
  const r = await strike(attacker, defender, opts);
  // Counterattack if the defender survived and can reach back.
  if (defender.hp > 0 && !opts.noCounter && canAttackFrom(state, defender, defender, attacker)) {
    await sleep(220);
    pushLog(state, `${defender.name} counterattacks!`);
    await strike(defender, attacker, { noCounter: true });
  }
  state.busy = false;
  return r;
}

async function doCleave(u) {
  const adjacent = foesAlive().filter(f => manhattan(u, f) === 1);
  if (!adjacent.length) { pushLog(state, "Cleave needs an adjacent foe — move Bram next to one first.", "bad"); return; }
  state.busy = true; u.ap--; view.undo = null;
  pushLog(state, `${u.name} CLEAVES through ${adjacent.length} foe${adjacent.length > 1 ? "s" : ""}!`, "sys");
  addFx({ kind: "ring", x: u.x, y: u.y, color: "#cfe4ff", life: 0.5 });
  for (const foe of adjacent) if (foe.hp > 0) await strike(u, foe, { scale: 0.7, noCounter: true });
  state.busy = false;
  afterHeroAction(u);
}

async function doFireball(u, target) {
  state.busy = true; u.ap--; view.undo = null;
  pushLog(state, `${u.name} hurls a FIREBALL at ${target.name}!`, "sys");
  const splashed = foesAlive().filter(f => Math.abs(f.x - target.x) <= 1 && Math.abs(f.y - target.y) <= 1);
  await strike(u, target, { fire: true, burn: true, noCounter: true });
  for (const foe of splashed) {
    if (foe !== target && foe.hp > 0) {
      addFx({ kind: "burst", x: foe.x, y: foe.y, color: "#ff9a3c", life: 0.5 });
      await strike(u, foe, { fire: true, scale: 0.5, burn: true, noCounter: true });
    }
  }
  state.busy = false;
  afterHeroAction(u);
}

async function doMend(u, ally) {
  state.busy = true; u.ap--; view.undo = null;
  const healed = Math.min(14, ally.maxHp - ally.hp);
  ally.hp += healed; ally.shielded = true; ally.burning = false;
  sfx.heal();
  addFx({ kind: "ring", x: ally.x, y: ally.y, color: "#b7e26b", life: 0.7 });
  floatText(ally.x, ally.y, `+${healed} HP 🛡`, "#b7e26b", 20);
  pushLog(state, `${u.name} mends ${ally.name} for ${healed} and Shields them.`, "good");
  await sleep(380);
  state.busy = false;
  afterHeroAction(u);
}

function afterHeroAction(u) {
  view.armed = null; view.pendingTarget = null;
  renderForecast(state, null, null, null);
  if (checkMapEnd()) return;
  if (u.hp > 0 && u.ap > 0) { view.selected = u; computeOverlays(); }
  else {
    const next = heroesAlive().find(h => h.ap > 0);
    if (next) { view.selected = next; computeOverlays(); pushLog(state, `${next.name} to act — or End Turn.`); }
    else { clearSelection(); pushLog(state, "Every hero has acted. End the turn when ready.", "sys"); }
  }
  refresh();
}

// ---------- tile input (mouse and keyboard share this) ----------
async function clickTile(x, y) {
  if (state.screen !== "playing" || state.phase !== "player" || state.busy) return;
  const clicked = unitAt(state, x, y);
  const u = view.selected;

  if (u && u.ap >= 1) {
    // Confirm / choose an attack or ability target.
    if (clicked && clicked.team === "enemy" && canAttackFrom(state, u, u, clicked)) {
      if (view.pendingTarget === clicked) {
        const armed = view.armed;
        view.pendingTarget = null; renderForecast(state, null, null, null);
        u.ap--; view.undo = null;
        if (armed === "ability" && u.cls === "pyromancer") { u.ap++; await doFireball(u, clicked); }
        else if (armed === "ability" && u.cls === "longbow") { await doAttack(u, clicked, { slow: true }); afterHeroAction(u); }
        else { await doAttack(u, clicked); afterHeroAction(u); }
        return;
      }
      view.pendingTarget = clicked;
      const f = forecastAttack(state, u, clicked,
        view.armed === "ability" && u.cls === "pyromancer" ? { noCounter: true } : {});
      renderForecast(state, u, clicked, f,
        view.armed === "ability" ? CLASSES[u.cls].ability.name : null);
      sfx.select(); refresh();
      return;
    }
    // Mend target.
    if (view.armed === "ability" && u.cls === "cleric" && clicked?.team === "player"
        && manhattan(u, clicked) <= 3) { await doMend(u, clicked); return; }
    // Move (or Shadow Dash).
    const dashing = view.armed === "ability" && u.cls === "skirmisher";
    if (view.reach?.has(key(x, y)) && !(x === u.x && y === u.y) && !clicked) {
      state.busy = true;
      view.undo = { unit: u, x: u.x, y: u.y, ap: u.ap };
      const path = pathTo(view.reach, x, y);
      await animateMove(u, path);
      u.ap--;
      state.busy = false;
      pushLog(state, dashing ? `${u.name} shadow-dashes across the field!`
        : `${u.name} moves to ${TERRAIN[terrainAt(state.map, x, y)].name}.`);
      if (terrainAt(state.map, x, y) === "*") pushLog(state, `${u.name} stands on the BEACON — end the turn to seize it!`, "sys");
      view.armed = null; view.pendingTarget = null;
      computeOverlays(); refresh();
      return;
    }
  }
  if (clicked?.team === "player") { select(clicked); return; }
  if (clicked?.team === "enemy") { // inspect a foe
    view.selected = null; view.hoverUnit = clicked; computeOverlays(); refresh(); return;
  }
  clearSelection(); refresh();
}

// ---------- turn flow ----------
async function endTurn() {
  if (state.phase !== "player" || state.busy || state.screen !== "playing") return;
  // Seize check: a hero ending the turn on the beacon wins the map.
  if (state.map.objectiveType === "seize" &&
      heroesAlive().some(h => terrainAt(state.map, h.x, h.y) === "*")) {
    return mapVictory("The beacon blazes — the valley militia answers!");
  }
  clearSelection();
  state.phase = "enemy"; state.busy = true;
  showBanner("ENEMY PHASE", "The ember host advances…", true);
  sfx.horn(true);
  pushLog(state, `— Enemy phase, turn ${state.turn} —`, "sys");
  refresh();
  await sleep(900);

  // Burning foes, shrine healing, the Emberlord's aura.
  for (const foe of foesAlive()) {
    if (foe.burning) { foe.hp = Math.max(0, foe.hp - 4); floatText(foe.x, foe.y, "🔥 −4", "#ff9a3c", 18);
      pushLog(state, `${foe.name} burns for 4.`, "good"); if (foe.hp <= 0) await killUnit(foe, null); }
    if (foe.hp > 0 && terrainAt(state.map, foe.x, foe.y) === "S") foe.hp = Math.min(foe.maxHp, foe.hp + 4);
  }
  const lord = foesAlive().find(f => CLASSES[f.cls].boss);
  if (lord) for (const hero of heroesAlive()) {
    if (manhattan(lord, hero) <= 1) {
      hero.hp = Math.max(0, hero.hp - 3); hero.burning = true;
      floatText(hero.x, hero.y, "🔥 aura −3", "#ff9a3c", 17);
      pushLog(state, `Vael's cinder aura scorches ${hero.name}!`, "bad");
      if (hero.hp <= 0) await killUnit(hero, lord);
    }
  }
  if (checkMapEnd()) { state.busy = false; return; }

  for (const foe of enemyOrder(state)) {
    if (foe.hp <= 0 || !heroesAlive().length) continue;
    foe.acted = true;
    const plan = planEnemyTurn(state, foe);
    if (plan.moveTo && (plan.moveTo.x !== foe.x || plan.moveTo.y !== foe.y)) {
      await animateMove(foe, pathTo(plan.reach, plan.moveTo.x, plan.moveTo.y));
    }
    if (plan.target && plan.target.hp > 0 && canAttackFrom(state, foe, foe, plan.target)) {
      await doAttack(foe, plan.target, foe.cls === "emberlord" ? { burn: true } : {});
    }
    foe.slowed = false;
    refresh();
    await sleep(240);
    if (checkMapEnd()) { state.busy = false; return; }
  }

  state.turn++;
  state.phase = "player"; state.busy = false;
  for (const hero of heroesAlive()) {
    hero.ap = 2; hero.shielded = false;
    if (terrainAt(state.map, hero.x, hero.y) === "S") {
      hero.hp = Math.min(hero.maxHp, hero.hp + 4);
      floatText(hero.x, hero.y, "✦ +4", "#b7e26b", 17);
    }
    if (hero.burning) {
      hero.hp = Math.max(0, hero.hp - 4);
      floatText(hero.x, hero.y, "🔥 −4", "#ff9a3c", 18);
      pushLog(state, `${hero.name} burns for 4 — Mira's Mend can douse it.`, "bad");
      if (hero.hp <= 0) await killUnit(hero, null);
    }
    hero.slowed = false;
  }
  showBanner("PLAYER PHASE", `Turn ${state.turn} — ${state.map.objective.replace("Objective: ", "")}`);
  sfx.horn(false);
  pushLog(state, `— Player phase, turn ${state.turn} —`, "sys");
  const first = heroesAlive()[0];
  if (first) { view.selected = first; computeOverlays(); }
  refresh();
  checkMapEnd();
}

function checkMapEnd() {
  if (state.screen !== "playing") return true;
  if (!heroesAlive().length) { mapDefeat(); return true; }
  const type = state.map.objectiveType;
  if (type === "rout" && !foesAlive().length) { mapVictory("The ford is quiet. The ember host is routed!"); return true; }
  if (type === "boss" && !foesAlive().some(f => CLASSES[f.cls].boss)) {
    mapVictory("Vael's heart of cinders shatters. The fire goes out."); return true;
  }
  if (type === "survive" && state.turn > state.map.surviveTurns) {
    mapVictory("Mist covers the grove — the refugees are safe!"); return true;
  }
  return false;
}

function mapVictory(line) {
  clearSelection();
  state.screen = "mapEnd"; state.busy = false;
  sfx.victory();
  const survivors = heroesAlive();
  for (const h of survivors) state.heroLevels[h.cls] = (state.heroLevels[h.cls] || 1) + 1;
  const last = state.mapIndex >= CAMPAIGN.length - 1;
  const overlay = showOverlay(`
    <h2>${last ? "🏆 CAMPAIGN WON" : "⚔ VICTORY"}</h2>
    <p><b>${state.map.name}</b> — ${line}</p>
    <p>Won in ${state.turn} turns · ${state.kills} foes destroyed ·
       ${survivors.length}/5 heroes standing${survivors.length ? ` (${survivors.map(h => h.name).join(", ")})` : ""}</p>
    <p>${last ? "The Ember Company walks home through a valley that will not burn again."
              : "Survivors level up (+3 HP, +1 ATK). Fallen heroes return next map."}</p>
    <div class="menu">
      ${last ? `<button class="primary" id="ov-restart">Play the campaign again</button>`
             : `<button class="primary" id="ov-next">Next: ${CAMPAIGN[state.mapIndex + 1].name} →</button>`}
      <button id="ov-title">Title screen</button>
    </div>`);
  overlay.querySelector("#ov-next")?.addEventListener("click", () => startMap(state.mapIndex + 1));
  overlay.querySelector("#ov-restart")?.addEventListener("click", () => { state.heroLevels = {}; startMap(0); });
  overlay.querySelector("#ov-title").addEventListener("click", showTitle);
  refresh();
}

function mapDefeat() {
  state.screen = "mapEnd"; state.busy = false;
  sfx.defeat();
  const overlay = showOverlay(`
    <h2>🔥 THE COMPANY FALLS</h2>
    <p><b>${state.map.name}</b> — the embers take the field on turn ${state.turn}.</p>
    <p>Tips: fight from forest cover, let Bram hold chokepoints, keep Mira behind
       the line, and check the forecast — a 55% shot is a coin flip, not a plan.</p>
    <div class="menu">
      <button class="primary" id="ov-retry">Retry this map</button>
      <button id="ov-title">Title screen</button>
    </div>`);
  overlay.querySelector("#ov-retry").addEventListener("click", () => startMap(state.mapIndex));
  overlay.querySelector("#ov-title").addEventListener("click", showTitle);
  refresh();
}

function startMap(index) {
  hideOverlay();
  state.screen = "playing";
  loadMap(index);
  showBanner(state.map.name.toUpperCase(), state.map.objective, false, 1500);
  const first = heroesAlive()[0];
  if (first) { view.selected = first; computeOverlays(); }
  refresh();
}

// ---------- title & help ----------
function showTitle() {
  state.screen = "title";
  loadMap(0);
  const overlay = showOverlay(`
    <h1>EMBERFALL</h1>
    <p style="letter-spacing:6px;color:#ffd166;font-size:19px">T A C T I C S</p>
    <p>Five heroes. Four burning maps. Grid tactics with cover, hills, counters,
       backstabs, fireballs and a boss who sets you alight for standing near him.</p>
    <div class="cols">
      <div><b>The Ember Company</b><br>
        🛡 Bram, Bladewarden — Cleave<br>🏹 Sella, Longbow — Pinning Volley<br>
        🔥 Ivo, Pyromancer — Fireball<br>✦ Mira, Dawn Cleric — Mend<br>
        🗡 Kett, Skirmisher — Shadow Dash</div>
      <div><b>The Campaign</b><br>
        1 · Ashen Ford — rout the host<br>2 · Beacon Hill — seize the beacon<br>
        3 · Hold the Shrine — survive 7 turns<br>4 · Heart of Cinders — slay Vael</div>
    </div>
    <div class="menu">
      ${Object.entries(DIFFICULTIES).map(([id, d]) =>
        `<button data-diff="${id}" class="${id === "veteran" ? "primary" : ""}">${d.name}<small>${d.note}</small></button>`).join("")}
    </div>
    <p style="font-size:14px;margin-top:12px">Pick a difficulty to begin · H for full help · mouse or keyboard</p>`);
  overlay.querySelectorAll("[data-diff]").forEach(b => b.addEventListener("click", () => {
    state.difficulty = b.dataset.diff;
    state.difficultyName = DIFFICULTIES[state.difficulty].name;
    state.heroLevels = {};
    startMap(0);
  }));
}

function showHelp() {
  const overlay = showOverlay(`
    <h2>How to play Emberfall Tactics</h2>
    <div class="cols">
      <div><b>Your turn</b><br>
        Each hero has <b>2 AP</b>: move (blue tiles), attack (red), ability, or Wait — any order.<br>
        Click a foe in range to see the <b>forecast</b> (damage / hit% / crit% / counter),
        click again to strike. <b>Undo Move</b> takes back a move before you attack.<br>
        <b>Tab</b> cycles heroes · <b>Arrows+Enter</b> play by keyboard · <b>E</b> ends turn · <b>Esc</b> cancels.</div>
      <div><b>Terrain &amp; tricks</b><br>
        🌲 Forest: −20% to be hit · ⛰ Hill: +1 range, +10% hit<br>
        🧱 Walls block sight · 🌊 Rivers block all but Wraiths<br>
        🗡 Kett backstabs for +60% · 🔥 Burning ticks 4/turn<br>
        ✦ Shrine heals 4/turn · Defenders <b>counterattack</b> if they can reach you.</div>
    </div>
    <div class="menu"><button class="primary" id="ov-close">Back to the battle</button></div>`);
  overlay.querySelector("#ov-close").addEventListener("click", () => {
    if (state.screen === "title") showTitle(); else hideOverlay();
  });
}

// ---------- input wiring ----------
canvas.addEventListener("mousemove", e => {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / TILE), y = Math.floor((e.clientY - r.top) / TILE);
  view.hover = { x, y }; view.cursor = { x, y };
  view.hoverUnit = unitAt(state, x, y);
  const u = view.selected;
  if (u && view.hoverUnit?.team === "enemy" && canAttackFrom(state, u, u, view.hoverUnit)
      && !view.pendingTarget) {
    renderForecast(state, u, view.hoverUnit, forecastAttack(state, u, view.hoverUnit,
      view.armed === "ability" && u.cls === "pyromancer" ? { noCounter: true } : {}),
      view.armed === "ability" ? CLASSES[u.cls].ability.name : null);
  } else if (!view.pendingTarget) renderForecast(state, null, null, null);
  // Path preview to the hovered move tile.
  view.path = u && view.reach?.has(key(x, y)) && !view.hoverUnit ? pathTo(view.reach, x, y) : [];
  renderUnitCard(state, u || view.hoverUnit || null,
    !u && !view.hoverUnit ? TERRAIN[terrainAt(state.map, x, y)] : null);
});
canvas.addEventListener("click", e => {
  const r = canvas.getBoundingClientRect();
  clickTile(Math.floor((e.clientX - r.left) / TILE), Math.floor((e.clientY - r.top) / TILE));
});
document.getElementById("btn-end").addEventListener("click", endTurn);
document.getElementById("btn-help").addEventListener("click", showHelp);
document.getElementById("btn-sound").addEventListener("click", e => {
  setSoundEnabled(!soundEnabled());
  e.target.textContent = `Sound: ${soundEnabled() ? "On" : "Off"}`;
});
document.getElementById("btn-undo").addEventListener("click", () => {
  const undo = view.undo;
  if (!undo || state.busy) return;
  undo.unit.x = undo.x; undo.unit.y = undo.y;
  undo.unit.drawX = undo.x; undo.unit.drawY = undo.y; undo.unit.ap = undo.ap;
  view.undo = null; view.selected = undo.unit;
  pushLog(state, `${undo.unit.name} steps back — move undone.`);
  computeOverlays(); refresh();
});
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (k === "h") { showHelp(); return; }
  if (state.screen !== "playing") return;
  if (k === "escape") { clearSelection(); refresh(); }
  else if (k === "e") endTurn();
  else if (k === "tab") {
    e.preventDefault();
    const ready = heroesAlive().filter(h => h.ap > 0);
    if (ready.length) {
      const i = ready.indexOf(view.selected);
      select(ready[(i + 1) % ready.length]);
    }
  } else if (k === "1") onActionButton("attack");
  else if (k === "2") onActionButton("ability");
  else if (k === "enter") clickTile(view.cursor.x, view.cursor.y);
  else if (k.startsWith("arrow")) {
    e.preventDefault();
    const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    view.cursor = { x: Math.max(0, Math.min(MAP_W - 1, view.cursor.x + d[0])),
                    y: Math.max(0, Math.min(MAP_H - 1, view.cursor.y + d[1])) };
    view.hover = view.cursor;
  }
});

// ---------- render loop ----------
let lastFrame = performance.now();
function frame(now) {
  state.time += Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  state.fx = state.fx.filter(fx => state.time - fx.born < fx.life);
  drawBoard(ctx, state, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- screenshot staging (?shot=cover|forecast|enemy|victory) ----------
// Real game states, arranged deterministically: every screenshot shows the
// grid, units with ranges, the turn order and the enemy force.
function stage(shot) {
  state.rng = mulberry32(7);
  if (shot === "cover") {
    startMap(0);
    const by = cls => state.units.find(u => u.cls === cls);
    const place = (u, x, y, hp) => { u.x = x; u.y = y; u.drawX = x; u.drawY = y; if (hp) u.hp = hp; };
    place(by("warden"), 5, 4, 29); place(by("skirmisher"), 4, 7, 26);
    place(by("longbow"), 4, 2, 24); place(by("pyromancer"), 5, 5, 22); place(by("cleric"), 3, 4, 26);
    place(state.units.filter(u => u.cls === "husk")[0], 8, 3, 15);
    place(state.units.filter(u => u.cls === "husk")[1], 8, 5, 22);
    place(by("brute"), 9, 4, 38);
    state.turn = 3;
    state.log = [];
    pushLog(state, "Sella's Pinning Volley slows the Cinder Husk. ❄");
    pushLog(state, "Ivo hits Cinder Husk for 9 — it is Burning! 🔥", "good");
    pushLog(state, "Bram holds the bridge. The brute is coming.", "sys");
    view.selected = by("pyromancer");
    view.armed = "ability";
    computeOverlays();
    const target = state.units.filter(u => u.cls === "husk")[1];
    view.hover = { x: target.x, y: target.y }; view.cursor = view.hover;
    renderForecast(state, by("pyromancer"), target,
      forecastAttack(state, by("pyromancer"), target, { noCounter: true }), "Fireball");
    refresh();
  } else if (shot === "forecast") {
    startMap(3);
    const by = cls => state.units.find(u => u.cls === cls);
    const place = (u, x, y, hp) => { u.x = x; u.y = y; u.drawX = x; u.drawY = y; if (hp) u.hp = hp; };
    place(by("warden"), 7, 4, 31); place(by("skirmisher"), 10, 4, 20);
    place(by("spitter"), 11, 5, 18);
    place(by("longbow"), 4, 2, 24); place(by("pyromancer"), 4, 6, 18); place(by("cleric"), 5, 4, 26);
    by("skirmisher").shielded = true;
    state.turn = 5;
    state.log = [];
    pushLog(state, "Vael's cinder aura scorches Kett! 🔥", "bad");
    pushLog(state, "Mira mends Kett for 14 and Shields them. 🛡", "good");
    pushLog(state, "Kett is behind Vael — backstab ready.", "sys");
    view.selected = by("skirmisher");
    computeOverlays();
    const lord = by("emberlord");
    lord.facing = [-1, 0];
    view.hover = { x: lord.x, y: lord.y }; view.cursor = view.hover;
    renderForecast(state, by("skirmisher"), lord, forecastAttack(state, by("skirmisher"), lord));
    refresh();
  } else if (shot === "enemy") {
    startMap(1);
    const by = cls => state.units.find(u => u.cls === cls);
    const place = (u, x, y, hp) => { u.x = x; u.y = y; u.drawX = x; u.drawY = y; if (hp) u.hp = hp; };
    place(by("skirmisher"), 6, 4, 26); place(by("warden"), 4, 4, 34);
    place(by("longbow"), 3, 2, 19); place(by("pyromancer"), 3, 6, 22); place(by("cleric"), 4, 6, 26);
    const wraiths = state.units.filter(u => u.cls === "wraith");
    place(wraiths[0], 7, 3, 20); place(wraiths[1], 8, 5, 14);
    state.turn = 4; state.phase = "enemy";
    for (const h of heroesAlive()) h.ap = 0;
    state.log = [];
    pushLog(state, "Ember Wraith hits Sella for 8. Sella 19/24 HP.", "bad");
    pushLog(state, "Kett races for the beacon — one more turn!", "sys");
    pushLog(state, "— Enemy phase, turn 4 —", "sys");
    showBanner("ENEMY PHASE", "The wraiths hunt your back line…", true, 60000);
    clearSelection(); refresh();
  } else if (shot === "victory") {
    startMap(0);
    state.turn = 6; state.kills = 6;
    for (const foe of foesAlive()) foe.hp = 0;
    mapVictory("The ford is quiet. The ember host is routed!");
  }
}

const shot = params.get("shot");
if (shot) stage(shot); else showTitle();
