// Tideborne — Duels of the Drowned Crown.
// An original three-lane card duel: Wren the Lantern Keeper against Captain Morvane,
// the Drowned Cartographer. Play creatures into Ember Reef, Pearl Harbor and Storm
// Spire; the rotating tide empowers one lane each round, and playing two cards of a
// family in one turn triggers Resonance. First hero to fall loses the crown.

import { CARD_POOL, FAMILIES, KEYWORD_TEXT, buildDeck, cardById } from "./cards.js";
import { sfx, startPad, toggleMute, audioMuted, refreshPad } from "./audio.js";
import {
  W, H, roundRect, text, wrapText, drawBackdrop, drawCard, drawCardBack,
  drawHero, drawButton, drawPanel,
} from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const LANES = [
  { name: "Ember Reef", cx: 330, color: "#e2543e" },
  { name: "Pearl Harbor", cx: 640, color: "#39b6d9" },
  { name: "Storm Spire", cx: 950, color: "#9a7fe0" },
];
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(Number(params.get("seed")) || (Date.now() % 2147483647));
const sleep = (ms) => new Promise((r) => setTimeout(r, SHOT ? 0 : ms));

let screen = "title"; // title | help | game | end
let difficulty = "storm";
let G = null;
let gameSeq = 0;
let hits = [];
let mouse = { x: -99, y: -99 };
let floaters = [];
let particles = [];
let shake = 0;
let toast = "";
let toastUntil = 0;
let selectedHand = -1;
let selectedLane = -1;
let hoverHand = -1;
let startTime = performance.now();

function announce(msg) { statusEl.textContent = msg; }
function say(msg, seconds = 2.6) {
  toast = msg;
  toastUntil = performance.now() / 1000 + seconds;
  announce(msg);
}

function newSide(isPlayer, life) {
  return {
    isPlayer, life, maxLife: life, pearls: 0, maxPearls: 0,
    deck: buildDeck(rng), hand: [], board: [null, null, null],
    fatigue: 0, familiesThisTurn: new Set(),
  };
}

function startGame(diff = difficulty) {
  difficulty = diff;
  gameSeq++;
  const aiLife = diff === "calm" ? 20 : diff === "maelstrom" ? 28 : 24;
  G = {
    seq: gameSeq, turn: 0, round: 1, active: "player", over: false, winner: null,
    player: newSide(true, 24), enemy: newSide(false, aiLife),
    stats: { played: 0, damage: 0, turns: 1, kills: 0 },
    uid: 1, aiBusy: false,
  };
  for (let i = 0; i < 4; i++) { drawFromDeck(G.player, true); drawFromDeck(G.enemy, true); }
  if (diff === "maelstrom") drawFromDeck(G.enemy, true);
  selectedHand = -1; selectedLane = -1;
  floaters = []; particles = [];
  screen = "game";
  beginTurn(G.player);
  say("Your move, Lantern Keeper. Play a card into a lane!", 3.4);
  startPad();
}

function tideLane() { return (G.round - 1) % 3; }

function drawFromDeck(side, silent = false) {
  if (side.deck.length === 0) {
    side.fatigue++;
    damageHero(side, side.fatigue, "fatigue");
    if (!silent) say(`${side.isPlayer ? "Your" : "Morvane's"} deck is empty — fatigue ${side.fatigue}!`);
    return null;
  }
  const id = side.deck.pop();
  if (side.hand.length >= 8) {
    if (!silent) say("Hand full — a card burns away.");
    return null;
  }
  side.hand.push(id);
  if (!silent && side.isPlayer) sfx.draw();
  return id;
}

function beginTurn(side) {
  G.turn++;
  G.active = side.isPlayer ? "player" : "enemy";
  side.maxPearls = Math.min(10, side.maxPearls + 1);
  side.pearls = side.maxPearls;
  side.familiesThisTurn = new Set();
  if (G.turn > 1) drawFromDeck(side);
  if (side.isPlayer) { G.stats.turns = G.round; sfx.turn(); }
}

function creatureAtk(creature, lane) {
  return creature.atk + (lane === tideLane() ? 1 : 0);
}

function isReady(side, lane) {
  const c = side.board[lane];
  if (!c || c.attackedTurn === G.turn) return false;
  if (G.turn <= c.frozenUntil) return false;
  return c.keywords.includes("Rush") || G.turn >= c.bornTurn + 2;
}

function spawnParticles(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.3 + rng());
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: 0.7 + rng() * 0.5, t: 0, color, r: 2 + rng() * 3.5 });
  }
}

function floater(x, y, str, color = "#ffffff", size = 26) {
  floaters.push({ x, y, str, color, size, t: 0 });
}

function boardPos(side, lane) {
  return { x: LANES[lane].cx, y: side.isPlayer ? 438 : 230 };
}

