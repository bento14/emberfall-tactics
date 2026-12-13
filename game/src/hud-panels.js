// hud-panels.js — the DOM side of Emberfall Tactics: turn-order strip, unit
// card, attack forecast with reasons, ability buttons, battle log, and the
// title / help / victory overlays. main.js feeds it state; it never mutates.

import { CLASSES, TERRAIN } from "./classes-and-enemies.js";
import { terrainAt } from "./maps-and-campaign.js";
import { movePoints, effectiveRange } from "./board-rules.js";

const $ = id => document.getElementById(id);

export function renderTurnStrip(state, activeUnit) {
  const strip = $("turn-strip");
  const order = [...state.units].filter(u => u.hp > 0)
    .sort((a, b) => (a.team === b.team
      ? CLASSES[b.cls].speed - CLASSES[a.cls].speed
      : a.team === "player" ? -1 : 1));
  strip.innerHTML = `<span class="strip-label">TURN ORDER</span>` + order.map(u => {
    const cls = CLASSES[u.cls];
    const done = u.team === "player" ? u.ap <= 0 : state.phase === "player" || u.acted;
    return `<span class="chip ${u.team} ${done ? "done" : ""} ${u === activeUnit ? "active" : ""}">
      <span class="dot" style="background:${cls.color}"></span>${u.name.replace(/^(Cinder|Gloom|Ash|Ember) /, "").replace("Vael, the Emberlord", "Vael ★")}
      <small>${u.hp}♥</small></span>`;
  }).join("");
}

export function renderHeader(state) {
  $("map-name").textContent = state.map.name;
  let obj = state.map.objective;
  if (state.map.objectiveType === "survive")
    obj += ` — turn ${Math.min(state.turn, state.map.surviveTurns)}/${state.map.surviveTurns}`;
  if (state.map.objectiveType === "rout")
    obj += ` — ${state.units.filter(u => u.team === "enemy" && u.hp > 0).length} foes remain`;
  $("objective").textContent = obj;
  const banner = $("phase-banner");
  banner.textContent = state.phase === "player" ? "⚔ PLAYER PHASE" : "🔥 ENEMY PHASE";
  banner.className = state.phase === "player" ? "" : "enemy";
  $("turn-count").textContent =
    `Turn ${state.turn} · ${state.difficultyName} · Heroes ${state.units.filter(u => u.team === "player" && u.hp > 0).length}/5 alive`;
}

export function renderUnitCard(state, unit, tileInfo) {
  const card = $("unit-card");
  if (!unit) {
    card.innerHTML = tileInfo
      ? `<div class="u-name">${tileInfo.name}</div><div class="u-desc">${tileInfo.desc}</div>`
      : `<div class="u-name">Ember Company</div><div class="u-desc">Select a hero (blue ring).
         Blue tiles = move, red = attack range. Forest gives cover, hills extend range,
         walls block sight. End Turn when every hero has acted.</div>`;
    return;
  }
  const cls = CLASSES[unit.cls];
  const [lo, hi] = effectiveRange(state, unit);
  const terr = TERRAIN[terrainAt(state.map, unit.x, unit.y)];
  const status = [unit.burning && "🔥 Burning (−4/turn)", unit.slowed && "❄ Slowed",
    unit.shielded && "🛡 Shielded"].filter(Boolean).join(" · ");
  card.innerHTML = `
    <div class="u-head"><div class="u-swatch" style="background:${cls.color}"></div>
      <div><div class="u-name">${unit.name}</div>
      <div class="u-class">${cls.name} · ${cls.weapon} · on ${terr.name}</div></div>
      <div style="margin-left:auto" class="pips">${unit.team === "player" ? "●".repeat(unit.ap) + "○".repeat(2 - unit.ap) : ""}</div>
    </div>
    <div class="hpbar ${unit.hp / unit.maxHp < 0.35 ? "low" : ""}"><i style="width:${unit.hp / unit.maxHp * 100}%"></i></div>
    <div class="u-stats"><span>HP <b>${unit.hp}/${unit.maxHp}</b></span><span>ATK <b>${cls.atk + (unit.atkBonus || 0)}</b></span>
      <span>DEF <b>${cls.def}</b></span><span>MOVE <b>${movePoints(unit)}</b></span>
      <span>RANGE <b>${lo}–${hi}</b></span><span>HIT <b>${cls.hit}%</b></span><span>CRIT <b>${cls.crit}%</b></span></div>
    <div class="u-desc">${cls.desc}${status ? `<br><b>${status}</b>` : ""}</div>`;
}

export function renderForecast(state, attacker, defender, forecast, abilityName) {
  const box = $("forecast");
  if (!forecast) { box.classList.add("hidden"); return; }
  box.classList.remove("hidden");
  const f = forecast;
  const counter = f.counter
    ? `<div class="f-row"><span>Counter (${CLASSES[defender.cls].weapon})</span>
       <b>${f.counter.dmg} dmg · ${f.counter.hit}% hit</b></div>` : "";
  box.innerHTML = `
    <div class="f-title">${abilityName || "Attack"}: ${attacker.name} → ${defender.name}${f.kills ? " ☠ LETHAL" : ""}</div>
    <div class="f-row"><span>Damage</span><b>${f.dmg}${f.crit ? ` (crit ${Math.round(f.dmg * 1.5)})` : ""}</b></div>
    <div class="f-row"><span>Hit chance</span><b>${f.hit}%</b></div>
    <div class="f-row"><span>Crit chance</span><b>${f.crit}%</b></div>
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
  mk(`⚔ Attack — ${cls.weapon}`, `Range ${cls.range[0]}–${cls.range[1]} · costs 1 AP`, "attack", unit.ap < 1);
  if (cls.ability) mk(`✦ ${cls.ability.name}`, `${cls.ability.desc} Costs 1 AP.`, "ability", unit.ap < 1);
  mk("⏳ Wait", "End this hero's turn (keeps position).", "wait", unit.ap < 1);
}

export function pushLog(state, text, kind = "") {
  state.log.unshift({ text, kind });
  state.log = state.log.slice(0, 7);
  $("log").innerHTML = state.log.map(l => `<div class="${l.kind}">${l.text}</div>`).join("");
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
