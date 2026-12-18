// Tideborne card pool: every creature, spell, name and number is original to this game.
// Families: ember (aggression), tide (draw and control), thorn (guards and healing),
// star (surge and area damage). Keywords: Rush, Guard, Splash, Freeze, Mend, Draw, Surge.

export const FAMILIES = {
  ember: { name: "Ember", main: "#e2543e", dark: "#7c2418", glow: "#ffb199", glyph: "▲" },
  tide:  { name: "Tide",  main: "#1f8fb4", dark: "#0d4a63", glow: "#a5e6f5", glyph: "≈" },
  thorn: { name: "Thorn", main: "#4d9e57", dark: "#21542c", glow: "#b9edba", glyph: "✿" },
  star:  { name: "Star",  main: "#8a5fc0", dark: "#452a6e", glow: "#dec9ff", glyph: "★" },
};

export const KEYWORD_TEXT = {
  Rush: "Can attack the turn it is played.",
  Guard: "Enemies must attack this first.",
  Splash: "Also deals 1 damage to neighbouring lanes.",
  Freeze: "Freezes the opposing creature for a turn.",
  Mend: "Heals your hero when played.",
  Draw: "Draw a card when played.",
  Surge: "Gain a pearl this turn.",
};

// kind drives the procedural portrait in render; text is the rules line shown on the card.
export const CARD_POOL = [
  { id: "cinder-fox",    name: "Cinder Fox",    family: "ember", cost: 1, atk: 2, hp: 1, kind: "fox",      keywords: ["Rush"],   text: "Rush", flavor: "It chases sparks for sport." },
  { id: "pearl-sprite",  name: "Pearl Sprite",  family: "tide",  cost: 1, atk: 1, hp: 2, kind: "sprite",   keywords: ["Draw"],   text: "Draw a card", flavor: "She pockets lost wishes." },
  { id: "thorn-pup",     name: "Thorn Pup",     family: "thorn", cost: 1, atk: 1, hp: 3, kind: "pup",      keywords: ["Guard"],  text: "Guard", flavor: "All bark, mostly bramble." },
  { id: "star-moth",     name: "Star Moth",     family: "star",  cost: 2, atk: 2, hp: 2, kind: "moth",     keywords: ["Surge"],  text: "Surge: +1 pearl", flavor: "It navigates by gossip." },
  { id: "reef-turtle",   name: "Reef Turtle",   family: "tide",  cost: 2, atk: 1, hp: 5, kind: "turtle",   keywords: ["Guard"],  text: "Guard", flavor: "The reef rides on her back." },
  { id: "coal-archer",   name: "Coal Archer",   family: "ember", cost: 2, atk: 3, hp: 2, kind: "archer",   keywords: [],         text: "", flavor: "Every arrow is a small sunrise." },
  { id: "brine-witch",   name: "Brine Witch",   family: "tide",  cost: 3, atk: 3, hp: 3, kind: "witch",    keywords: ["Freeze"], text: "Freeze the foe opposite", flavor: "She bottles winter storms." },
  { id: "thorn-stag",    name: "Thorn Stag",    family: "thorn", cost: 3, atk: 3, hp: 4, kind: "stag",     keywords: ["Mend"],   text: "Mend 3", flavor: "Antlers in bloom, always." },
  { id: "cinder-golem",  name: "Cinder Golem",  family: "ember", cost: 3, atk: 4, hp: 3, kind: "golem",    keywords: [],         text: "", flavor: "Built from a hearth that refused to die." },
  { id: "moon-jelly",    name: "Moon Jelly",    family: "star",  cost: 3, atk: 2, hp: 5, kind: "jelly",    keywords: ["Splash"], text: "Splash 1", flavor: "It dreams in tides." },
  { id: "storm-roc",     name: "Storm Roc",     family: "star",  cost: 4, atk: 4, hp: 3, kind: "roc",      keywords: ["Rush"],   text: "Rush", flavor: "Thunder follows it home." },
  { id: "kelp-knight",   name: "Kelp Knight",   family: "thorn", cost: 4, atk: 3, hp: 6, kind: "knight",   keywords: ["Guard"],  text: "Guard", flavor: "Sworn to the harbour wall." },
  { id: "magma-eel",     name: "Magma Eel",     family: "ember", cost: 4, atk: 5, hp: 3, kind: "eel",      keywords: ["Splash"], text: "Splash 1", flavor: "Handle with tongs. Long tongs." },
  { id: "tide-oracle",   name: "Tide Oracle",   family: "tide",  cost: 4, atk: 3, hp: 4, kind: "oracle",   keywords: ["Draw"],   text: "Draw a card", flavor: "She reads tomorrow in foam." },
  { id: "gloom-kraken",  name: "Gloom Kraken",  family: "tide",  cost: 5, atk: 5, hp: 6, kind: "kraken",   keywords: ["Freeze"], text: "Freeze the foe opposite", flavor: "The harbour bell rings itself." },
  { id: "phoenix-herald",name: "Phoenix Herald",family: "ember", cost: 5, atk: 5, hp: 4, kind: "phoenix",  keywords: ["Rush"],   text: "Rush", flavor: "News arrives burning." },
  { id: "elder-treant",  name: "Elder Treant",  family: "thorn", cost: 6, atk: 5, hp: 8, kind: "treant",   keywords: ["Guard", "Mend"], text: "Guard · Mend 4", flavor: "Older than the coastline." },
  { id: "crown-leviathan",name: "Crown Leviathan",family: "star", cost: 7, atk: 8, hp: 8, kind: "leviathan",keywords: ["Splash"], text: "Splash 1", flavor: "The crown was never lost. It swims." },
  // Spells (no atk/hp): effect names are resolved by the engine in main.js.
  { id: "lantern-flare", name: "Lantern Flare", family: "ember", cost: 1, spell: "flare",  kind: "flare",  keywords: [], text: "Deal 2 damage", flavor: "Wren's lantern bites back." },
  { id: "healing-tide",  name: "Healing Tide",  family: "tide",  cost: 2, spell: "heal",   kind: "tidewave", keywords: [], text: "Restore 5 life", flavor: "The sea gives back." },
  { id: "thorn-snare",   name: "Thorn Snare",   family: "thorn", cost: 2, spell: "snare",  kind: "snare",  keywords: [], text: "Deal 3, Freeze a creature", flavor: "The garden defends itself." },
  { id: "starfall",      name: "Starfall",      family: "star",  cost: 3, spell: "starfall", kind: "starfall", keywords: [], text: "Deal 2 to all enemy creatures", flavor: "Make a wish. Duck." },
  { id: "second-wind",   name: "Second Wind",   family: "star",  cost: 1, spell: "draw2",  kind: "wind",   keywords: [], text: "Draw 2 cards", flavor: "Breathe in. Begin again." },
  { id: "pearl-surge",   name: "Pearl Surge",   family: "tide",  cost: 0, spell: "surge2", kind: "pearl",  keywords: [], text: "Gain 2 pearls this turn", flavor: "The tide provides." },
];

export function cardById(id) {
  return CARD_POOL.find((c) => c.id === id);
}

// A 36-card deck: two copies of most of the pool, one of the biggest finishers.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) {
    deck.push(card.id);
    if (card.cost <= 5) deck.push(card.id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
