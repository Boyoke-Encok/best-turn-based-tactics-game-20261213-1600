# Lantern Wardens

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Boyoke-Encok/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Boyoke-Encok/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Entered in the [make.fun turn-based tactics bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A complete, original turn-based tactics game for desktop Chrome — no build
step, no network, no libraries. Five Lantern Wardens (knight, archer, ember
mage, healer, scout) defend a river valley against the Ashen raiders across
three maps: The River Crossing, Pinewood Ambush, and The Last Lantern.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.

Click a warden, move on the blue tiles, then strike a foe on the red tiles
(hover first for the exact combat preview: hit %, damage, cover/height
reasons, counter-attack). Forest and ruins give cover, hills boost hit and
damage, forts heal, and the river is only crossable at bridges. Mira mends
allies, Solace's ember burst splashes neighbours, and the raiders plan their
moves with the same forecasts you see. Defeat every raider on all three
maps to win; lose all five wardens and the lanterns fall.

Keys: Tab next warden · Space end turn · Esc cancel · H help · M mute.

## Layout

- `game/src/board.js` — terrain, the three maps, movement ranges and paths
- `game/src/units.js` — warden/raider classes and combat forecasts
- `game/src/ai.js` — the raiders' move/target planner
- `game/src/render.js` — board, terrain, unit sprites and effects
- `game/src/hud.js` — header, turn-order bar, side panel, overlays
- `game/src/audio.js` — WebAudio synth sound effects (no audio files)
- `game/src/main.js` — game state, input and turn flow

Screenshots in `screenshots/` are real renders of the game
(`shots.json` lists the staged scenes: `?shot=cover|attack|enemy|victory`).
