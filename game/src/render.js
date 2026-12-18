// Canvas rendering for Tideborne: painted harbour backdrop, parchment cards with
// procedural creature portraits, hero medallions, buttons and floating combat text.

import { FAMILIES } from "./cards.js";

export const W = 1280;
export const H = 720;

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, str, x, y, size, color, align = "center", weight = 700, font = "Georgia, 'Times New Roman', serif") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color, weight = 400) {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  const words = String(str).split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color, "center", weight));
  return lines.length;
}

// Deterministic pseudo-random from a seed, so portraits and stars never flicker.
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function drawBackdrop(ctx, t, tideLane) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#071a2e");
  sky.addColorStop(0.45, "#0a2f47");
  sky.addColorStop(0.78, "#0d4258");
  sky.addColorStop(1, "#082636");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars and drifting plankton motes.
  const rng = seeded(12345);
  for (let i = 0; i < 130; i++) {
    const x = rng() * W, y = rng() * 430, r = rng() * 1.7 + 0.4;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = "#cfeeff";
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon with halo, top right.
  const moon = ctx.createRadialGradient(1145, 82, 8, 1145, 82, 120);
  moon.addColorStop(0, "rgba(255,244,200,0.85)");
  moon.addColorStop(0.25, "rgba(255,238,180,0.28)");
  moon.addColorStop(1, "rgba(255,238,180,0)");
  ctx.fillStyle = moon;
  ctx.fillRect(1000, 0, 280, 230);
  ctx.fillStyle = "#fdf3cf";
  ctx.beginPath(); ctx.arc(1145, 82, 34, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(210,190,140,0.5)";
  ctx.beginPath(); ctx.arc(1132, 72, 7, 0, 7); ctx.arc(1158, 94, 5, 0, 7); ctx.arc(1150, 66, 4, 0, 7); ctx.fill();

  // Distant drowned towers and a lighthouse silhouette.
  ctx.fillStyle = "rgba(4,18,30,0.75)";
  const towers = [[40, 300, 54], [118, 356, 38], [1080, 330, 46], [1180, 286, 60], [990, 372, 34]];
  for (const [x, top, w] of towers) {
    ctx.fillRect(x, top, w, H - top);
    ctx.beginPath();
    ctx.moveTo(x - 6, top); ctx.lineTo(x + w / 2, top - 44); ctx.lineTo(x + w + 6, top); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "rgba(255,214,130,0.9)";
  const rng2 = seeded(777);
  for (let i = 0; i < 26; i++) ctx.fillRect(46 + rng2() * 1180, 320 + rng2() * 190, 4, 6);
  // Lighthouse beam sweeping slowly.
  const beamA = Math.sin(t * 0.18) * 0.5;
  ctx.save();
  ctx.translate(67, 258);
  ctx.rotate(beamA);
  const beam = ctx.createLinearGradient(0, 0, 520, 0);
  beam.addColorStop(0, "rgba(255,226,150,0.30)");
  beam.addColorStop(1, "rgba(255,226,150,0)");
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(520, -46); ctx.lineTo(520, 46); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath(); ctx.arc(67, 258, 9, 0, 7); ctx.fill();

  // Layered animated waves along the bottom.
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ["rgba(16,90,120,0.35)", "rgba(12,70,100,0.45)", "rgba(7,44,68,0.65)"][layer];
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const y = 648 + layer * 24 + Math.sin(x * 0.012 + t * (0.9 + layer * 0.35) + layer * 2) * 9;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  // The favoured tide lane glows with rising light.
  if (tideLane >= 0) {
    const cx = [330, 640, 950][tideLane];
    const glow = ctx.createRadialGradient(cx, 360, 30, cx, 360, 300);
    glow.addColorStop(0, "rgba(120,225,255,0.20)");
    glow.addColorStop(1, "rgba(120,225,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 310, 40, 620, 640);
  }
}

// --- Procedural creature portraits -------------------------------------------
// Each kind is a small painted silhouette built from ellipses, wings, horns and
// tentacles over a family-tinted seascape, so every card face is distinct art.

function creatureBody(ctx, kind, cx, cy, s, main, dark, glow) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const body = (x, y, rx, ry, color = main) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
  };
  const tri = (x1, y1, x2, y2, x3, y3, color = dark) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
  };
  const eye = (x, y, r = 3.2) => {
    ctx.fillStyle = "#fff8e6";
    ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, 7); ctx.fill();
    ctx.fillStyle = "#14202c";
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  };
  const wing = (side, color = dark) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(side * 14, -6);
    ctx.quadraticCurveTo(side * 58, -46, side * 66, -8);
    ctx.quadraticCurveTo(side * 46, 2, side * 52, 16);
    ctx.quadraticCurveTo(side * 30, 12, side * 16, 14);
    ctx.closePath(); ctx.fill();
  };
  switch (kind) {
    case "fox": case "pup":
      tri(-26, 22, -58, 40, -20, 42); body(0, 16, 34, 24); body(24, -8, 21, 18);
      tri(10, -22, 16, -44, 24, -24); tri(28, -24, 38, -42, 40, -20);
      tri(38, -4, 56, 2, 38, 8, glow); eye(28, -12); break;
    case "sprite": case "oracle": case "witch":
      wing(-1, glow); wing(1, glow); body(0, 18, 20, 30); body(0, -20, 16, 16, glow);
      if (kind === "witch") { tri(-26, -30, 26, -30, 0, -62, dark); ctx.fillStyle = dark; ctx.fillRect(-30, -34, 60, 7); }
      if (kind === "oracle") { ctx.strokeStyle = glow; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -20, 24, 0, 7); ctx.stroke(); }
      eye(-6, -20); eye(6, -20); break;
    case "moth":
      wing(-1); wing(1); body(0, 8, 13, 30); body(0, -26, 13, 12);
      ctx.strokeStyle = dark; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -36); ctx.quadraticCurveTo(-26, -56, -38, -48);
      ctx.moveTo(6, -36); ctx.quadraticCurveTo(26, -56, 38, -48); ctx.stroke();
      eye(-5, -27); eye(5, -27); break;
    case "turtle":
      body(0, 14, 46, 30, dark); body(0, 8, 38, 24);
      ctx.strokeStyle = dark; ctx.lineWidth = 3;
      for (const dx of [-20, 0, 20]) { ctx.beginPath(); ctx.moveTo(dx, -14); ctx.lineTo(dx, 30); ctx.stroke(); }
      body(50, 2, 13, 11, glow); eye(54, -2);
      tri(-40, 30, -62, 44, -34, 44); tri(34, 34, 56, 46, 28, 46); break;
    case "archer": case "knight":
      body(0, 20, 22, 30); body(0, -22, 15, 15, glow);
      if (kind === "knight") { ctx.fillStyle = dark; ctx.fillRect(-16, -40, 32, 22); tri(0, -40, -6, -60, 10, -42, main); }
      else { tri(-20, -30, 20, -30, 0, -54, dark); }
      ctx.strokeStyle = dark; ctx.lineWidth = 5;
      ctx.beginPath();
      if (kind === "archer") ctx.arc(30, 4, 34, -1.2, 1.2); else { ctx.moveTo(34, -34); ctx.lineTo(34, 42); }
      ctx.stroke(); eye(-5, -22); eye(6, -22); break;
    case "stag":
      body(-4, 18, 36, 23); body(30, -10, 17, 14); tri(42, -6, 58, 0, 42, 6, glow);
      ctx.strokeStyle = dark; ctx.lineWidth = 4;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(26 + side * 6, -22);
        ctx.quadraticCurveTo(18 + side * 22, -52, 34 + side * 26, -62);
        ctx.moveTo(22 + side * 14, -40); ctx.lineTo(10 + side * 26, -52); ctx.stroke();
      }
      eye(34, -14); break;
    case "golem": case "treant":
      body(0, 16, 34, 34); body(0, -30, 19, 17, kind === "treant" ? dark : main);
      body(-42, 6, 14, 26, dark); body(42, 6, 14, 26, dark);
      if (kind === "treant") { body(-22, -52, 22, 16, main); body(18, -58, 26, 18, main); body(0, -44, 24, 16, glow); }
      else { tri(-14, -44, -4, -64, 4, -46, glow); tri(6, -46, 16, -62, 20, -42, glow); }
      eye(-7, -30, 2.6); eye(7, -30, 2.6); break;
    case "jelly":
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.arc(0, 0, 38, Math.PI, 0); ctx.quadraticCurveTo(38, 22, 0, 16);
      ctx.quadraticCurveTo(-38, 22, -38, 0); ctx.fill();
      ctx.strokeStyle = glow; ctx.lineWidth = 5;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 10, 16);
        ctx.quadraticCurveTo(i * 10 + 8, 34, i * 10 - 4, 52); ctx.stroke();
      }
      eye(-12, -8); eye(12, -8); break;
    case "roc": case "phoenix":
      wing(-1, kind === "phoenix" ? main : dark); wing(1, kind === "phoenix" ? main : dark);
      body(0, 10, 20, 30); body(0, -28, 14, 13, glow);
      tri(10, -28, 30, -22, 10, -18, "#f4b942");
      tri(-8, 36, 0, 62, 8, 36, dark); tri(-22, 30, -34, 54, -8, 38, dark); tri(22, 30, 34, 54, 8, 38, dark);
      eye(4, -30); break;
    case "eel": case "leviathan":
      ctx.strokeStyle = main; ctx.lineWidth = 26; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-56, 34); ctx.quadraticCurveTo(-20, -26, 16, 8);
      ctx.quadraticCurveTo(38, 28, 52, -8); ctx.stroke();
      ctx.strokeStyle = glow; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-56, 42); ctx.quadraticCurveTo(-20, -16, 16, 16); ctx.stroke();
      body(54, -14, 17, 14); tri(38, -26, 30, -48, 52, -30, dark); eye(58, -18); break;
    case "kraken":
      body(0, -12, 34, 36);
      ctx.strokeStyle = main; ctx.lineWidth = 11; ctx.lineCap = "round";
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 11, 18);
        ctx.quadraticCurveTo(i * 16, 40, i * 20 + (i % 2 ? 10 : -10), 56); ctx.stroke();
      }
      eye(-13, -16, 4); eye(13, -16, 4); break;
    default: // spell glyphs
      ctx.fillStyle = glow;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 46;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawPortrait(ctx, card, x, y, w, h) {
  const fam = FAMILIES[card.family];
  ctx.save();
  roundRect(ctx, x, y, w, h, 8);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, fam.dark);
  g.addColorStop(0.6, fam.main);
  g.addColorStop(1, "#0a2c42");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // Painted backdrop: moon, hills, sparkles.
  ctx.fillStyle = "rgba(255,244,200,0.9)";
  ctx.beginPath(); ctx.arc(x + w * 0.8, y + h * 0.24, h * 0.13, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(4,20,34,0.55)";
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.62, x + w * 0.55, y + h * 0.86);
  ctx.quadraticCurveTo(x + w * 0.8, y + h * 0.66, x + w, y + h * 0.9);
  ctx.lineTo(x + w, y + h);
  ctx.closePath(); ctx.fill();
  const rng = seeded(card.name.length * 977 + card.cost * 131);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 22; i++) ctx.fillRect(x + rng() * w, y + rng() * h * 0.7, 2, 2);
  creatureBody(ctx, card.kind, x + w / 2, y + h * 0.54, Math.min(w, h) / 135, fam.main, fam.dark, fam.glow);
  ctx.restore();
  ctx.strokeStyle = "rgba(60,40,16,0.65)";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
}