function damageHero(side, amount, why = "") {
  side.life -= amount;
  const p = side.isPlayer ? { x: 92, y: 636 } : { x: 92, y: 80 };
  floater(p.x + 46, p.y - 34, `-${amount}`, "#ff8a7a", 30);
  spawnParticles(p.x, p.y, "#ff9a86", 14);
  shake = Math.max(shake, side.isPlayer ? 7 : 4);
  sfx.hurt();
  if (side.isPlayer && why !== "fatigue") { /* damage taken */ }
  checkEnd();
}

function healHero(side, amount) {
  const before = side.life;
  side.life = Math.min(side.maxLife, side.life + amount);
  const healed = side.life - before;
  if (healed > 0) {
    const p = side.isPlayer ? { x: 92, y: 636 } : { x: 92, y: 80 };
    floater(p.x + 46, p.y - 34, `+${healed}`, "#8ff0b3", 28);
    spawnParticles(p.x, p.y, "#8ff0b3", 12, 80);
    sfx.heal();
  }
}

function damageCreature(side, lane, amount) {
  const c = side.board[lane];
  if (!c) return;
  c.hp -= amount;
  const p = boardPos(side, lane);
  floater(p.x, p.y - 70, `-${amount}`, "#ffd76a", 28);
  spawnParticles(p.x, p.y, FAMILIES[c.family].glow, 12);
  if (c.hp <= 0) {
    side.board[lane] = null;
    spawnParticles(p.x, p.y, FAMILIES[c.family].main, 30, 190);
    floater(p.x, p.y - 20, "✦", "#ffffff", 34);
    sfx.death();
    if (!side.isPlayer) G.stats.kills++;
    say(`${c.name} is swept away!`, 1.8);
  }
}

function checkEnd() {
  if (!G || G.over) return;
  if (G.enemy.life <= 0 || G.player.life <= 0) {
    G.over = true;
    G.winner = G.enemy.life <= 0 ? "player" : "enemy";
    setTimeout(() => {
      screen = "end";
      if (G.winner === "player") { sfx.win(); for (let i = 0; i < 5; i++) spawnParticles(300 + i * 170, 220, ["#ffd76a", "#7fd4ef", "#ff9a86", "#8ff0b3", "#dec9ff"][i], 34, 230); }
      else sfx.lose();
    }, SHOT ? 0 : 900);
  }
}

function resonance(side, family) {
  if (side.familiesThisTurn.has(family)) {
    const candidates = side.board.map((c, lane) => ({ c, lane })).filter((e) => e.c);
    if (candidates.length) {
      candidates.sort((a, b) => a.c.hp - b.c.hp);
      const target = candidates[0];
      target.c.atk += 1; target.c.hp += 1; target.c.maxHp += 1;
      const p = boardPos(side, target.lane);
      floater(p.x, p.y - 96, "RESONANCE +1/+1", "#ffd76a", 20);
      spawnParticles(p.x, p.y, "#ffd76a", 18, 110);
      if (side.isPlayer) say(`Resonance! ${target.c.name} grows +1/+1.`, 2);
    }
  }
  side.familiesThisTurn.add(family);
}

function playCreature(side, handIndex, lane) {
  const card = cardById(side.hand[handIndex]);
  if (!card || card.spell || side.board[lane] || side.pearls < card.cost) return false;
  side.pearls -= card.cost;
  side.hand.splice(handIndex, 1);
  const creature = {
    ...card, uid: G.uid++, hp: card.hp, maxHp: card.hp,
    bornTurn: G.turn, attackedTurn: -1, frozenUntil: -1, lunge: 0,
  };
  side.board[lane] = creature;
  const p = boardPos(side, lane);
  spawnParticles(p.x, p.y + 60, FAMILIES[card.family].glow, 16, 90);
  sfx.play();
  if (side.isPlayer) G.stats.played++;
  if (card.keywords.includes("Draw")) drawFromDeck(side);
  if (card.keywords.includes("Surge")) side.pearls += 1;
  if (card.keywords.includes("Mend")) healHero(side, card.id === "elder-treant" ? 4 : 3);
  if (card.keywords.includes("Freeze")) {
    const foe = side.isPlayer ? G.enemy : G.player;
    if (foe.board[lane]) {
      foe.board[lane].frozenUntil = G.turn + 2;
      const fp = boardPos(foe, lane);
      floater(fp.x, fp.y - 96, "❄ FROZEN", "#aee6ff", 21);
      sfx.freeze();
    }
  }
  resonance(side, card.family);
  if (side.isPlayer) say(`${card.name} takes ${LANES[lane].name}.`, 1.6);
  return true;
}

