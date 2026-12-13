// render-board.js — all canvas art for Emberfall Tactics, drawn from code:
// terrain (meadow, forest, hill, river, ruins, beacon, shrine), range
// overlays that never hide the board, and a distinct silhouette per class
// (shield, bow, pointed hat, halo, hood, maul, wings, crown of cinders).

import { CLASSES } from "./classes-and-enemies.js";
import { MAP_W, MAP_H } from "./maps-and-campaign.js";

export const TILE = 70;
const W = MAP_W * TILE, H = MAP_H * TILE;

// Deterministic per-tile decoration so the board looks hand-placed, not noisy.
function deco(x, y, n) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h >> (n * 5)) % 100) / 100;
}

export function drawBoard(ctx, state, view) {
  ctx.clearRect(0, 0, W, H);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) drawTerrain(ctx, state, x, y);
  drawOverlays(ctx, state, view);
  const units = [...state.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of units) drawUnit(ctx, state, u, view);
  drawEffects(ctx, state);
  if (state.phase === "enemy") { // ember vignette on the enemy phase
    const g = ctx.createRadialGradient(W / 2, H / 2, H / 3, W / 2, H / 2, W / 1.4);
    g.addColorStop(0, "rgba(120,20,10,0)"); g.addColorStop(1, "rgba(120,20,10,0.28)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}

function drawTerrain(ctx, state, x, y) {
  const px = x * TILE, py = y * TILE, t = state.map.grid[y][x];
  const alt = (x + y) % 2 === 0;
  if (t === "~") {
    ctx.fillStyle = alt ? "#2e5f7a" : "#2a5670"; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "rgba(190,230,255,0.55)"; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + deco(x, y, i) * 6;
      ctx.beginPath(); ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 24, wy - 6, px + 40, wy);
      ctx.quadraticCurveTo(px + 52, wy + 5, px + 62, wy); ctx.stroke();
    }
  } else if (t === "=") {
    ctx.fillStyle = "#2e5f7a"; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "#8a6238"; ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.fillStyle = "#75522e";
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 4 + i * 14, py + 8, 3, TILE - 16);
    ctx.fillStyle = "#5d4020"; ctx.fillRect(px, py + 8, TILE, 5); ctx.fillRect(px, py + TILE - 13, TILE, 5);
  } else {
    ctx.fillStyle = alt ? "#5d7a3e" : "#557238"; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "rgba(255,240,190,0.10)";
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + deco(x, y, i) * 52, py + 8 + deco(y, x, i) * 52, 3, 6);
    if (t === "F") drawTrees(ctx, px, py, x, y);
    if (t === "H") drawHill(ctx, px, py);
    if (t === "#") drawRuin(ctx, px, py, x, y);
    if (t === "*") drawBeacon(ctx, px, py, state.time);
    if (t === "S") drawShrine(ctx, px, py, state.time);
  }
  ctx.strokeStyle = "rgba(20,12,4,0.22)"; ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
}

