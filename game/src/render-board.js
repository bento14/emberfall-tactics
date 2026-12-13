// render-board.js — all canvas art for Emberfall Tactics v2, drawn in code.
// v2 art pass: textured meadow with grass/flowers/rocks, layered pines,
// contour hills, animated river foam, railed bridges, mossy ruins with
// torches, glowing beacon/shrine; bigger class characters with faces,
// capes, belts and oversized weapons; threat-zone hatching, move-cost
// pips, arrowed path preview, target reticles and fat segmented HP bars —
// everything readable at contact-sheet thumbnail size.

import { CLASSES } from "./classes-and-enemies.js";
import { MAP_W, MAP_H } from "./maps-and-campaign.js";

export const TILE = 70;
const W = MAP_W * TILE, H = MAP_H * TILE;

// Deterministic per-tile decoration: hand-placed look, zero flicker.
function deco(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h >> 8) % 1000) / 1000;
}

export function drawBoard(ctx, state, view) {
  ctx.clearRect(0, 0, W, H);
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) drawTerrain(ctx, state, x, y);
  drawOverlays(ctx, state, view);
  const units = [...state.units].filter(u => u.hp > 0)
    .sort((a, b) => a.drawY - b.drawY);
  for (const u of units) drawUnit(ctx, state, u, view);
  drawEffects(ctx, state);
  // Soft vignette always; ember-red on the enemy phase.
  const g = ctx.createRadialGradient(W / 2, H / 2, H / 3, W / 2, H / 2, W / 1.35);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, state.phase === "enemy"
    ? "rgba(120,20,10,0.34)" : "rgba(20,10,2,0.22)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function drawTerrain(ctx, state, x, y) {
  const px = x * TILE, py = y * TILE, t = state.map.grid[y][x];
  const alt = (x + y) % 2 === 0;
  if (t === "~") {
    const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
    g.addColorStop(0, alt ? "#35708f" : "#2e6482");
    g.addColorStop(1, alt ? "#26536e" : "#214a63");
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    // Animated foam streaks drifting downstream.
    ctx.strokeStyle = "rgba(200,238,255,0.65)"; ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const wy = py + 15 + i * 20 + deco(x, y, i) * 6;
      const drift = ((state.time * 14 + deco(x, y, i + 9) * 40) % 34) - 17;
      ctx.beginPath();
      ctx.moveTo(px + 10 + drift, wy);
      ctx.quadraticCurveTo(px + 26 + drift, wy - 6, px + 42 + drift, wy);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    for (let i = 0; i < 3; i++)
      ctx.fillRect(px + 8 + deco(x, y, i + 20) * 54,
                   py + 8 + deco(y, x, i + 20) * 54, 3, 2);
  } else if (t === "=") {
    ctx.fillStyle = "#2e6482"; ctx.fillRect(px, py, TILE, TILE);
    // Plank deck with rails and posts.
    ctx.fillStyle = "#9a6c3c"; ctx.fillRect(px, py + 9, TILE, TILE - 18);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#8a6238" : "#a57644";
      ctx.fillRect(px + 2 + i * 14, py + 9, 12, TILE - 18);
    }
    ctx.strokeStyle = "rgba(60,38,16,0.55)"; ctx.lineWidth = 1.4;
    for (let i = 0; i <= 5; i++) {
      ctx.beginPath(); ctx.moveTo(px + i * 14, py + 9);
      ctx.lineTo(px + i * 14, py + TILE - 9); ctx.stroke();
    }
    ctx.fillStyle = "#5d4020";
    ctx.fillRect(px, py + 5, TILE, 6); ctx.fillRect(px, py + TILE - 11, TILE, 6);
    for (const ox of [6, 32, 58]) {
      ctx.fillRect(px + ox, py + 2, 6, 12);
      ctx.fillRect(px + ox, py + TILE - 14, 6, 12);
    }
  } else {
    // Meadow base with two-tone checker, mown stripes and texture.
    ctx.fillStyle = alt ? "#648544" : "#5a7a3d"; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = alt ? "rgba(255,246,200,0.07)" : "rgba(30,50,16,0.08)";
    ctx.fillRect(px, py, TILE, TILE / 2);
    // Grass tufts
    ctx.strokeStyle = "rgba(46,85,39,0.8)"; ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const gx = px + 7 + deco(x, y, i) * 56, gy = py + 12 + deco(y, x, i) * 50;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 3, gy - 7);
      ctx.moveTo(gx + 6, gy); ctx.lineTo(gx + 8.5, gy - 6);
      ctx.stroke();
    }
    // Wildflowers + pebbles, sparse and deterministic.
    if (deco(x, y, 31) > 0.55) {
      const cols = ["#ffd166", "#ff9ecb", "#ffffff", "#c9a8ff"];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = cols[Math.floor(deco(x, y, 32 + i) * 4)];
        ctx.beginPath();
        ctx.arc(px + 10 + deco(x, y, 35 + i) * 50,
                py + 10 + deco(y, x, 35 + i) * 50, 2.4, 0, 7);
        ctx.fill();
      }
    }
    if (deco(x, y, 41) > 0.7) {
      ctx.fillStyle = "#8d8578";
      ctx.beginPath();
      ctx.ellipse(px + 14 + deco(x, y, 42) * 42, py + 48 + deco(y, x, 42) * 12,
                  6, 4, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#a39a8a";
      ctx.beginPath();
      ctx.ellipse(px + 12 + deco(x, y, 42) * 42, py + 46 + deco(y, x, 42) * 12,
                  4, 2.6, 0, 0, 7);
      ctx.fill();
    }
    if (t === "F") drawTrees(ctx, px, py, x, y);
    if (t === "H") drawHill(ctx, px, py, x, y);
    if (t === "#") drawRuin(ctx, px, py, x, y, state.time);
    if (t === "*") drawBeacon(ctx, px, py, state.time);
    if (t === "S") drawShrine(ctx, px, py, state.time);
  }
  ctx.strokeStyle = "rgba(20,12,4,0.25)"; ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
}