// target: {type:'creature', side, lane} | {type:'hero', side} | null (untargeted)
function castSpell(side, handIndex, target) {
  const card = cardById(side.hand[handIndex]);
  if (!card || !card.spell || side.pearls < card.cost) return false;
  const foe = side.isPlayer ? G.enemy : G.player;
  side.pearls -= card.cost;
  side.hand.splice(handIndex, 1);
  sfx.spell();
  if (side.isPlayer) G.stats.played++;
  switch (card.spell) {
    case "flare":
      if (target?.type === "hero") { if (side.isPlayer) G.stats.damage += 2; damageHero(foe, 2); }
      else if (target) damageCreature(foe, target.lane, 2);
      break;
    case "snare":
      if (target) {
        damageCreature(foe, target.lane, 3);
        if (foe.board[target.lane]) { foe.board[target.lane].frozenUntil = G.turn + 2; sfx.freeze(); }
      }
      break;
    case "heal": healHero(side, 5); break;
    case "starfall":
      for (let lane = 0; lane < 3; lane++) damageCreature(foe, lane, 2);
      shake = Math.max(shake, 5);
      break;
    case "draw2": drawFromDeck(side); drawFromDeck(side); break;
    case "surge2": side.pearls += 2; floater(150, side.isPlayer ? 580 : 140, "+2 pearls", "#aee6ff", 22); break;
  }
  resonance(side, card.family);
  if (side.isPlayer) say(`${card.name}!`, 1.6);
  checkEnd();
  return true;
}

function validAttackTargets(side, lane) {
  const foe = side.isPlayer ? G.enemy : G.player;
  const guards = foe.board.map((c, l) => ({ c, l })).filter((e) => e.c && e.c.keywords.includes("Guard"));
  if (guards.length) return guards.map((e) => ({ type: "creature", lane: e.l }));
  if (foe.board[lane]) return [{ type: "creature", lane }];
  return [{ type: "hero" }];
}

function attack(side, lane, target) {
  const attacker = side.board[lane];
  if (!attacker || !isReady(side, lane)) return false;
  const foe = side.isPlayer ? G.enemy : G.player;
  attacker.attackedTurn = G.turn;
  attacker.lunge = 1;
  sfx.attack();
  const dmg = creatureAtk(attacker, lane);
  if (target.type === "hero") {
    if (side.isPlayer) G.stats.damage += dmg;
    damageHero(foe, dmg);
    say(`${attacker.name} strikes ${foe.isPlayer ? "Wren" : "Morvane"} for ${dmg}!`, 1.8);
  } else {
    const defender = foe.board[target.lane];
    if (!defender) return false;
    const back = creatureAtk(defender, target.lane);
    damageCreature(foe, target.lane, dmg);
    if (side.board[lane]) damageCreature(side, lane, back);
    say(`${attacker.name} clashes with ${defender.name}!`, 1.8);
  }
  if (attacker.keywords.includes("Splash")) {
    for (const adj of [lane - 1, lane + 1]) {
      if (adj >= 0 && adj < 3 && foe.board[adj]) damageCreature(foe, adj, 1);
    }
  }
  checkEnd();
  return true;
}

// --- Captain Morvane's AI -----------------------------------------------------
// Scores every affordable play, prefers the tide lane and open lanes facing the
// player's threats, removes guards, and takes lethal when it is on the table.

function aiChoosePlay() {
  const ai = G.enemy;
  let best = null;
  ai.hand.forEach((id, handIndex) => {
    const card = cardById(id);
    if (card.cost > ai.pearls) return;
    if (card.spell) {
      let score = -1, target = null;
      if (card.spell === "flare") {
        const kills = G.player.board.map((c, lane) => ({ c, lane })).filter((e) => e.c && e.c.hp <= 2);
        if (G.player.life <= 2) { score = 100; target = { type: "hero" }; }
        else if (kills.length) { score = 6 + kills[0].c.atk; target = { type: "creature", lane: kills[0].lane }; }
      } else if (card.spell === "snare") {
        const threats = G.player.board.map((c, lane) => ({ c, lane })).filter((e) => e.c);
        if (threats.length) {
          threats.sort((a, b) => b.c.atk - a.c.atk);
          score = 5 + threats[0].c.atk; target = { type: "creature", lane: threats[0].lane };
        }
      } else if (card.spell === "heal") score = ai.life <= 12 ? 7 : -1;
      else if (card.spell === "starfall") {
        const n = G.player.board.filter(Boolean).length;
        score = n >= 2 ? 4 + n * 2.5 : -1;
      } else if (card.spell === "draw2") score = ai.hand.length <= 4 ? 5 : 2;
      else if (card.spell === "surge2") score = ai.hand.some((h) => cardById(h).cost === ai.pearls + 1 || cardById(h).cost === ai.pearls + 2) ? 6 : -1;
      if (score > (best?.score ?? -1)) best = { score, handIndex, spell: true, target };
    } else {
      for (let lane = 0; lane < 3; lane++) {
        if (ai.board[lane]) continue;
        let score = card.atk * 1.4 + card.hp + card.keywords.length * 1.6 - card.cost * 0.4;
        if (lane === tideLane()) score += 1.6;
        if (!G.player.board[lane]) score += 1.2; // open lane threatens the hero
        if (card.keywords.includes("Guard") && G.player.board.some(Boolean)) score += 1.4;
        if (difficulty === "calm") score += rng() * 5;
        if (score > (best?.score ?? -1)) best = { score, handIndex, lane };
      }
    }
  });
  return best && best.score > 0 ? best : null;
}