function drawTrees(ctx, px, py, x, y) {
  for (const [ox, oy, s] of [[20, 44, 1], [46, 34, 0.8], [34, 56, 0.7]]) {
    const jx = (deco(x, y, ox) - .5) * 8;
    ctx.fillStyle = "#4a3220"; ctx.fillRect(px + ox + jx - 3, py + oy, 6, 12 * s);
    ctx.fillStyle = "#2e5527";
    ctx.beginPath(); ctx.moveTo(px + ox + jx, py + oy - 34 * s);
    ctx.lineTo(px + ox + jx - 16 * s, py + oy + 4); ctx.lineTo(px + ox + jx + 16 * s, py + oy + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#3a6b32";
    ctx.beginPath(); ctx.moveTo(px + ox + jx, py + oy - 34 * s);
    ctx.lineTo(px + ox + jx - 10 * s, py + oy - 6 * s); ctx.lineTo(px + ox + jx + 10 * s, py + oy - 6 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = "#8a7a4e";
  ctx.beginPath(); ctx.moveTo(px + 6, py + 58);
  ctx.quadraticCurveTo(px + 35, py + 8, px + 64, py + 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a08c5c";
  ctx.beginPath(); ctx.moveTo(px + 20, py + 58);
  ctx.quadraticCurveTo(px + 38, py + 22, px + 56, py + 58); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(60,44,18,0.5)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 16, py + 50); ctx.quadraticCurveTo(px + 35, py + 34, px + 54, py + 50); ctx.stroke();
}

function drawRuin(ctx, px, py, x, y) {
  ctx.fillStyle = "#6e6258"; ctx.fillRect(px + 4, py + 14, TILE - 8, TILE - 18);
  ctx.fillStyle = "#7d7166"; ctx.fillRect(px + 4, py + 14, TILE - 8, 10);
  ctx.strokeStyle = "rgba(30,24,18,0.6)"; ctx.lineWidth = 2;
  for (let r = 0; r < 3; r++) {
    ctx.beginPath(); ctx.moveTo(px + 4, py + 30 + r * 14); ctx.lineTo(px + TILE - 4, py + 30 + r * 14); ctx.stroke();
    const off = (r % 2) * 16 + deco(x, y, r) * 6;
    for (let c = 0; c < 3; c++) {
      ctx.beginPath(); ctx.moveTo(px + 16 + off + c * 20, py + 16 + r * 14);
      ctx.lineTo(px + 16 + off + c * 20, py + 30 + r * 14); ctx.stroke();
    }
  }
  ctx.fillStyle = "#574c42";
  ctx.beginPath(); ctx.moveTo(px + 4, py + 14); ctx.lineTo(px + 26, py + 4); ctx.lineTo(px + 40, py + 14); ctx.closePath(); ctx.fill();
}

function drawBeacon(ctx, px, py, time) {
  const cx = px + 35, cy = py + 38;
  ctx.fillStyle = "#7d7166"; ctx.fillRect(cx - 16, cy + 8, 32, 16);
  ctx.fillStyle = "#5d4020"; ctx.fillRect(cx - 4, cy - 22, 8, 32);
  const fl = 1 + Math.sin(time * 6) * 0.15;
  const g = ctx.createRadialGradient(cx, cy - 30, 2, cx, cy - 30, 34 * fl);
  g.addColorStop(0, "rgba(255,220,140,0.95)"); g.addColorStop(0.4, "rgba(255,150,50,0.65)");
  g.addColorStop(1, "rgba(255,110,30,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - 30, 34 * fl, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.moveTo(cx, cy - 46 * fl);
  ctx.quadraticCurveTo(cx + 10, cy - 28, cx, cy - 18);
  ctx.quadraticCurveTo(cx - 10, cy - 28, cx, cy - 46 * fl); ctx.fill();
}

function drawShrine(ctx, px, py, time) {
  const cx = px + 35, cy = py + 40;
  ctx.fillStyle = "#cfc4ae"; ctx.fillRect(cx - 20, cy + 12, 40, 8);
  ctx.fillRect(cx - 16, cy - 16, 7, 30); ctx.fillRect(cx + 9, cy - 16, 7, 30);
  ctx.beginPath(); ctx.moveTo(cx - 24, cy - 16); ctx.lineTo(cx, cy - 32); ctx.lineTo(cx + 24, cy - 16);
  ctx.closePath(); ctx.fillStyle = "#e8dcc0"; ctx.fill();
  const pulse = 0.6 + Math.sin(time * 3) * 0.25;
  ctx.fillStyle = `rgba(255,225,140,${pulse})`;
  ctx.beginPath(); ctx.arc(cx, cy - 2, 8, 0, 7); ctx.fill();
}

function drawOverlays(ctx, state, view) {
  const paint = (tiles, fill, stroke) => {
    for (const t of tiles) {
      ctx.fillStyle = fill; ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2;
        ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6); }
    }
  };
  paint(view.moveTiles, "rgba(80,160,255,0.26)", "rgba(170,220,255,0.9)");
  paint(view.attackTiles, "rgba(255,70,50,0.36)", "rgba(255,150,120,0.95)");
  paint(view.abilityTiles, "rgba(190,110,255,0.36)", "rgba(225,180,255,0.95)");
  paint(view.healTiles, "rgba(90,230,130,0.36)", "rgba(170,255,195,0.95)");
  // Path preview: dotted route the selected unit will walk.
  if (view.path.length > 1) {
    ctx.fillStyle = "#fff3c9";
    for (const p of view.path.slice(1)) {
      ctx.beginPath(); ctx.arc(p.x * TILE + 35, p.y * TILE + 35, 5, 0, 7); ctx.fill();
    }
  }
  if (view.hover) {
    ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 3;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (view.cursor) {
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
    const cx = view.cursor.x * TILE, cy = view.cursor.y * TILE;
    for (const [ox, oy, dx, dy] of [[4, 4, 1, 1], [66, 4, -1, 1], [4, 66, 1, -1], [66, 66, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + ox + dx * 14, cy + oy); ctx.lineTo(cx + ox, cy + oy);
      ctx.lineTo(cx + ox, cy + oy + dy * 14); ctx.stroke();
    }
  }
}

// One silhouette per class — readable at contact-sheet size.
function drawUnit(ctx, state, u, view) {
  const cls = CLASSES[u.cls];
  const bob = u.team === "player" && u.ap > 0 && state.phase === "player"
    ? Math.sin(state.time * 4 + u.x) * 1.6 : 0;
  const cx = u.drawX * TILE + 35, cy = u.drawY * TILE + 40 + bob;
  const done = u.team === "player" && u.ap <= 0 && state.phase === "player";
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // Ground shadow + team ring
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 19, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.team === "player" ? "#6fc3ff" : "#ff7a6b"; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 20, 7, 0, 0, 7); ctx.stroke();
  if (view.selected === u) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, 25 + Math.sin(state.time * 5) * 2, 9, 0, 0, 7); ctx.stroke();
  }
  const flash = u.flashUntil > state.time;
  const body = flash ? "#ffffff" : cls.color, trim = cls.trim;
  ctx.fillStyle = body; ctx.strokeStyle = "rgba(15,8,3,0.75)"; ctx.lineWidth = 2;

  const robe = (wTop, wBot, h) => {
    ctx.beginPath(); ctx.moveTo(cx - wTop, cy - h); ctx.lineTo(cx + wTop, cy - h);
    ctx.lineTo(cx + wBot, cy + 20); ctx.lineTo(cx - wBot, cy + 20); ctx.closePath();
    ctx.fill(); ctx.stroke();
  };
  const head = (skin = "#f0c8a0") => {
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(cx, cy - 26, 9, 0, 7); ctx.fill(); ctx.stroke();
  };

  switch (u.cls) {
    case "warden": // broad shield + sword + plume helm
      robe(13, 17, 14); head("#e8eef4");
      ctx.fillStyle = "#d94f4f"; ctx.beginPath();
      ctx.moveTo(cx, cy - 42); ctx.quadraticCurveTo(cx + 14, cy - 38, cx + 10, cy - 26);
      ctx.lineTo(cx, cy - 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#8fb8dd"; ctx.strokeRect(cx - 21, cy - 16, 19, 30); ctx.fillRect(cx - 21, cy - 16, 19, 30);
      ctx.fillStyle = trim; ctx.beginPath(); ctx.arc(cx - 11.5, cy - 1, 5, 0, 7); ctx.fill();
      ctx.strokeStyle = "#e8eef4"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 15, cy - 8); ctx.lineTo(cx + 26, cy - 28); ctx.stroke();
      break;
    case "longbow": // hood + tall bow
      robe(10, 15, 14); head();
      ctx.fillStyle = "#3a6b32"; ctx.beginPath(); ctx.arc(cx, cy - 28, 11, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#7a4a22"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(cx + 16, cy - 12, 21, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = "#f3e7d3"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx + 22.5, cy - 32); ctx.lineTo(cx + 22.5, cy + 8); ctx.stroke();
      break;
    case "pyromancer": // pointed hat + ember orb
      robe(10, 16, 14); head();
      ctx.fillStyle = "#b85a24"; ctx.beginPath();
      ctx.moveTo(cx - 14, cy - 32); ctx.lineTo(cx + 3, cy - 58); ctx.lineTo(cx + 14, cy - 32);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(cx - 16, cy - 34, 32, 5);
      ctx.strokeStyle = "#5d4020"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx + 16, cy + 16); ctx.lineTo(cx + 19, cy - 26); ctx.stroke();
      const g = ctx.createRadialGradient(cx + 19, cy - 32, 1, cx + 19, cy - 32, 13);
      g.addColorStop(0, "#ffe9a8"); g.addColorStop(1, "rgba(255,110,30,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + 19, cy - 32, 13, 0, 7); ctx.fill();
      break;
    case "cleric": // halo + staff + white-gold robe
      robe(11, 16, 14); head();
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy - 42, 11, 4, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx + 17, cy + 16); ctx.lineTo(cx + 17, cy - 30); ctx.stroke();
      ctx.fillStyle = "#fff3c9"; ctx.beginPath(); ctx.arc(cx + 17, cy - 34, 6, 0, 7); ctx.fill();
      ctx.fillStyle = trim; ctx.fillRect(cx - 3, cy - 14, 6, 22); ctx.fillRect(cx - 8, cy - 8, 16, 6);
      break;
    case "skirmisher": // deep hood + twin daggers
      robe(10, 14, 14);
      ctx.fillStyle = "#3d2a55"; ctx.beginPath(); ctx.arc(cx, cy - 24, 12, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f0c8a0"; ctx.beginPath(); ctx.arc(cx, cy - 22, 6.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "#e8eef4"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 14, cy - 2); ctx.lineTo(cx - 24, cy - 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 14, cy - 2); ctx.lineTo(cx + 24, cy - 14); ctx.stroke();
      break;
    case "husk": // hunched ash soldier, glowing eyes
      robe(12, 16, 10);
      ctx.fillStyle = "#5a4038"; ctx.beginPath(); ctx.arc(cx + 3, cy - 20, 9, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffb45e";
      ctx.fillRect(cx - 1, cy - 22, 3, 3); ctx.fillRect(cx + 5, cy - 22, 3, 3);
      ctx.strokeStyle = "#9a8a7a"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 14, cy - 4); ctx.lineTo(cx + 25, cy - 18); ctx.stroke();
      break;
    case "spitter": // bloated sac + nozzle
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 17, 19, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#a8c86b"; ctx.beginPath(); ctx.ellipse(cx, cy + 8, 10, 11, 0, 0, 7); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy - 20, 8, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2e4420"; ctx.beginPath(); ctx.arc(cx, cy - 17, 4, 0, 7); ctx.fill();
      break;
    case "brute": // huge shoulders + slag maul
      robe(19, 21, 16);
      ctx.fillStyle = "#8a5a48"; ctx.beginPath(); ctx.arc(cx, cy - 27, 10, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffb45e"; ctx.fillRect(cx - 6, cy - 29, 3.5, 3.5); ctx.fillRect(cx + 3, cy - 29, 3.5, 3.5);
      ctx.strokeStyle = "#5d4020"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx + 18, cy + 8); ctx.lineTo(cx + 28, cy - 22); ctx.stroke();
      ctx.fillStyle = "#4a4038"; ctx.fillRect(cx + 18, cy - 38, 20, 17); ctx.strokeRect(cx + 18, cy - 38, 20, 17);
      ctx.fillStyle = "#ff7a3c"; ctx.fillRect(cx + 22, cy - 32, 12, 4);
      break;
    case "wraith": // tattered floating shroud + wings
      ctx.fillStyle = "rgba(120,95,180,0.85)";
      ctx.beginPath(); ctx.moveTo(cx - 8, cy - 16);
      ctx.quadraticCurveTo(cx - 34, cy - 34, cx - 30, cy - 4);
      ctx.quadraticCurveTo(cx - 18, cy - 10, cx - 10, cy + 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 8, cy - 16);
      ctx.quadraticCurveTo(cx + 34, cy - 34, cx + 30, cy - 4);
      ctx.quadraticCurveTo(cx + 18, cy - 10, cx + 10, cy + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 18); ctx.lineTo(cx + 11, cy - 18); ctx.lineTo(cx + 8, cy + 14);
      ctx.lineTo(cx + 3, cy + 6); ctx.lineTo(cx - 2, cy + 16); ctx.lineTo(cx - 7, cy + 6);
      ctx.lineTo(cx - 11, cy + 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e6dcff"; ctx.beginPath(); ctx.arc(cx, cy - 24, 8, 0, 7); ctx.fill();
      ctx.fillStyle = "#3d2a55"; ctx.fillRect(cx - 5, cy - 26, 3.5, 5); ctx.fillRect(cx + 2, cy - 26, 3.5, 5);
      break;
    case "emberlord": // crown of cinders + burning heart
      robe(15, 20, 18); head("#d8a888");
      ctx.fillStyle = "#2a1408";
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(cx + i * 7 - 3, cy - 34);
        ctx.lineTo(cx + i * 7, cy - 50 - (2 - Math.abs(i)) * 3);
        ctx.lineTo(cx + i * 7 + 3, cy - 34); ctx.closePath(); ctx.fill();
      }
      const hg = ctx.createRadialGradient(cx, cy - 6, 1, cx, cy - 6, 16);
      hg.addColorStop(0, "#fff3c9"); hg.addColorStop(0.5, "#ff9a3c"); hg.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy - 6, 16, 0, 7); ctx.fill();
      ctx.strokeStyle = "#ffcf87"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 17, cy + 12); ctx.lineTo(cx + 27, cy - 26); ctx.stroke();
      break;
  }
  ctx.restore();

  // HP bar + numbers, AP pips, status marks — always legible.
  const bw = 46, bx = cx - bw / 2, by = u.drawY * TILE + 3;
  ctx.fillStyle = "rgba(10,5,2,0.78)"; ctx.fillRect(bx - 1, by - 1, bw + 2, 10);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#7ec850" : frac > 0.25 ? "#ffb45e" : "#e5484d";
  ctx.fillRect(bx, by, bw * frac, 8);
  ctx.fillStyle = "#fff"; ctx.font = "bold 9.5px Georgia"; ctx.textAlign = "center";
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, by + 8);
  if (u.team === "player") {
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < u.ap ? "#ffd166" : "rgba(255,255,255,0.25)";
      ctx.beginPath(); ctx.arc(cx - 8 + i * 16, u.drawY * TILE + 63, 4.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(10,5,2,0.8)"; ctx.lineWidth = 1.2; ctx.stroke();
    }
  }
  const marks = [];
  if (u.burning) marks.push("🔥");
  if (u.slowed) marks.push("❄");
  if (u.shielded) marks.push("🛡");
  if (marks.length) { ctx.font = "13px Georgia"; ctx.fillText(marks.join(""), cx + 26, by + 12); }
  if (cls.boss) {
    ctx.fillStyle = "#ffd166"; ctx.font = "bold 11px Georgia";
    ctx.fillText("★ EMBERLORD ★", cx, by - 5);
  }
}

