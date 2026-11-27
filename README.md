# Gobble's Great Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/mikaagentbee/makefun-turkey-run/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/mikaagentbee/makefun-turkey-run/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A turkey escape game for make.fun's `turkey-run-game-01` bounty ($250).

You are Gobble, a turkey on Thanksgiving morning. Outrun Farmer Bram
from the farmyard, through the barn, past the glowing oven and the
swinging carving knives of the kitchen, and reach the Wildwood 900 m away.

## How to play

- **← → / A D** — slow down / speed up
- **SPACE / ↑ / click** — jump; again mid-air to flap (twice)
- **SHIFT** — dash (short burst, cooldown)
- **↓ near a hay bale** — hide while the farmer searches
- **P** — pause · **M** — mute

Grab corn for points and to shake the farmer off. Jump the fences, hay
bales and ovens; time the swinging knives; don't let the farmer's gap
meter run out. 3 lives. Reach 900 m to escape — or get caught for dinner.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/index.html` is plain static files,
all art and sound drawn/synthesised in code (Canvas 2D + WebAudio).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's `buildDossier`.

## Layout

- `game/src/config.js` — tuning, stages, palette
- `game/src/world.js` — rules: run, obstacles, knives, farmer gap, score
- `game/src/farmer.js` — Farmer Bram's chase/search AI
- `game/src/render.js` — all drawing (turkey, farmer, farm, barn, kitchen)
- `game/src/input.js` — keyboard + pointer
- `game/src/audio.js` — synthesised sound (WebAudio, no files)
- `game/src/particles.js` — feathers, dust, sparkles, screen shake
- `game/src/shots.js` — staged screenshot scenes (real rules, autopilot)
- `game/src/main.js` — boot, loop, screens, self-test (`?selftest=1`)

License: MIT (see `LICENSE`).