async function aiTurn(seq) {
  G.aiBusy = true;
  say("Captain Morvane is plotting…", 1.6);
  await sleep(750);
  let guard = 0;
  while (seq === gameSeq && !G.over && guard++ < 8) {
    const play = aiChoosePlay();
    if (!play) break;
    if (play.spell) castSpell(G.enemy, play.handIndex, play.target);
    else playCreature(G.enemy, play.handIndex, play.lane);
    await sleep(720);
  }
  for (let lane = 0; lane < 3 && seq === gameSeq && !G.over; lane++) {
    if (!isReady(G.enemy, lane)) continue;
    const targets = validAttackTargets(G.enemy, lane);
    const me = G.enemy.board[lane];
    let target = targets[0];
    if (targets[0].type === "creature" && targets.length > 1 && difficulty !== "calm") {
      // Prefer a guard we can kill, else the weakest guard.
      const killable = targets.filter((t) => G.player.board[t.lane].hp <= creatureAtk(me, lane));
      target = killable[0] || targets.sort((a, b) => G.player.board[a.lane].hp - G.player.board[b.lane].hp)[0];
    }
    attack(G.enemy, lane, target);
    await sleep(780);
  }
  G.aiBusy = false;
  if (seq === gameSeq && !G.over) {
    G.round++;
    beginTurn(G.player);
    say(`Round ${G.round} — the tide favours ${LANES[tideLane()].name} (+1 attack).`, 2.6);
  }
}

function endPlayerTurn() {
  if (!G || G.over || G.active !== "player" || G.aiBusy) return;
  selectedHand = -1; selectedLane = -1;
  beginTurn(G.enemy);
  aiTurn(gameSeq);
}

// --- Input --------------------------------------------------------------------

function handLayout(side) {
  const n = side.hand.length;
  const w = 116, h = 162;
  const spacing = n > 1 ? Math.min(w + 8, 760 / n) : w;
  const total = spacing * (n - 1) + w;
  const x0 = 640 - total / 2;
  return side.hand.map((id, i) => ({ id, i, x: x0 + i * spacing, y: 544, w, h }));
}

function handleAction(action, data) {
  startPad();
  if (action === "mute") { toggleMute(); refreshPad(); return; }
  if (action === "help") { screen = "help"; sfx.select(); return; }
  if (action === "resume") { screen = G && G.over ? "end" : "game"; sfx.select(); return; }
  if (action === "back-title") { screen = "title"; return; }
  if (action === "start") { sfx.turn(); startGame(data); return; }
  if (action === "rematch") { sfx.turn(); startGame(difficulty); return; }
  if (screen !== "game" || !G || G.over || G.active !== "player" || G.aiBusy) return;

  if (action === "end-turn") { endPlayerTurn(); return; }
  if (action === "hand") {
    const card = cardById(G.player.hand[data]);
    if (card.cost > G.player.pearls) { sfx.error(); say(`Not enough pearls for ${card.name} (needs ${card.cost}).`, 1.8); return; }
    if (card.spell && !["flare", "snare"].includes(card.spell)) {
      selectedHand = -1;
      castSpell(G.player, data, null);
      return;
    }
    selectedHand = selectedHand === data ? -1 : data;
    selectedLane = -1;
    sfx.select();
    if (selectedHand >= 0) say(card.spell ? `Choose a target for ${card.name}.` : `Choose an empty lane for ${card.name}.`, 2);
    return;
  }
  if (action === "lane") {
    if (selectedHand >= 0) {
      const card = cardById(G.player.hand[selectedHand]);
      if (!card.spell) {
        if (playCreature(G.player, selectedHand, data)) selectedHand = -1;
        else { sfx.error(); say("That lane is occupied.", 1.6); }
      }
    }
    return;
  }
  if (action === "own-creature") {
    if (isReady(G.player, data)) {
      selectedLane = selectedLane === data ? -1 : data;
      selectedHand = -1;
      sfx.select();
      if (selectedLane >= 0) {
        const targets = validAttackTargets(G.player, data);
        say(targets[0].type === "hero" ? "The lane is open — strike Morvane!" : "Choose the highlighted foe to attack.", 2);
      }
    } else {
      const c = G.player.board[data];
      sfx.error();
      say(G.turn <= c.frozenUntil ? `${c.name} is frozen solid.` : `${c.name} needs a turn to ready itself.`, 1.8);
    }
    return;
  }
  if (action === "enemy-creature") {
    if (selectedHand >= 0) {
      const card = cardById(G.player.hand[selectedHand]);
      if (card.spell && castSpell(G.player, selectedHand, { type: "creature", lane: data })) selectedHand = -1;
    } else if (selectedLane >= 0) {
      const targets = validAttackTargets(G.player, selectedLane);
      if (targets.some((t) => t.type === "creature" && t.lane === data)) {
        attack(G.player, selectedLane, { type: "creature", lane: data });
        selectedLane = -1;
      } else { sfx.error(); say("A Guard blocks that attack!", 1.8); }
    }
    return;
  }
  if (action === "enemy-hero") {
    if (selectedHand >= 0) {
      const card = cardById(G.player.hand[selectedHand]);
      if (card.spell === "flare" && castSpell(G.player, selectedHand, { type: "hero" })) selectedHand = -1;
    } else if (selectedLane >= 0) {
      const targets = validAttackTargets(G.player, selectedLane);
      if (targets[0].type === "hero") {
        attack(G.player, selectedLane, { type: "hero" });
        selectedLane = -1;
      } else { sfx.error(); say("That lane is blocked — clear it or break the Guard.", 1.8); }
    }
  }
}

