# Tideborne — Duels of the Drowned Crown

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/acakacak099-creator/cardgame-20261218-repo/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/acakacak099-creator/cardgame-20261218-repo/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original three-lane card duel for the browser. You are **Wren, the Lantern Keeper**,
duelling **Captain Morvane, the Drowned Cartographer** across Ember Reef, Pearl Harbor
and Storm Spire for the crown that swims.

## How it plays

- **Pearls** are your mana: +1 each round up to 10, refilled every turn.
- Play one creature per **lane**; a clear lane lets your creature strike the enemy hero,
  a blocked lane means a clash with simultaneous damage. **Guards** must be fought first.
- **The Tide** rotates each round and grants +1 attack to creatures in the favoured lane,
  so timing a push matters as much as raw stats.
- **Resonance**: play two cards of one family (Ember, Tide, Thorn, Star) in a turn and
  your weakest creature grows +1/+1.
- 24 original cards: Rush, Guard, Splash, Freeze, Mend, Draw and Surge creatures plus
  targeted and area spells, every portrait painted procedurally on canvas.
- Morvane's AI scores plays, respects Guards, removes threats, heals when low and takes
  lethal. Three difficulties: Calm, Storm, Maelstrom.
- Synthesised WebAudio harbour pad and effects (M to mute), particles, floating combat
  text, screen shake, full keyboard play (1–8, Q/W/E, Enter, Space), help screen, and
  win/defeat screens with match stats.

## Run it

Static files, no build step, no network: serve `game/` with any static server, or

```sh
node serve.ts   # then open http://localhost:8080
```

`main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/` to
`/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored
`vendor/makefun-game.ts`. Screenshots are real renders staged with `?shot=title|play|win|loss`.

MIT licensed. All names, cards, art and sounds are original to this game.
