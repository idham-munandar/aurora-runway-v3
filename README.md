# aurora-runway-v3

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/idham-munandar/aurora-runway-v3/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/idham-munandar/aurora-runway-v3/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

**Daybreak Circuit** — a first-person cockpit flight game at dawn. Depart Home
Field at first light, thread eight glowing rings down a valley of patchwork
fields, a winding river and a coastal town, then put her back on the Harbour
Strip before the fuel runs dry. A full instrument panel flies with you:
airspeed, attitude, altimeter and vertical speed, a compass tape, and big
digital ALT / SPD / HDG readouts. Stall her and she sinks; rush the landing
and she runs out of runway; thread the rings clean and land soft for the
score.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html`.
No build step, no network requests, everything it loads is in `game/`.

## Controls

- **R / F** — throttle up / down
- **Arrow keys or WASD**, or the **mouse** — stick (pitch and roll)
- **G** — raise / lower the landing gear
- **Space** — wheel brakes
- **Enter** — start, and fly again

## How it is built

Hand-rolled canvas pseudo-3D, no engine and no libraries. One job per file:

- `game/src/flight-model.js` — the aeroplane: speed, attitude, stall, fuel
- `game/src/world-course.js` — the valley: terrain, towns, rings, runways
- `game/src/terrain-renderer.js` — the projected ground, runways and rings
- `game/src/sky-renderer.js` — the dawn sky, sun and mountain ridges
- `game/src/cockpit.js` — the instrument panel, lamps and HUD
- `game/src/game.js` — the sortie: states, ring and landing judgement, score
- `game/src/autopilot.js` — a steady club pilot who can fly the whole course
- `game/src/audio.js` — engine, wind, chimes and warnings, all synthesised
- `game/src/input.js` — keyboard and mouse
- `game/src/main.js` — the boot and the fixed-step frame loop

`main.ts` hands the entry in: it verifies the screenshots and the game tree
against the competition's caps, copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored library in
`vendor/makefun-game.ts`.

An entry for make.fun's
[best flight game](https://make.fun/bounty/best-flight-game-20261126-0057)
bounty. MIT licensed.