canvas.addEventListener("pointermove", (e) => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
});
canvas.addEventListener("pointerdown", (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * W / r.width;
  const y = (e.clientY - r.top) * H / r.height;
  for (let i = hits.length - 1; i >= 0; i--) {
    const hit = hits[i];
    if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
      handleAction(hit.action, hit.data);
      return;
    }
  }
  selectedHand = -1; selectedLane = -1;
});

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === "m") { handleAction("mute"); return; }
  if (key === "h") { screen = screen === "help" ? (G ? "game" : "title") : "help"; return; }
  if (screen === "title" && (key === "enter" || key === " ")) { startGame(difficulty); return; }
  if (screen === "end" && key === "r") { startGame(difficulty); return; }
  if (screen !== "game" || !G) return;
  if (key === " ") { e.preventDefault(); endPlayerTurn(); }
  else if (key === "escape") { selectedHand = -1; selectedLane = -1; }
  else if (/^[1-8]$/.test(key)) {
    const idx = Number(key) - 1;
    if (idx < G.player.hand.length) handleAction("hand", idx);
  } else if (["q", "w", "e"].includes(key)) {
    const lane = ["q", "w", "e"].indexOf(key);
    if (selectedHand >= 0) handleAction("lane", lane);
    else handleAction("own-creature", lane);
  } else if (key === "enter" && selectedLane >= 0) {
    const targets = validAttackTargets(G.player, selectedLane);
    handleAction(targets[0].type === "hero" ? "enemy-hero" : "enemy-creature", targets[0].lane);
  }
});

// --- Drawing ------------------------------------------------------------------

function hit(x, y, w, h, action, data) { hits.push({ x, y, w, h, action, data }); }
function hovering(x, y, w, h) { return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h; }

function drawLanes(t) {
  LANES.forEach((lane, i) => {
    const x = lane.cx - 138;
    const favoured = i === tideLane();
    ctx.save();
    ctx.fillStyle = favoured ? "rgba(70,170,210,0.16)" : "rgba(8,34,54,0.42)";
    roundRect(ctx, x, 104, 276, 440, 18); ctx.fill();
    ctx.strokeStyle = favoured ? "#7fd4ef" : "rgba(127,182,212,0.35)";
    ctx.lineWidth = favoured ? 2.5 : 1.5;
    roundRect(ctx, x, 104, 276, 440, 18); ctx.stroke();
    text(ctx, lane.name.toUpperCase(), lane.cx, 122, 15, favoured ? "#bdeaff" : "#8fb8cc");
    if (favoured) text(ctx, "≈ TIDE +1 ATK ≈", lane.cx, 141, 12, "#7fd4ef");
    // Empty slot outlines.
    for (const y of [150, 358]) {
      ctx.strokeStyle = "rgba(190,220,240,0.28)";
      ctx.setLineDash([7, 7]);
      roundRect(ctx, lane.cx - 68, y, 136, 190, 12); ctx.stroke();
      ctx.setLineDash([]);
    }
    // Clash divider.
    ctx.fillStyle = "rgba(201,164,92,0.75)";
    ctx.beginPath(); ctx.arc(lane.cx, 349, 13, 0, 7); ctx.fill();
    text(ctx, "⚔", lane.cx, 350, 14, "#3a2a10");
    ctx.restore();
    hit(x, 104, 276, 440, "lane", i);
  });
}