function drawTrees(ctx, px, py, x, y) {
  // Ground shadow first so the grove sits on the tile.
  ctx.fillStyle = "rgba(24,44,18,0.35)";
  ctx.beginPath(); ctx.ellipse(px + 35, py + 60, 30, 8, 0, 0, 7); ctx.fill();
  for (const [ox, oy, s] of [[18, 46, 1.05], [48, 36, 0.85], [34, 58, 0.75], [56, 56, 0.6]]) {
    const jx = (deco(x, y, ox) - .5) * 7;
    ctx.fillStyle = "#4a3220"; ctx.fillRect(px + ox + jx - 3, py + oy, 6, 12 * s);
    const layers = [[19, 2, "#24491f"], [15, -13, "#2e5527"], [10.5, -27, "#3a6b32"]];
    for (const [w, dy, col] of layers) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(px + ox + jx, py + oy + dy * s - 13 * s);
      ctx.lineTo(px + ox + jx - w * s, py + oy + dy * s + 6);
      ctx.lineTo(px + ox + jx + w * s, py + oy + dy * s + 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(190,230,150,0.5)";
    ctx.beginPath(); ctx.arc(px + ox + jx - 4 * s, py + oy - 24 * s, 2.2 * s, 0, 7); ctx.fill();
  }
}

function drawHill(ctx, px, py, x, y) {
  ctx.fillStyle = "rgba(60,44,18,0.3)";
  ctx.beginPath(); ctx.ellipse(px + 35, py + 62, 31, 7, 0, 0, 7); ctx.fill();
  const g = ctx.createLinearGradient(px, py + 6, px, py + 62);
  g.addColorStop(0, "#b39b63"); g.addColorStop(1, "#7d6a3e");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(px + 4, py + 60);
  ctx.quadraticCurveTo(px + 35, py + 2, px + 66, py + 60);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(70,54,24,0.55)"; ctx.lineWidth = 2;
  for (const [w, yy] of [[24, 50], [17, 40], [10, 30]]) {
    ctx.beginPath();
    ctx.moveTo(px + 35 - w, py + yy);
    ctx.quadraticCurveTo(px + 35, py + yy - 9, px + 35 + w, py + yy);
    ctx.stroke();
  }
  // Summit flag: high ground you can spot from across the room.
  ctx.strokeStyle = "#5d4020"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px + 35, py + 22); ctx.lineTo(px + 35, py + 6); ctx.stroke();
  ctx.fillStyle = "#e5484d";
  ctx.beginPath(); ctx.moveTo(px + 35, py + 6); ctx.lineTo(px + 47, py + 10);
  ctx.lineTo(px + 35, py + 14); ctx.closePath(); ctx.fill();
  if (deco(x, y, 51) > 0.4) { // boulder
    ctx.fillStyle = "#8d8578";
    ctx.beginPath(); ctx.ellipse(px + 16, py + 56, 7, 5, 0, 0, 7); ctx.fill();
  }
}

