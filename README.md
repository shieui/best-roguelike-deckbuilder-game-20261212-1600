# Emberwick — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/shieui/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/shieui/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Built for make.fun's [best roguelike deckbuilder game bounty](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

The sea has moved into the lighthouse. You are its candle-keeper: climb eight
flooded floors of branching rooms, build a deck of flame and tide, and relight
the lamp room — reading every creature's intent before it strikes.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no dependencies, no network: `game/` is plain static files
(HTML, CSS, ES modules) that run in desktop Chrome. Add `?seed=anything` for a
reproducible sea, or `?shot=cover|map|reward|boss` for the screenshot states.

Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## How to play

- **The chart.** Each floor offers lit rooms — ⚔ Battle, ☠ Elite (a relic if
  you win), ✚ Rest (heal or upgrade a card), ◉ Shop, ? Strange Tide — all
  roads ending at ♜ the Lamp Room and its keeper, the Drowned Beacon.
- **Combat.** Draw 5 cards, spend 3 Energy. Enemies telegraph their next move
  (⚔ attack, ⛨ block, ✦ buff, ☁ debuff) before they act — plan around it.
  Click a card to play it; targeted cards then ask for a target. Keys **1–9**
  play cards, **Space** ends the turn, **D** views the deck, **M** mutes.
- **Statuses.** Kindled foes take +50% damage; Doused attackers deal 25%
  less; Smolder burns each turn; Bright adds damage to every hit. Block
  absorbs damage and fades at the start of your turn.
- **The deck.** 26 cards — attacks, skills and powers, multi-hits, AoE,
  exhaust, energy and draw engines — won after fights, bought in shops,
  upgraded at rests, thinned by burning. Relics and potions bend the rules.

## Layout

- `game/index.html`, `game/style.css` — the page and its night-sea styling
- `game/src/main.js` — run state, turn flow, screens
- `game/src/cards.js` — card definitions; card text is generated from effects
- `game/src/enemies.js` — creatures and their telegraphed intents
- `game/src/map.js` — the branching chart of rooms
- `game/src/combat.js` — damage, Block, statuses, relics, potions
- `game/src/render.js` — card faces and hand-drawn inline-SVG figures
- `game/src/audio.js` — WebAudio-synthesized sound, no audio files
- `game/src/random.js` — seeded RNG (`?seed=`)
- `game/src/shots.js` — deterministic screenshot showcase states
- `main.ts` — hand-in program; `serve.ts` — local static server
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed (see `LICENSE`). All names, art and sounds are original.