function drawBoardSide(side, t) {
  side.board.forEach((creature, lane) => {
    if (!creature) return;
    const w = 136, h = 190;
    let x = LANES[lane].cx - w / 2;
    let y = side.isPlayer ? 358 : 150;
    if (creature.lunge > 0) {
      const k = Math.sin(Math.min(1, creature.lunge) * Math.PI);
      y += (side.isPlayer ? -1 : 1) * k * 46;
      creature.lunge = Math.max(0, creature.lunge - 0.045);
    }
    const ready = side.isPlayer && G.active === "player" && isReady(side, lane);
    const targeted = side.isPlayer === false && (
      (selectedLane >= 0 && validAttackTargets(G.player, selectedLane).some((tg) => tg.type === "creature" && tg.lane === lane)) ||
      (selectedHand >= 0 && cardById(G.player.hand[selectedHand])?.spell)
    );
    if (targeted) {
      ctx.save();
      ctx.shadowColor = "#ff7a5c"; ctx.shadowBlur = 22 + Math.sin(t * 6) * 8;
      ctx.strokeStyle = "#ff9a7a"; ctx.lineWidth = 3;
      roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 14); ctx.stroke();
      ctx.restore();
    }
    drawCard(ctx, creature, x, y, w, h, {
      selected: side.isPlayer && selectedLane === lane,
      ready,
      frozen: G.turn <= creature.frozenUntil,
      dim: side.isPlayer && G.active === "player" && !ready && creature.attackedTurn !== G.turn && G.turn > creature.frozenUntil,
      atkNow: creatureAtk(creature, lane),
      hpNow: creature.hp,
      showFlavor: false,
    });
    if (ready) text(ctx, "READY", LANES[lane].cx, y - 12, 12, "#8ff0b3");
    hit(x, y, w, h, side.isPlayer ? "own-creature" : "enemy-creature", lane);
  });
}

function drawGame(t) {
  drawBackdrop(ctx, t, tideLane());
  drawLanes(t);

  // Opponent hand as fanned card backs, deck counts, heroes.
  const foeHand = G.enemy.hand.length;
  for (let i = 0; i < foeHand; i++) {
    const x = 640 + (i - (foeHand - 1) / 2) * 44 - 29;
    drawCardBack(ctx, x, 4, 58, 82, (i - (foeHand - 1) / 2) * 0.06);
  }
  drawHero(ctx, 92, 80, "Captain Morvane", "the Drowned Cartographer", G.enemy.life, G.enemy.maxLife,
    G.enemy.pearls, G.enemy.maxPearls, false, G.active === "enemy");
  hit(36, 24, 220, 112, "enemy-hero");
  const heroTargeted = selectedLane >= 0 && validAttackTargets(G.player, selectedLane)[0].type === "hero";
  if (heroTargeted) {
    ctx.save();
    ctx.shadowColor = "#ff7a5c"; ctx.shadowBlur = 24;
    ctx.strokeStyle = "#ff9a7a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(92, 80, 54, 0, 7); ctx.stroke();
    ctx.restore();
  }
  drawHero(ctx, 92, 636, "Wren", "the Lantern Keeper (you)", G.player.life, G.player.maxLife,
    G.player.pearls, G.player.maxPearls, true, G.active === "player");

  text(ctx, `Deck ${G.enemy.deck.length}`, 1218, 34, 14, "#a9cfe0", "right");
  text(ctx, `Deck ${G.player.deck.length}`, 1218, 690, 14, "#a9cfe0", "right");
  text(ctx, `Round ${G.round}`, 1218, 58, 14, "#cfe8f5", "right");

  drawBoardSide(G.enemy, t);
  drawBoardSide(G.player, t);

  // Player hand.
  hoverHand = -1;
  const layout = handLayout(G.player);
  layout.forEach((slot, i) => {
    if (hovering(slot.x, slot.y, slot.w, slot.h)) hoverHand = i;
  });
  layout.forEach((slot) => {
    const card = cardById(slot.id);
    const lift = slot.i === selectedHand ? 40 : slot.i === hoverHand ? 24 : 0;
    drawCard(ctx, card, slot.x, slot.y - lift, slot.w, slot.h, {
      selected: slot.i === selectedHand,
      dim: card.cost > G.player.pearls || G.active !== "player",
      showFlavor: false,
    });
    text(ctx, String(slot.i + 1), slot.x + slot.w / 2, slot.y - lift + slot.h + 12, 12, "#8fb8cc");
    hit(slot.x, slot.y - lift, slot.w, slot.h, "hand", slot.i);
  });

  // End turn + utility buttons.
  const canEnd = G.active === "player" && !G.aiBusy && !G.over;
  drawButton(ctx, 1056, 592, 196, 58, G.active === "player" ? "END TURN ⏵" : "MORVANE…",
    { primary: canEnd, disabled: !canEnd, hover: hovering(1056, 592, 196, 58), size: 20 });
  hit(1056, 592, 196, 58, "end-turn");
  drawButton(ctx, 1056, 528, 92, 44, "? HELP", { hover: hovering(1056, 528, 92, 44), size: 15 });
  hit(1056, 528, 92, 44, "help");
  drawButton(ctx, 1148, 528, 104, 44, audioMuted() ? "SOUND OFF" : "SOUND ON", { hover: hovering(1160, 528, 92, 44), size: 15 });
  hit(1148, 528, 104, 44, "mute");

  // Toast line.
  if (toast && performance.now() / 1000 < toastUntil) {
    ctx.save();
    ctx.font = "600 19px Georgia, serif";
    const w = ctx.measureText(toast).width + 44;
    ctx.fillStyle = "rgba(6,26,42,0.88)";
    roundRect(ctx, 640 - w / 2, 88, w, 38, 19); ctx.fill();
    ctx.strokeStyle = "rgba(201,164,92,0.8)"; ctx.lineWidth = 1.5;
    roundRect(ctx, 640 - w / 2, 88, w, 38, 19); ctx.stroke();
    text(ctx, toast, 640, 108, 19, "#fff3d6");
    ctx.restore();
  }
}