// A full card face. opts: {dim, selected, ready, frozen, hpNow, atkNow, showFlavor}
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const fam = FAMILIES[card.family];
  ctx.save();
  if (opts.selected) { ctx.shadowColor = "#ffd76a"; ctx.shadowBlur = 26; }
  else if (opts.ready) { ctx.shadowColor = "rgba(140,255,190,0.8)"; ctx.shadowBlur = 16; }
  else { ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4; }
  const parchment = ctx.createLinearGradient(x, y, x, y + h);
  parchment.addColorStop(0, "#f7ead0");
  parchment.addColorStop(1, "#e3cda3");
  ctx.fillStyle = parchment;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = opts.selected ? "#ffd76a" : fam.dark;
  ctx.lineWidth = opts.selected ? 4 : 3;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.strokeStyle = fam.main;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 9);
  ctx.stroke();

  // Name banner.
  ctx.fillStyle = fam.dark;
  roundRect(ctx, x + 8, y + 8, w - 16, h * 0.135, 7);
  ctx.fill();
  let nameSize = Math.max(11, w * 0.105);
  ctx.font = `700 ${nameSize}px Georgia, serif`;
  while (ctx.measureText(card.name).width > w - 52 && nameSize > 9) {
    nameSize -= 1;
    ctx.font = `700 ${nameSize}px Georgia, serif`;
  }
  text(ctx, card.name, x + w / 2 + 12, y + 8 + h * 0.067, nameSize, "#fff6dd");
  // Cost pearl.
  const pearl = ctx.createRadialGradient(x + 15, y + 13, 2, x + 19, y + 19, 17);
  pearl.addColorStop(0, "#ffffff");
  pearl.addColorStop(0.55, "#bfe9f7");
  pearl.addColorStop(1, "#4d93b8");
  ctx.fillStyle = pearl;
  ctx.beginPath(); ctx.arc(x + 19, y + 19, 16, 0, 7); ctx.fill();
  ctx.strokeStyle = "#2c5f7c"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(card.cost), x + 19, y + 20, 19, "#10384f");

  drawPortrait(ctx, card, x + 10, y + h * 0.165, w - 20, h * 0.46);

  // Family + rules text.
  text(ctx, `${fam.glyph} ${fam.name}${card.spell ? " spell" : ""}`, x + w / 2, y + h * 0.665, Math.max(10, w * 0.082), fam.dark);
  if (card.text) wrapText(ctx, card.text, x + w / 2, y + h * 0.725, w - 18, h * 0.085, Math.max(10, w * 0.088), "#3a2c18", 700);
  if (opts.showFlavor !== false && h > 150)
    wrapText(ctx, `“${card.flavor}”`, x + w / 2, y + h * 0.845, w - 22, h * 0.07, Math.max(9, w * 0.07), "#7a6440", 400);

  if (!card.spell) {
    const atk = opts.atkNow ?? card.atk;
    const hp = opts.hpNow ?? card.hp;
    // Attack blade, bottom left.
    ctx.fillStyle = "#c33d2a";
    ctx.beginPath(); ctx.arc(x + 20, y + h - 20, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = "#6e1c10"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, "⚔", x + 20, y + h - 27, 13, "#ffd9c9");
    text(ctx, String(atk), x + 20, y + h - 12, 17, "#ffffff");
    // Health heart, bottom right.
    ctx.fillStyle = hp < card.hp ? "#d92c4a" : "#2e8b57";
    ctx.beginPath(); ctx.arc(x + w - 20, y + h - 20, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = "#17452c"; ctx.stroke();
    text(ctx, "♥", x + w - 20, y + h - 27, 13, "#d8ffe9");
    text(ctx, String(hp), x + w - 20, y + h - 12, 17, "#ffffff");
  }
  if (opts.frozen) {
    ctx.fillStyle = "rgba(170,225,255,0.45)";
    roundRect(ctx, x, y, w, h, 12); ctx.fill();
    text(ctx, "❄ FROZEN", x + w / 2, y + h * 0.5, Math.max(12, w * 0.12), "#eaf7ff");
  }
  if (opts.dim) {
    ctx.fillStyle = "rgba(10,16,26,0.48)";
    roundRect(ctx, x, y, w, h, 12); ctx.fill();
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h, angle = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#173d5c"); g.addColorStop(1, "#0a2238");
  ctx.fillStyle = g;
  roundRect(ctx, 0, 0, w, h, 10); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#c9a45c"; ctx.lineWidth = 2.5;
  roundRect(ctx, 0, 0, w, h, 10); ctx.stroke();
  roundRect(ctx, 7, 7, w - 14, h - 14, 7); ctx.stroke();
  // Crown-and-wave emblem.
  ctx.strokeStyle = "#7fd4ef"; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const px = w * 0.22 + i * w * 0.14;
    ctx.arc(px, h * 0.62, w * 0.07, Math.PI, 0, i % 2 === 0);
  }
  ctx.stroke();
  ctx.fillStyle = "#f4c95d";
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.42); ctx.lineTo(w * 0.34, h * 0.26); ctx.lineTo(w * 0.44, h * 0.36);
  ctx.lineTo(w * 0.5, h * 0.2); ctx.lineTo(w * 0.56, h * 0.36); ctx.lineTo(w * 0.66, h * 0.26);
  ctx.lineTo(w * 0.7, h * 0.42); ctx.closePath(); ctx.fill();
  text(ctx, "TIDEBORNE", w / 2, h * 0.8, Math.max(9, w * 0.11), "#cfe8f5");
  ctx.restore();
}

