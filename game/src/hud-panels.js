// hud-panels.js — DOM side of Emberfall Tactics v2: turn-order strip with
// HP mini-bars, header with objective progress, unit card with stat chips,
// versus-style forecast (HP before→after bars for attacker and defender,
// counter included), action buttons incl. Guard, battle log, overlays.
// main.js feeds it state; this module never mutates the game.

import { CLASSES, TERRAIN } from "./classes-and-enemies.js";
import { terrainAt } from "./maps-and-campaign.js";
import { movePoints, effectiveRange, effectiveDef, alive } from "./board-rules.js";

const $ = id => document.getElementById(id);
const shortName = u => u.name
  .replace(/^(Cinder|Gloom|Ash|Ember) /, "")
  .replace("Vael, the Emberlord", "Vael ★");

export function renderTurnStrip(state, activeUnit) {
  const order = alive(state).sort((a, b) => a.team === b.team
    ? CLASSES[b.cls].speed - CLASSES[a.cls].speed
    : a.team === "player" ? -1 : 1);
  $("turn-strip").innerHTML = `<span class="strip-label">TURN<br>ORDER</span>`
    + order.map(u => {
      const cls = CLASSES[u.cls];
      const done = u.team === "player" ? u.ap <= 0
        : state.phase === "player" || u.acted;
      const frac = Math.round(u.hp / u.maxHp * 100);
      return `<span class="chip ${u.team} ${done ? "done" : ""} ${u === activeUnit ? "active" : ""}"
        title="${u.name} — ${cls.name}">
        <span class="dot" style="background:${cls.color}">${cls.glyph}</span>
        <span class="chip-name">${shortName(u)}</span>
        <span class="chip-hp"><i style="width:${frac}%"></i></span>
        <small>${u.hp}♥</small></span>`;
    }).join("");
}

export function renderHeader(state) {
  $("map-name").textContent = state.map.name;
  const foes = alive(state, "enemy").length;
  const heroes = alive(state, "player").length;
  let obj = state.map.objective, pct = 0;
  if (state.map.objectiveType === "rout") {
    const total = state.map.foes.length;
    obj += ` — ${foes} foes remain`;
    pct = Math.round((total - foes) / total * 100);
  } else if (state.map.objectiveType === "survive") {
    obj += ` — turn ${Math.min(state.turn, state.map.surviveTurns)}/${state.map.surviveTurns}`;
    pct = Math.round(Math.min(state.turn, state.map.surviveTurns)
      / state.map.surviveTurns * 100);
  } else if (state.map.objectiveType === "boss") {
    const lord = alive(state, "enemy").find(u => CLASSES[u.cls].boss);
    obj += lord ? ` — Vael ${lord.hp}/${lord.maxHp} HP` : " — Vael has fallen";
    pct = lord ? Math.round((1 - lord.hp / lord.maxHp) * 100) : 100;
  } else if (state.map.objectiveType === "seize") {
    pct = heroes && alive(state, "player")
      .some(h => terrainAt(state.map, h.x, h.y) === "*") ? 90 : 35;
  }
  $("objective").textContent = obj;
  $("objective-bar").style.width = pct + "%";
  const banner = $("phase-banner");
  banner.textContent = state.phase === "player" ? "⚔ PLAYER PHASE" : "🔥 ENEMY PHASE";
  banner.className = state.phase === "player" ? "" : "enemy";
  $("turn-count").textContent =
    `Turn ${state.turn} · ${state.difficultyName} · Heroes ${heroes}/5 · Foes ${foes}`;
}

export function renderUnitCard(state, unit, tileInfo) {
  const card = $("unit-card");
  if (!unit) {
    card.innerHTML = tileInfo
      ? `<div class="u-head"><div class="u-swatch terrain">${tileInfo.icon}</div>
           <div><div class="u-name">${tileInfo.name}</div>
           <div class="u-class">terrain · move cost ${tileInfo.cost >= 99 ? "impassable" : tileInfo.cost}
           ${tileInfo.cover ? ` · cover ${tileInfo.cover}` : ""}</div></div></div>
         <div class="u-desc">${tileInfo.desc}</div>`
      : `<div class="u-name">Ember Company</div>
         <div class="u-desc">Select a hero (blue ring). <b>Cyan</b> = move (number = cost),
         <b>red reticle</b> = attack, <b>T</b> = enemy threat zone.
         Forest gives cover, hills extend range, walls block sight,
         allies beside you grant Support +10% hit.</div>`;
    return;
  }
  const cls = CLASSES[unit.cls];
  const [lo, hi] = effectiveRange(state, unit);
  const terr = TERRAIN[terrainAt(state.map, unit.x, unit.y)];
  const status = [
    unit.burning && "🔥 Burning (−4/turn)",
    unit.slowed && "❄ Slowed (move −2)",
    unit.shielded && "🛡 Shielded (+4 def)",
    unit.guarding && "⛨ Guarding (+3 def)",
  ].filter(Boolean).join(" · ");
  const frac = unit.hp / unit.maxHp;
  card.innerHTML = `
    <div class="u-head">
      <div class="u-swatch" style="background:linear-gradient(160deg,${cls.color},${cls.dark})">${cls.icon}</div>
      <div><div class="u-name">${unit.name}</div>
      <div class="u-class">${cls.name} · ${cls.weapon} · on ${terr.icon} ${terr.name}</div></div>
      <div class="pips" title="Action points">${unit.team === "player"
        ? "●".repeat(unit.ap) + "○".repeat(2 - unit.ap) : ""}</div>
    </div>
    <div class="hpbar ${frac < 0.35 ? "low" : ""}"><i style="width:${frac * 100}%"></i>
      <span>HP ${unit.hp}/${unit.maxHp}</span></div>
    <div class="u-stats">
      <span>ATK <b>${cls.atk + (unit.atkBonus || 0)}</b></span>
      <span>DEF <b>${effectiveDef(unit)}</b></span>
      <span>MOVE <b>${movePoints(unit)}</b></span>
      <span>RANGE <b>${lo}–${hi}</b></span>
      <span>HIT <b>${cls.hit}%</b></span>
      <span>CRIT <b>${cls.crit}%</b></span>
    </div>
    <div class="u-desc">${cls.desc}${status ? `<br><b class="status">${status}</b>` : ""}</div>`;
}