const SHOWCASE = ["crown-leviathan", "phoenix-herald", "gloom-kraken", "elder-treant", "storm-roc"];

function drawTitle(t) {
  drawBackdrop(ctx, t, 1);
  // Fanned showcase cards behind the logo.
  SHOWCASE.forEach((id, i) => {
    const card = cardById(id);
    const cx = 640 + (i - 2) * 168;
    const cy = 288 + Math.abs(i - 2) * 24 + Math.sin(t * 1.1 + i) * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((i - 2) * 0.09);
    drawCard(ctx, card, -82, -118, 164, 236, { showFlavor: true });
    ctx.restore();
  });
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.8)"; ctx.shadowBlur = 18;
  text(ctx, "TIDEBORNE", 640, 92, 84, "#fdf3cf");
  ctx.shadowBlur = 8;
  text(ctx, "— Duels of the Drowned Crown —", 640, 146, 27, "#aee6ff", "center", 400);
  ctx.restore();
  wrapText(ctx, "Three lanes. One rotating tide. Out-duel Captain Morvane and claim the crown that swims.",
    640, 490, 760, 26, 20, "#e8f4fb", 400);

  const diffs = [["calm", "CALM"], ["storm", "STORM"], ["maelstrom", "MAELSTROM"]];
  diffs.forEach(([id, label], i) => {
    const x = 640 - 330 + i * 228;
    drawButton(ctx, x, 528, 204, 60, `▶ ${label}`, {
      primary: id === "storm", hover: hovering(x, 528, 204, 60), size: 21,
    });
    hit(x, 528, 204, 60, "start", id);
  });
  text(ctx, "difficulty — Morvane's life & cunning", 640, 606, 14, "#8fb8cc", "center", 400);
  drawButton(ctx, 520, 626, 240, 48, "HOW TO PLAY", { hover: hovering(520, 626, 240, 48), size: 17 });
  hit(520, 626, 240, 48, "help");
  drawButton(ctx, 1116, 24, 140, 44, audioMuted() ? "SOUND OFF" : "SOUND ON", { hover: hovering(1128, 24, 112, 44), size: 15 });
  hit(1116, 24, 140, 44, "mute");
}

function drawHelp(t) {
  drawBackdrop(ctx, t, -1);
  drawPanel(ctx, 240, 56, 800, 608);
  text(ctx, "HOW TO PLAY", 640, 104, 40, "#fdf3cf");
  const lines = [
    ["Goal", "Reduce Captain Morvane from his life total to zero before he sinks Wren."],
    ["Pearls", "You gain a pearl each round (up to 10) and refill every turn. Cards cost pearls."],
    ["Lanes", "Play creatures into Ember Reef, Pearl Harbor or Storm Spire — one per lane."],
    ["The Tide", "Each round the tide favours one lane: creatures there attack for +1."],
    ["Combat", "Click a READY creature, then a highlighted foe. A clear lane lets you strike the hero."],
    ["Guard", "While a Guard stands, attackers must fight Guards first."],
    ["Resonance", "Play two cards of one family (Ember, Tide, Thorn, Star) in a turn: your weakest creature grows +1/+1."],
    ["Keywords", Object.entries(KEYWORD_TEXT).map(([k, v]) => `${k}: ${v}`).join("  ")],
    ["Controls", "Mouse, or keys 1–8 pick a card, Q/W/E choose a lane, Enter attacks, Space ends turn, M mutes."],
  ];
  let y = 152;
  for (const [head, body] of lines) {
    text(ctx, head, 292, y, 18, "#ffd76a", "left");
    ctx.font = "400 16.5px Georgia, serif";
    const words = body.split(" ");
    let line = "", ly = y;
    for (const word of words) {
      if (ctx.measureText(line + " " + word).width > 560 && line) {
        text(ctx, line, 430, ly, 16.5, "#e8f4fb", "left", 400);
        ly += 21; line = word;
      } else line = line ? line + " " + word : word;
    }
    text(ctx, line, 430, ly, 16.5, "#e8f4fb", "left", 400);
    y = ly + 34;
  }
  drawButton(ctx, 520, 596, 240, 50, G ? "BACK TO DUEL" : "BACK", { primary: true, hover: hovering(520, 596, 240, 50), size: 18 });
  hit(520, 596, 240, 50, G && screen !== "title" ? "resume" : "back-title");
}