export function drawHero(ctx, x, y, name, title, life, maxLife, pearls, maxPearls, isPlayer, active) {
  ctx.save();
  if (active) { ctx.shadowColor = "#ffd76a"; ctx.shadowBlur = 20; }
  const g = ctx.createRadialGradient(x - 14, y - 16, 6, x, y, 52);
  g.addColorStop(0, isPlayer ? "#3f7ea6" : "#6e3a5c");
  g.addColorStop(1, isPlayer ? "#123650" : "#33182c");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 46, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = active ? "#ffd76a" : "#c9a45c";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // Simple painted faces: lantern keeper vs drowned cartographer.
  ctx.fillStyle = "#f2c99b";
  ctx.beginPath(); ctx.arc(x, y - 4, 24, 0, 7); ctx.fill();
  if (isPlayer) {
    ctx.fillStyle = "#274b63";
    ctx.beginPath(); ctx.arc(x, y - 16, 25, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 27, y - 18, 54, 6);
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath(); ctx.arc(x + 34, y + 22, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = "#8a6a2a"; ctx.lineWidth = 2.5;
    ctx.strokeRect(x + 27, y + 12, 14, 20);
  } else {
    ctx.fillStyle = "#1c2b3a";
    ctx.beginPath(); ctx.moveTo(x - 28, y - 12); ctx.lineTo(x + 28, y - 12); ctx.lineTo(x, y - 52); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 34, y - 15, 68, 7);
    ctx.fillStyle = "#d8d3c3";
    ctx.beginPath(); ctx.ellipse(x, y + 16, 15, 17, 0, 0, 7); ctx.fill();
  }
  ctx.fillStyle = "#14202c";
  ctx.beginPath(); ctx.arc(x - 8, y - 6, 3, 0, 7); ctx.arc(x + 8, y - 6, 3, 0, 7); ctx.fill();
  // Life orb.
  ctx.fillStyle = life <= 6 ? "#d92c4a" : "#2e8b57";
  ctx.beginPath(); ctx.arc(x + 40, y + 34, 19, 0, 7); ctx.fill();
  ctx.strokeStyle = "#e8f6ee"; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(life), x + 40, y + 35, 19, "#ffffff");
  text(ctx, name, x + 58, y - 26, 19, "#fff3d6", "left");
  text(ctx, title, x + 58, y - 4, 13, "#a9cfe0", "left", 400);
  // Pearl pips.
  for (let i = 0; i < maxPearls; i++) {
    const px = x + 62 + i * 17, py = y + 22;
    const filled = i < pearls;
    const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 8);
    pg.addColorStop(0, filled ? "#ffffff" : "#33566e");
    pg.addColorStop(1, filled ? "#6fc3e7" : "#16303f");
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(px, py, 7.5, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(200,230,245,0.6)"; ctx.lineWidth = 1; ctx.stroke();
  }
  text(ctx, `${pearls}/${maxPearls}`, x + 62 + maxPearls * 17 + 6, y + 22, 13, "#cfe8f5", "left");
  ctx.restore();
}

export function drawButton(ctx, x, y, w, h, label, opts = {}) {
  ctx.save();
  const hover = opts.hover, disabled = opts.disabled;
  if (!disabled) { ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; }
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (disabled) { g.addColorStop(0, "#3a4a58"); g.addColorStop(1, "#24313d"); }
  else if (opts.primary) { g.addColorStop(0, hover ? "#ffd76a" : "#f4c95d"); g.addColorStop(1, hover ? "#e8a93c" : "#c9852a"); }
  else { g.addColorStop(0, hover ? "#2a5a7c" : "#1d4562"); g.addColorStop(1, hover ? "#173d59" : "#122f47"); }
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, h / 2.6);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = disabled ? "#54687a" : opts.primary ? "#8a5a14" : "#7fb6d4";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, h / 2.6);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 19, disabled ? "#93a7b8" : opts.primary ? "#4a2f08" : "#eaf5fc");
  ctx.restore();
}

export function drawPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, "rgba(16,48,72,0.96)");
  g.addColorStop(1, "rgba(8,30,50,0.96)");
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#c9a45c"; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.restore();
}
