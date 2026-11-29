# Flip Quarry

[![Make Minecraft bounty](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![Rank](https://make.fun/badge/make-minecraft-01/lisasa2526/flip-quarry/rank.svg)](https://make.fun/bounty/make-minecraft-01)
[![Reward](https://make.fun/badge/make-minecraft-01/lisasa2526/flip-quarry/reward.svg)](https://make.fun/bounty/make-minecraft-01)

A 2D voxel sandbox with one twist: mining charges a gravity flip. Dig enough and press **F** and you
fall *up* — onto the underside of the island hanging over your head, where three of the six gems are
buried. Flip back down to finish the rest.

The world is a 64 × 40 grid of dirt, stone, sand, ore, moss and bedrock with an upside-down island
across the ceiling. Sand falls whenever nothing holds it — downwards, or upwards once gravity turns
over — and the bedrock floor has a couple of shafts with nothing under them. You get three lives:
fall off the top or the bottom of the world and you start again at the surface.

Everything is drawn on a canvas from code: tiles, the digger, the sky, the HUD. Every sound is a
synthesised WebAudio blip. No images, no network, no libraries.

## How to play

| Input | Action |
| --- | --- |
| `A` / `D` or `←` / `→` | Walk |
| `W`, `Space` or `↑` | Jump |
| Hold left mouse | Mine the block under the cursor (must be within reach) |
| Right mouse | Place the selected block |
| `1` – `5` | Pick dirt, stone, sand, ore or moss |
| `F` | Flip gravity — needs a full flip meter and recharges on a short cooldown |
| `P` / `Escape` | Pause |

Mined blocks go into your inventory, so a tunnel can be built back up. Each block gives a little
score, ore gives more, and a gem gives 500. Collect all six gems to end the run: the win screen shows
your time, your tally and a score with a bonus that shrinks the longer you take.

## Run it

The game is static files in `game/`. Serve that directory with anything:

```sh
node serve.ts          # then open http://localhost:8080
```

or `python3 -m http.server -d game` and open the printed port. Opening `game/index.html` straight
from disk will not work — browsers refuse ES modules over `file://`.

A seed fixes the world: `?seed=7`. Screenshot scenes stage themselves: `?shot=start`, `?shot=play`,
`?shot=end` (each with `&seed=N`), and `window.__shotReady` turns true once the frame is painted.

To rebuild the entry dossier (the summary `main.ts` hands to the bounty):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

```
game/index.html      the page
game/src/config.js   tuning: block table, timer, body, meter, hotbar, buttons, colours
game/src/random.js   seeded mulberry32, so a seed gives the same world
game/src/world.js    generation, cell reads and writes, digging, placing, loose blocks falling
game/src/player.js   the body's box, axis-separated collision, reach tests
game/src/physics.js  gravity's direction and the flip meter
game/src/game.js     the run: modes, mining, gems, lives, score, camera
game/src/render.js   sky, tiles, gems' glow, the digger, HUD, hotbar, screens
game/src/input.js    keyboard and mouse, held keys, letterboxed aim
game/src/audio.js    synthesised blips for dig, place, gem, flip, win, lose
game/src/shots.js    the staged screenshot scenes
game/src/main.js     boot and the fixed-step loop
screenshots/         the four renders, 1-start.png first as the cover
shots.json           the scene each screenshot came from
```

Entered on make.fun