function hpVersus(label, unit, hpAfter, cls) {
  const before = unit.hp / unit.maxHp * 100;
  const after = hpAfter / unit.maxHp * 100;
  return `<div class="f-versus ${cls}">
    <span class="f-vname">${label}</span>
    <span class="f-vbar"><i class="ghost" style="width:${before}%"></i>
      <i class="after" style="width:${after}%"></i></span>
    <b>${unit.hp} → ${hpAfter}${hpAfter <= 0 ? " ☠" : ""}</b></div>`;
}

// Versus forecast: both HP bars before→after, damage/hit/crit, the counter
// you would eat, and every modifier named. No surprises after committing.
export function renderForecast(state, attacker, defender, forecast, abilityName) {
  const box = $("forecast");
  if (!forecast) { box.classList.add("hidden"); return; }
  box.classList.remove("hidden");
  const f = forecast;
  const counter = f.counter
    ? `<div class="f-row counter"><span>↩ Counter (${CLASSES[defender.cls].weapon})</span>
       <b>${f.counter.dmg} dmg · ${f.counter.hit}% hit</b></div>` : "";
  box.innerHTML = `
    <div class="f-title">${abilityName || "Attack"}: ${attacker.name} → ${defender.name}
      ${f.kills ? `<span class="lethal">☠ LETHAL</span>` : ""}
      ${f.backstab ? `<span class="lethal">🗡 BACKSTAB</span>` : ""}</div>
    ${hpVersus(shortName(defender), defender, f.defenderHpAfter, "foe")}
    ${hpVersus(shortName(attacker), attacker, f.attackerHpAfter, "hero")}
    <div class="f-grid">
      <span>Damage <b>${f.dmg}</b> <small>(crit ${f.critDmg})</small></span>
      <span>Hit <b>${f.hit}%</b></span>
      <span>Crit <b>${f.crit}%</b></span>
    </div>
    ${counter}
    ${f.reasons.length ? `<div class="f-why">Why: ${f.reasons.join(" · ")}</div>` : ""}
    <div class="f-why">Click the target again to strike · Esc to cancel</div>`;
}

export function renderActions(state, unit, armed, onAction) {
  const box = $("actions");
  box.innerHTML = "";
  if (!unit || unit.team !== "player" || state.phase !== "player") return;
  const cls = CLASSES[unit.cls];
  const mk = (label, sub, id, disabled) => {
    const b = document.createElement("button");
    b.innerHTML = `${label}<small>${sub}</small>`;
    if (armed === id) b.className = "armed";
    b.disabled = disabled;
    b.onclick = () => onAction(id);
    box.appendChild(b);
  };
  mk(`⚔ Attack — ${cls.weapon} <kbd>1</kbd>`,
     `Range ${cls.range[0]}–${cls.range[1]} · red reticles · 1 AP`, "attack", unit.ap < 1);
  if (cls.ability)
    mk(`✦ ${cls.ability.name} <kbd>2</kbd>`,
       `${cls.ability.desc} 1 AP.`, "ability", unit.ap < 1);
  mk(`⛨ Guard <kbd>3</kbd>`,
     "+3 DEF until your next turn. Hold the bridge. 1 AP.", "guard", unit.ap < 1);
  mk("⏳ Wait <kbd>4</kbd>", "End this hero's turn (keeps position).", "wait", unit.ap < 1);
}

export function pushLog(state, text, kind = "") {
  state.log.unshift({ text, kind });
  state.log = state.log.slice(0, 7);
  $("log").innerHTML = state.log
    .map(l => `<div class="${l.kind}">${l.text}</div>`).join("");
}

export function showBanner(title, sub, enemy = false, ms = 1300) {
  const b = $("banner");
  $("banner-title").textContent = title;
  $("banner-sub").textContent = sub;
  b.className = enemy ? "enemy" : "";
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => b.classList.add("hidden"), ms);
}

export function showOverlay(html) {
  const o = $("overlay");
  o.innerHTML = html;
  o.classList.remove("hidden");
  return o;
}
export function hideOverlay() { $("overlay").classList.add("hidden"); }
