[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/longlixiao-ong/makefun-tactics-game-20261214/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/longlixiao-ong/makefun-tactics-game-20261214/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

# Embercrest Tactics

A turn-based squad tactics game built for the make.fun bounty:
https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

Lead four heroes — a knight, an archer, a mage and a cleric — through three
battles on a 10×7 grid. Forest tiles grant cover, high ground boosts damage
and range, walls and rivers block movement. Each hero moves and acts once per
turn, with a once-per-battle skill: Shield Slam, Piercing Shot, Ember Blast
(3×3 fireball) and Mend. Enemy brutes, stalkers, hexers and the Warlord of
Cinders plan their own moves, focus wounded heroes and spend their skills.
Three difficulties, damage forecasts, battle log, synthesized sound effects,
and a scored campaign ending in victory or defeat.

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts   # then open http://localhost:8080
```

Controls: click a hero, move on blue tiles, strike red-ringed foes.
Tab = next hero, Q = skill, W = wait, Space = end turn, M = mute, R = restart.

## Layout

- `game/` — the static game (no build step, no network requests)
  - `game/src/config.js` — classes, terrain, difficulties, battlefields
  - `game/src/board.js` — pathfinding, ranges, terrain damage rules
  - `game/src/ai.js` — enemy move/attack planning
  - `game/src/render.js` — canvas battlefield, units, HUD, banners
  - `game/src/audio.js` — WebAudio synthesized effects
  - `game/src/main.js` — state, turn flow, input, combat
- `main.ts` — hand-in program: copies `game/` + `screenshots/` out and
  writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (cover first)

MIT licensed.