function drawRuin(ctx, px, py, x, y, time) {
  ctx.fillStyle = "rgba(30,24,18,0.35)";
  ctx.beginPath(); ctx.ellipse(px + 35, py + 63, 32, 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#6e6258"; ctx.fillRect(px + 3, py + 15, TILE - 6, TILE - 19);
  ctx.fillStyle = "#857768"; ctx.fillRect(px + 3, py + 15, TILE - 6, 10);
  ctx.strokeStyle = "rgba(30,24,18,0.65)"; ctx.lineWidth = 2;
  for (let r = 0; r < 3; r++) {
    ctx.beginPath(); ctx.moveTo(px + 3, py + 31 + r * 14);
    ctx.lineTo(px + TILE - 3, py + 31 + r * 14); ctx.stroke();
    const off = (r % 2) * 16 + deco(x, y, r) * 6;
    for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.moveTo(px + 15 + off + c * 20, py + 17 + r * 14);
      ctx.lineTo(px + 15 + off + c * 20, py + 31 + r * 14);
      ctx.stroke();
    }
  }
  // Broken battlements + moss.
  ctx.fillStyle = "#574c42";
  ctx.beginPath(); ctx.moveTo(px + 3, py + 15); ctx.lineTo(px + 24, py + 3);
  ctx.lineTo(px + 38, py + 15); ctx.closePath(); ctx.fill();
  ctx.fillRect(px + 50, py + 7, 13, 9);
  ctx.fillStyle = "rgba(90,140,70,0.75)";
  for (let i = 0; i < 3; i++)
    ctx.fillRect(px + 8 + deco(x, y, 60 + i) * 48, py + 18 + deco(y, x, 60 + i) * 36, 9, 5);
  // Wall torch, flickering.
  const fl = 1 + Math.sin(time * 9 + x * 3 + y) * 0.18;
  const tg = ctx.createRadialGradient(px + 58, py + 30, 1, px + 58, py + 30, 15 * fl);
  tg.addColorStop(0, "rgba(255,220,140,0.9)"); tg.addColorStop(1, "rgba(255,110,30,0)");
  ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(px + 58, py + 30, 15 * fl, 0, 7); ctx.fill();
}