function drawEnd(t) {
  if (G) drawGame(t);
  else drawBackdrop(ctx, t, 1);
  ctx.fillStyle = "rgba(3,14,24,0.62)";
  ctx.fillRect(0, 0, W, H);
  const won = G?.winner === "player";
  drawPanel(ctx, 340, 150, 600, 420);
  text(ctx, won ? "👑" : "🌊", 640, 216, 54, "#fdf3cf");
  text(ctx, won ? "THE CROWN IS YOURS" : "THE TIDE TAKES YOU", 640, 282, 42, won ? "#ffd76a" : "#aee6ff");
  wrapText(ctx, won
    ? "Morvane's charts dissolve into foam. Wren's lantern burns over a harbour that is yours again."
    : "Morvane charts another wreck. Light the lantern, shuffle the deck, and duel again.",
    640, 332, 500, 25, 18, "#e8f4fb", 400);
  const s = G?.stats || { turns: 0, played: 0, damage: 0, kills: 0 };
  const rows = [
    ["Rounds", s.turns], ["Cards played", s.played],
    ["Damage to Morvane", s.damage], ["Creatures sunk", s.kills],
  ];
  rows.forEach(([label, value], i) => {
    const x = 470 + (i % 2) * 340, y = 412 + Math.floor(i / 2) * 52;
    text(ctx, String(value), x, y, 30, "#ffd76a");
    text(ctx, label, x, y + 24, 13, "#a9cfe0", "center", 400);
  });
  drawButton(ctx, 420, 496, 200, 54, "↻ REMATCH", { primary: true, hover: hovering(420, 496, 200, 54), size: 19 });
  hit(420, 496, 200, 54, "rematch");
  drawButton(ctx, 660, 496, 200, 54, "TITLE", { hover: hovering(660, 496, 200, 54), size: 19 });
  hit(660, 496, 200, 54, "back-title");
}

function drawFx(dt) {
  particles = particles.filter((p) => (p.t += dt) < p.life);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  floaters = floaters.filter((f) => (f.t += dt) < 1.25);
  for (const f of floaters) {
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, f.t - 0.7) / 0.55;
    ctx.shadowColor = "rgba(0,0,0,0.75)"; ctx.shadowBlur = 6;
    text(ctx, f.str, f.x, f.y - f.t * 46, f.size, f.color);
    ctx.restore();
  }
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const t = SHOT ? 2.4 : (now - startTime) / 1000;
  // Fit 1280x720 into the window, letterboxed.
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#04121e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  if (shake > 0.2) {
    ctx.translate((rng() - 0.5) * shake, (rng() - 0.5) * shake);
    shake *= 0.86;
  }
  hits = [];
  if (screen === "title") drawTitle(t);
  else if (screen === "help") drawHelp(t);
  else if (screen === "end") drawEnd(t);
  else drawGame(t);
  drawFx(SHOT ? 0.016 : dt);
  requestAnimationFrame(frame);
}

function resize() {
  canvas.width = Math.floor(window.innerWidth * Math.min(2, window.devicePixelRatio || 1));
  canvas.height = Math.floor(window.innerHeight * Math.min(2, window.devicePixelRatio || 1));
}
window.addEventListener("resize", resize);
resize();

// Screenshot staging: ?shot=title|play|win|loss builds a deterministic scene.
function stageShot(kind) {
  if (kind === "title") { screen = "title"; return; }
  startGame("storm");
  G.round = 8; G.turn = 15;
  G.player.life = 18; G.enemy.life = 15;
  G.player.maxPearls = 7; G.player.pearls = 4;
  G.enemy.maxPearls = 7; G.enemy.pearls = 2;
  const place = (side, id, lane, hp, atkBonus = 0) => {
    const card = cardById(id);
    side.board[lane] = {
      ...card, uid: G.uid++, hp, maxHp: card.hp, atk: card.atk + atkBonus,
      bornTurn: 1, attackedTurn: -1, frozenUntil: -1, lunge: 0,
    };
  };
  place(G.player, "phoenix-herald", 0, 4);
  place(G.player, "kelp-knight", 1, 6, 1);
  place(G.player, "moon-jelly", 2, 3);
  place(G.enemy, "gloom-kraken", 0, 4);
  place(G.enemy, "thorn-stag", 1, 2);
  G.player.hand = ["crown-leviathan", "lantern-flare", "tide-oracle", "starfall", "cinder-fox"];
  G.enemy.hand = ["coal-archer", "reef-turtle", "second-wind", "magma-eel"];
  selectedHand = 1;
  toast = "Resonance! Kelp Knight grows +1/+1 — the tide favours Pearl Harbor.";
  toastUntil = performance.now() / 1000 + 999;
  if (kind === "win" || kind === "loss") {
    G.winner = kind === "win" ? "player" : "enemy";
    G.over = true;
    G.enemy.life = kind === "win" ? 0 : 9;
    G.player.life = kind === "win" ? 12 : 0;
    G.stats = { turns: 9, played: 17, damage: 26, kills: 6 };
    screen = "end";
  }
}

if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);