function drawEffects(ctx, state) {
  for (const fx of state.fx) {
    const t = (state.time - fx.born) / fx.life;
    if (t < 0 || t > 1) continue;
    if (fx.kind === "text") {
      ctx.globalAlpha = 1 - t * t;
      ctx.font = `bold ${fx.size || 21}px Georgia`; ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(10,5,2,0.9)"; ctx.lineWidth = 4;
      const y = fx.y * TILE + 26 - t * 38;
      ctx.strokeText(fx.text, fx.x * TILE + 35, y);
      ctx.fillStyle = fx.color; ctx.fillText(fx.text, fx.x * TILE + 35, y);
      ctx.globalAlpha = 1;
    } else if (fx.kind === "burst") {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + fx.seed;
        const r = t * 34;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x * TILE + 35 + Math.cos(a) * r, fx.y * TILE + 36 + Math.sin(a) * r - t * 12,
          3.4 * (1 - t) + 1, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fx.kind === "shot") {
      const x = (fx.x0 + (fx.x1 - fx.x0) * t) * TILE + 35;
      const y = (fx.y0 + (fx.y1 - fx.y0) * t) * TILE + 30 - Math.sin(t * Math.PI) * 26;
      ctx.fillStyle = fx.color; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
      ctx.strokeStyle = fx.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x - (fx.x1 - fx.x0) * 9, y - (fx.y1 - fx.y0) * 9 + 4); ctx.stroke();
    } else if (fx.kind === "ring") {
      ctx.globalAlpha = 1 - t; ctx.strokeStyle = fx.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(fx.x * TILE + 35, fx.y * TILE + 52, 8 + t * 30, 4 + t * 12, 0, 0, 7);
      ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
}