function drawBeacon(ctx, px, py, time) {
  const cx = px + 35, cy = py + 40;
  ctx.strokeStyle = "rgba(255,209,102,0.8)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 26 + Math.sin(time * 3) * 3, 8, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = "#7d7166"; ctx.fillRect(cx - 17, cy + 8, 34, 16);
  ctx.fillStyle = "#97897a"; ctx.fillRect(cx - 17, cy + 8, 34, 5);
  ctx.fillStyle = "#5d4020"; ctx.fillRect(cx - 4, cy - 24, 8, 34);
  ctx.fillRect(cx - 13, cy - 28, 26, 7);
  const fl = 1 + Math.sin(time * 6) * 0.16;
  const g = ctx.createRadialGradient(cx, cy - 34, 2, cx, cy - 34, 38 * fl);
  g.addColorStop(0, "rgba(255,228,160,0.98)");
  g.addColorStop(0.4, "rgba(255,150,50,0.7)");
  g.addColorStop(1, "rgba(255,110,30,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - 34, 38 * fl, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.moveTo(cx, cy - 52 * fl);
  ctx.quadraticCurveTo(cx + 11, cy - 32, cx, cy - 20);
  ctx.quadraticCurveTo(cx - 11, cy - 32, cx, cy - 52 * fl); ctx.fill();
  ctx.fillStyle = "#fff3c9";
  ctx.beginPath(); ctx.moveTo(cx, cy - 42 * fl);
  ctx.quadraticCurveTo(cx + 6, cy - 30, cx, cy - 23);
  ctx.quadraticCurveTo(cx - 6, cy - 30, cx, cy - 42 * fl); ctx.fill();
}

function drawShrine(ctx, px, py, time) {
  const cx = px + 35, cy = py + 42;
  ctx.strokeStyle = "rgba(255,240,190,0.75)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 27 + Math.sin(time * 2.4) * 3, 8, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = "#cfc4ae"; ctx.fillRect(cx - 21, cy + 12, 42, 9);
  ctx.fillRect(cx - 17, cy - 17, 8, 31); ctx.fillRect(cx + 9, cy - 17, 8, 31);
  ctx.fillStyle = "#b3a78e";
  ctx.fillRect(cx - 17, cy - 17, 8, 5); ctx.fillRect(cx + 9, cy - 17, 8, 5);
  ctx.beginPath(); ctx.moveTo(cx - 26, cy - 17); ctx.lineTo(cx, cy - 35);
  ctx.lineTo(cx + 26, cy - 17); ctx.closePath();
  ctx.fillStyle = "#e8dcc0"; ctx.fill();
  ctx.strokeStyle = "#8a7a5c"; ctx.lineWidth = 1.6; ctx.stroke();
  const pulse = 0.65 + Math.sin(time * 3) * 0.3;
  const g = ctx.createRadialGradient(cx, cy - 2, 1, cx, cy - 2, 20);
  g.addColorStop(0, `rgba(255,240,190,${pulse})`);
  g.addColorStop(1, "rgba(255,220,120,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - 2, 20, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(cx - 2.5, cy - 13, 5, 20); ctx.fillRect(cx - 8, cy - 7, 16, 5);
}

function drawOverlays(ctx, state, view) {
  // Threat zone under everything else: red-purple hatch = foe can hit here.
  if (view.threatOn && view.threatTiles?.length) {
    for (const t of view.threatTiles) {
      const px = t.x * TILE, py = t.y * TILE;
      ctx.fillStyle = "rgba(190,40,90,0.22)";
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = "rgba(255,90,140,0.38)"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 4, py + TILE - 4); ctx.lineTo(px + TILE - 4, py + 4);
      ctx.stroke();
    }
  }
  const paint = (tiles, fill, stroke) => {
    for (const t of tiles) {
      ctx.fillStyle = fill;
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      if (stroke) {
        ctx.strokeStyle = stroke; ctx.lineWidth = 2.4;
        ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
  };
  paint(view.moveTiles, "rgba(70,155,255,0.34)", "rgba(180,225,255,0.95)");
  paint(view.abilityTiles, "rgba(190,110,255,0.4)", "rgba(230,190,255,0.98)");
  paint(view.healTiles, "rgba(80,230,130,0.4)", "rgba(180,255,205,0.98)");
  // Move-cost pips: number in the corner of each reachable tile.
  if (view.reach && view.moveTiles.length) {
    ctx.font = "bold 12px Georgia"; ctx.textAlign = "left";
    for (const t of view.moveTiles) {
      const c = view.reach.get(t.x + "," + t.y)?.cost;
      if (!c) continue;
      ctx.fillStyle = "rgba(8,20,40,0.75)";
      ctx.beginPath(); ctx.arc(t.x * TILE + 12, t.y * TILE + 13, 9, 0, 7); ctx.fill();
      ctx.fillStyle = "#cfe9ff"; ctx.textAlign = "center";
      ctx.fillText(String(c), t.x * TILE + 12, t.y * TILE + 17);
    }
  }
  // Attack targets: red wash + pulsing reticle corners + crosshair.
  for (const t of view.attackTiles) {
    const px = t.x * TILE, py = t.y * TILE;
    ctx.fillStyle = "rgba(255,60,40,0.34)";
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    const r = 4 + Math.sin(state.time * 6) * 1.6;
    ctx.strokeStyle = "#ff5a3c"; ctx.lineWidth = 3.4;
    for (const [ox, oy, dx, dy] of [[r, r, 1, 1], [TILE - r, r, -1, 1],
                                    [r, TILE - r, 1, -1], [TILE - r, TILE - r, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + dx * 15, py + oy);
      ctx.lineTo(px + ox, py + oy);
      ctx.lineTo(px + ox, py + oy + dy * 15);
      ctx.stroke();
    }
  }
  // Arrowed path preview.
  if (view.path.length > 1) {
    ctx.strokeStyle = "#fff3c9"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = p.x * TILE + 35, cy = p.y * TILE + 48;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
    const last = view.path[view.path.length - 1];
    const prev = view.path[view.path.length - 2];
    const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    const hx = last.x * TILE + 35, hy = last.y * TILE + 48;
    ctx.fillStyle = "#fff3c9";
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(ang) * 11, hy + Math.sin(ang) * 11);
    ctx.lineTo(hx + Math.cos(ang + 2.5) * 9, hy + Math.sin(ang + 2.5) * 9);
    ctx.lineTo(hx + Math.cos(ang - 2.5) * 9, hy + Math.sin(ang - 2.5) * 9);
    ctx.closePath(); ctx.fill();
  }
  if (view.hover) {
    ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.6;
    const cx = view.cursor.x * TILE, cy = view.cursor.y * TILE;
    for (const [ox, oy, dx, dy] of [[4, 4, 1, 1], [66, 4, -1, 1], [4, 66, 1, -1], [66, 66, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + ox + dx * 14, cy + oy);
      ctx.lineTo(cx + ox, cy + oy); ctx.lineTo(cx + ox, cy + oy + dy * 14); ctx.stroke();
    }
  }
}

// One big readable character per class: cape/robe, face, belt, weapon, badge.
function drawUnit(ctx, state, u, view) {
  const cls = CLASSES[u.cls];
  const ready = u.team === "player" && u.ap > 0 && state.phase === "player";
  const bob = ready ? Math.sin(state.time * 4 + u.x * 1.7) * 1.8 : 0;
  const cx = u.drawX * TILE + 35, cy = u.drawY * TILE + 42 + bob;
  const done = u.team === "player" && u.ap <= 0 && state.phase === "player";
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // Shadow + team ring (blue heroes, red foes), selected = gold pulse.
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 21, 6.5, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.team === "player" ? "#6fc3ff" : "#ff7a6b"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(cx, cy + 21, 22, 7.5, 0, 0, 7); ctx.stroke();
  if (view.selected === u) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 21, 27 + Math.sin(state.time * 5) * 2.2, 9.5, 0, 0, 7);
    ctx.stroke();
  }
  if (u.guarding) { // Guard stance: translucent shield dome.
    ctx.strokeStyle = "rgba(140,220,255,0.9)"; ctx.lineWidth = 3;
    ctx.fillStyle = "rgba(110,190,255,0.16)";
    ctx.beginPath(); ctx.arc(cx, cy - 6, 27, Math.PI * 0.95, Math.PI * 2.05);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const flash = u.flashUntil > state.time;
  const body = flash ? "#ffffff" : cls.color;
  const dark = flash ? "#e8e8e8" : cls.dark;
  const trim = cls.trim;
  ctx.strokeStyle = "rgba(15,8,3,0.8)"; ctx.lineWidth = 2.2;

  const robe = (wTop, wBot, h) => {
    // Cape behind, robe in front, belt + trim stripe.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx - wTop - 4, cy - h + 4); ctx.lineTo(cx + wTop + 4, cy - h + 4);
    ctx.lineTo(cx + wBot + 5, cy + 22); ctx.lineTo(cx - wBot - 5, cy + 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx - wTop, cy - h); ctx.lineTo(cx + wTop, cy - h);
    ctx.lineTo(cx + wBot, cy + 21); ctx.lineTo(cx - wBot, cy + 21);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim; ctx.fillRect(cx - 2, cy - h + 3, 4, h + 14);
    ctx.fillStyle = "#3a2410"; ctx.fillRect(cx - wBot + 3, cy + 6, (wBot - 3) * 2, 5);
    ctx.fillStyle = "#ffd166"; ctx.fillRect(cx - 3.5, cy + 6.5, 7, 4);
  };
  const head = (skin = "#f0c8a0") => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(cx, cy - 27, 9.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#241408";
    ctx.fillRect(cx - 4.5, cy - 29, 2.6, 3.2); ctx.fillRect(cx + 2, cy - 29, 2.6, 3.2);
  };
  const glowEyes = () => {
    ctx.fillStyle = "#ffb45e";
    ctx.fillRect(cx - 5, cy - 29, 3.4, 3.4); ctx.fillRect(cx + 2, cy - 29, 3.4, 3.4);
  };

  switch (u.cls) {
    case "warden": {
      robe(14, 18, 15); head("#e8eef4");
      ctx.fillStyle = "#d94f4f"; // plume
      ctx.beginPath(); ctx.moveTo(cx - 2, cy - 44);
      ctx.quadraticCurveTo(cx + 16, cy - 42, cx + 13, cy - 27);
      ctx.lineTo(cx + 2, cy - 33); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#9fc4e8"; // tower shield with emblem
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 18); ctx.lineTo(cx - 3, cy - 18);
      ctx.lineTo(cx - 3, cy + 8); ctx.quadraticCurveTo(cx - 13, cy + 19, cx - 24, cy + 8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2e5f8f"; ctx.fillRect(cx - 17, cy - 14, 7, 22);
      ctx.fillStyle = "#ffd166";
      ctx.beginPath(); ctx.arc(cx - 13.5, cy - 3, 4.4, 0, 7); ctx.fill();
      ctx.strokeStyle = "#f2f7fc"; ctx.lineWidth = 4.5; // raised sword
      ctx.beginPath(); ctx.moveTo(cx + 16, cy - 6); ctx.lineTo(cx + 29, cy - 30); ctx.stroke();
      ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + 12, cy - 13); ctx.lineTo(cx + 20, cy - 6); ctx.stroke();
      break;
    }
    case "longbow": {
      robe(11, 16, 15); head();
      ctx.fillStyle = "#2f6136"; // hood
      ctx.beginPath(); ctx.arc(cx, cy - 29, 12, Math.PI * 0.95, Math.PI * 2.05);
      ctx.quadraticCurveTo(cx + 12, cy - 16, cx + 6, cy - 18);
      ctx.lineTo(cx - 6, cy - 18); ctx.quadraticCurveTo(cx - 12, cy - 16, cx - 12, cy - 29);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 4; // tall bow
      ctx.beginPath(); ctx.arc(cx + 15, cy - 12, 24, -1.3, 1.3); ctx.stroke();
      ctx.strokeStyle = "#f3e7d3"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx + 21.5, cy - 35); ctx.lineTo(cx + 21.5, cy + 11); ctx.stroke();
      ctx.strokeStyle = "#d8bd93"; ctx.lineWidth = 2.4; // nocked arrow
      ctx.beginPath(); ctx.moveTo(cx + 8, cy - 12); ctx.lineTo(cx + 27, cy - 12); ctx.stroke();
      ctx.fillStyle = "#e8eef4";
      ctx.beginPath(); ctx.moveTo(cx + 27, cy - 12); ctx.lineTo(cx + 21, cy - 15.5);
      ctx.lineTo(cx + 21, cy - 8.5); ctx.closePath(); ctx.fill();
      break;
    }
    case "pyromancer": {
      robe(11, 17, 15); head();
      ctx.fillStyle = "#b85a24"; // pointed hat, bent tip
      ctx.beginPath(); ctx.moveTo(cx - 15, cy - 33);
      ctx.quadraticCurveTo(cx - 2, cy - 56, cx + 12, cy - 60);
      ctx.quadraticCurveTo(cx + 6, cy - 46, cx + 15, cy - 33);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(cx - 17, cy - 36, 34, 5.5);
      ctx.fillStyle = "#ffd166"; ctx.fillRect(cx - 8, cy - 40, 16, 4.5);
      ctx.strokeStyle = "#5d4020"; ctx.lineWidth = 4; // staff
      ctx.beginPath(); ctx.moveTo(cx + 17, cy + 18); ctx.lineTo(cx + 20, cy - 27); ctx.stroke();
      const g = ctx.createRadialGradient(cx + 20, cy - 34, 1, cx + 20, cy - 34, 15);
      g.addColorStop(0, "#fff3c9"); g.addColorStop(0.45, "#ff9a3c");
      g.addColorStop(1, "rgba(255,110,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + 20, cy - 34, 15, 0, 7); ctx.fill();
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath(); ctx.arc(cx + 20, cy - 34, 5, 0, 7); ctx.fill();
      break;
    }
    case "cleric": {
      robe(12, 17, 15); head();
      ctx.fillStyle = "#8a6d1e"; // hair
      ctx.beginPath(); ctx.arc(cx, cy - 30, 10, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3.4; // halo
      ctx.beginPath(); ctx.ellipse(cx, cy - 45, 12, 4.4, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 4; // mace-staff
      ctx.beginPath(); ctx.moveTo(cx + 18, cy + 18); ctx.lineTo(cx + 18, cy - 28); ctx.stroke();
      const g = ctx.createRadialGradient(cx + 18, cy - 34, 1, cx + 18, cy - 34, 13);
      g.addColorStop(0, "rgba(255,246,210,0.95)"); g.addColorStop(1, "rgba(255,220,120,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + 18, cy - 34, 13, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff3c9";
      ctx.beginPath(); ctx.arc(cx + 18, cy - 34, 6, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff6d8"; // dawn cross on robe
      ctx.fillRect(cx - 3, cy - 13, 6, 20); ctx.fillRect(cx - 8.5, cy - 7, 17, 6);
      break;
    }
    case "skirmisher": {
      robe(11, 15, 15);
      ctx.fillStyle = "#3d2a55"; // deep hood
      ctx.beginPath(); ctx.arc(cx, cy - 25, 13, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f0c8a0";
      ctx.beginPath(); ctx.arc(cx, cy - 23, 7, 0, 7); ctx.fill();
      ctx.fillStyle = "#241408";
      ctx.fillRect(cx - 4, cy - 25, 2.4, 3); ctx.fillRect(cx + 1.6, cy - 25, 2.4, 3);
      ctx.fillStyle = "#54376f"; ctx.fillRect(cx - 7, cy - 19, 14, 5); // mask
      ctx.strokeStyle = "#f2f7fc"; ctx.lineWidth = 3.6; // twin daggers
      ctx.beginPath(); ctx.moveTo(cx - 15, cy - 1); ctx.lineTo(cx - 27, cy - 16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 15, cy - 1); ctx.lineTo(cx + 27, cy - 16); ctx.stroke();
      break;
    }
    case "husk": {
      robe(13, 17, 11);
      ctx.fillStyle = "#5a4038";
      ctx.beginPath(); ctx.arc(cx + 3, cy - 21, 9.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(3, 0); glowEyes(); ctx.restore();
      ctx.strokeStyle = "#2a1a12"; ctx.lineWidth = 2; // stitched mouth
      ctx.beginPath(); ctx.moveTo(cx - 1, cy - 15); ctx.lineTo(cx + 8, cy - 15); ctx.stroke();
      ctx.strokeStyle = "#9a8a7a"; ctx.lineWidth = 4.5; // cleaver
      ctx.beginPath(); ctx.moveTo(cx + 15, cy - 3); ctx.lineTo(cx + 26, cy - 17); ctx.stroke();
      ctx.fillStyle = "#b8a898";
      ctx.beginPath(); ctx.moveTo(cx + 20, cy - 24); ctx.lineTo(cx + 31, cy - 20);
      ctx.lineTo(cx + 26, cy - 11); ctx.lineTo(cx + 18, cy - 15); ctx.closePath(); ctx.fill();
      break;
    }
    case "spitter": {
      ctx.fillStyle = body; // bloated body
      ctx.beginPath(); ctx.ellipse(cx, cy + 3, 18, 20, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#a8c86b"; // acid sac
      ctx.beginPath(); ctx.ellipse(cx, cy + 9, 11, 12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(220,255,170,0.8)";
      for (const [ox, oy, r] of [[-5, 4, 3], [4, 10, 2.4], [-1, 15, 2]]) {
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
      }
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(cx, cy - 21, 8.5, 0, 7); ctx.fill(); ctx.stroke();
      glowEyes();
      ctx.fillStyle = "#2e4420"; // nozzle mouth
      ctx.beginPath(); ctx.ellipse(cx, cy - 15, 5, 3.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#c8f07a";
      ctx.beginPath(); ctx.arc(cx, cy - 15, 2, 0, 7); ctx.fill();
      break;
    }
    case "brute": {
      robe(20, 22, 17);
      ctx.fillStyle = dark; // shoulder pauldrons
      ctx.beginPath(); ctx.arc(cx - 18, cy - 14, 9, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 18, cy - 14, 9, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#8a5a48";
      ctx.beginPath(); ctx.arc(cx, cy - 28, 10.5, 0, 7); ctx.fill(); ctx.stroke();
      glowEyes();
      ctx.fillStyle = "#e8dcc0"; // tusks
      ctx.beginPath(); ctx.moveTo(cx - 7, cy - 19); ctx.lineTo(cx - 4.5, cy - 25);
      ctx.lineTo(cx - 2, cy - 19); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 7, cy - 19); ctx.lineTo(cx + 4.5, cy - 25);
      ctx.lineTo(cx + 2, cy - 19); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#5d4020"; ctx.lineWidth = 5.5; // slag maul
      ctx.beginPath(); ctx.moveTo(cx + 19, cy + 10); ctx.lineTo(cx + 29, cy - 22); ctx.stroke();
      ctx.fillStyle = "#4a4038"; ctx.fillRect(cx + 17, cy - 41, 23, 19);
      ctx.strokeRect(cx + 17, cy - 41, 23, 19);
      ctx.fillStyle = "#ff7a3c"; ctx.fillRect(cx + 21, cy - 34, 15, 5);
      ctx.fillStyle = "#ffd166"; ctx.fillRect(cx + 25, cy - 33, 7, 3);
      break;
    }
    case "wraith": {
      const flap = Math.sin(state.time * 5 + u.x) * 3;
      ctx.fillStyle = "rgba(130,102,190,0.9)"; // wings
      ctx.beginPath(); ctx.moveTo(cx - 8, cy - 16);
      ctx.quadraticCurveTo(cx - 36, cy - 38 - flap, cx - 32, cy - 2);
      ctx.quadraticCurveTo(cx - 19, cy - 10, cx - 10, cy + 3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 8, cy - 16);
      ctx.quadraticCurveTo(cx + 36, cy - 38 - flap, cx + 32, cy - 2);
      ctx.quadraticCurveTo(cx + 19, cy - 10, cx + 10, cy + 3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = body; // tattered shroud
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 19); ctx.lineTo(cx + 12, cy - 19);
      ctx.lineTo(cx + 9, cy + 15); ctx.lineTo(cx + 4, cy + 6);
      ctx.lineTo(cx - 1, cy + 17); ctx.lineTo(cx - 6, cy + 6);
      ctx.lineTo(cx - 12, cy + 15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e6dcff";
      ctx.beginPath(); ctx.arc(cx, cy - 26, 8.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3d2a55";
      ctx.fillRect(cx - 5.5, cy - 28, 3.6, 5.5); ctx.fillRect(cx + 2, cy - 28, 3.6, 5.5);
      ctx.beginPath(); ctx.ellipse(cx, cy - 19, 2.6, 3.4, 0, 0, 7); ctx.fill();
      break;
    }
    case "emberlord": {
      robe(16, 21, 19); head("#d8a888"); glowEyes();
      ctx.fillStyle = "#2a1408"; // crown of cinders
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(cx + i * 7.5 - 3.4, cy - 35);
        ctx.lineTo(cx + i * 7.5, cy - 53 - (2 - Math.abs(i)) * 3.5);
        ctx.lineTo(cx + i * 7.5 + 3.4, cy - 35); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#ff9a3c";
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.arc(cx + i * 7.5, cy - 50 - (2 - Math.abs(i)) * 3.5, 2.2, 0, 7); ctx.fill();
      }
      const hg = ctx.createRadialGradient(cx, cy - 5, 1, cx, cy - 5, 18);
      hg.addColorStop(0, "#fff3c9"); hg.addColorStop(0.5, "#ff9a3c");
      hg.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy - 5, 18, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff3c9";
      ctx.beginPath(); ctx.arc(cx, cy - 5, 5.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "#ffcf87"; ctx.lineWidth = 4.5; // cinder blade
      ctx.beginPath(); ctx.moveTo(cx + 18, cy + 13); ctx.lineTo(cx + 29, cy - 28); ctx.stroke();
      break;
    }
  }
  ctx.restore();

  // Fat segmented HP bar + numbers, class badge, AP pips, status marks.
  const bw = 52, bx = cx - bw / 2, by = u.drawY * TILE + 2;
  ctx.fillStyle = "rgba(10,5,2,0.85)";
  ctx.beginPath(); ctx.roundRect(bx - 2, by - 2, bw + 4, 13, 4); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#7ec850" : frac > 0.25 ? "#ffb45e" : "#e5484d";
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(bx, by, Math.max(5, bw * frac), 9, 3); ctx.fill();
  }
  ctx.strokeStyle = "rgba(10,5,2,0.5)"; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(bx + bw * i / 4, by); ctx.lineTo(bx + bw * i / 4, by + 9); ctx.stroke();
  }
  ctx.fillStyle = "#fff"; ctx.font = "bold 10.5px Georgia"; ctx.textAlign = "center";
  ctx.strokeStyle = "rgba(10,5,2,0.9)"; ctx.lineWidth = 3;
  ctx.strokeText(`${u.hp}/${u.maxHp}`, cx, by + 9);
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, by + 9);
  // Class badge (top-left of tile) — who is who at a glance.
  ctx.fillStyle = cls.color;
  ctx.beginPath(); ctx.arc(u.drawX * TILE + 11, u.drawY * TILE + 22, 8.5, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(10,5,2,0.85)"; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = "bold 10px Georgia";
  ctx.fillText(cls.glyph, u.drawX * TILE + 11, u.drawY * TILE + 25.5);
  if (u.team === "player") {
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < u.ap ? "#ffd166" : "rgba(255,255,255,0.28)";
      ctx.beginPath(); ctx.arc(cx - 9 + i * 18, u.drawY * TILE + 64, 5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(10,5,2,0.85)"; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  const marks = [];
  if (u.burning) marks.push("🔥");
  if (u.slowed) marks.push("❄");
  if (u.shielded) marks.push("🛡");
  if (u.guarding) marks.push("⛨");
  if (marks.length) {
    ctx.font = "14px Georgia"; ctx.textAlign = "left";
    ctx.fillText(marks.join(""), cx + 27, by + 13);
  }
  if (cls.boss) {
    ctx.fillStyle = "#ffd166"; ctx.font = "bold 12px Georgia"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(10,5,2,0.9)"; ctx.lineWidth = 3.5;
    ctx.strokeText("★ EMBERLORD ★", cx, by - 6);
    ctx.fillText("★ EMBERLORD ★", cx, by - 6);
  }
}

function drawEffects(ctx, state) {
  for (const fx of state.fx) {
    const t = (state.time - fx.born) / fx.life;
    if (t < 0 || t > 1) continue;
    if (fx.kind === "text") {
      ctx.globalAlpha = 1 - t * t;
      ctx.font = `bold ${fx.size || 22}px Georgia`; ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(10,5,2,0.92)"; ctx.lineWidth = 4.5;
      const y = fx.y * TILE + 24 - t * 40;
      ctx.strokeText(fx.text, fx.x * TILE + 35, y);
      ctx.fillStyle = fx.color; ctx.fillText(fx.text, fx.x * TILE + 35, y);
      ctx.globalAlpha = 1;
    } else if (fx.kind === "burst") {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + fx.seed;
        const r = t * 38;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x * TILE + 35 + Math.cos(a) * r,
                fx.y * TILE + 36 + Math.sin(a) * r - t * 14,
                3.8 * (1 - t) + 1, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fx.kind === "shot") {
      const x = (fx.x0 + (fx.x1 - fx.x0) * t) * TILE + 35;
      const y = (fx.y0 + (fx.y1 - fx.y0) * t) * TILE + 30 - Math.sin(t * Math.PI) * 28;
      const g = ctx.createRadialGradient(x, y, 1, x, y, 13);
      g.addColorStop(0, "#fff3c9"); g.addColorStop(0.5, fx.color);
      g.addColorStop(1, "rgba(255,110,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fill();
      ctx.strokeStyle = fx.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x - (fx.x1 - fx.x0) * 10, y - (fx.y1 - fx.y0) * 10 + 4); ctx.stroke();
    } else if (fx.kind === "ring") {
      ctx.globalAlpha = 1 - t; ctx.strokeStyle = fx.color; ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(fx.x * TILE + 35, fx.y * TILE + 54, 9 + t * 32, 4.5 + t * 13, 0, 0, 7);
      ctx.stroke(); ctx.globalAlpha = 1;
    } else if (fx.kind === "slash") {
      ctx.globalAlpha = 1 - t; ctx.strokeStyle = fx.color; ctx.lineWidth = 5;
      ctx.lineCap = "round";
      const cx = fx.x * TILE + 35, cy = fx.y * TILE + 34;
      const a0 = -2.2 + t * 2.6;
      ctx.beginPath(); ctx.arc(cx, cy, 27, a0, a0 + 1.5); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
