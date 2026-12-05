# orbital-frontier

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/butayarodomo/orbital-frontier/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/butayarodomo/orbital-frontier/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**ORBITAL FRONTIER — ECHOES OF THE FIRST LIGHT** is an original offline deep-space exploration and planetary rover expedition game. Pilot humanity's last survey vessel `USV AURELION` across the Cygnus-Prime frontier, manage propellant, energy, hull integrity, and cargo weight, triangulate ancient First Light harmonic relays, land `M.A.R.V. PATHFINDER` on five distinct worlds, excavate rare minerals and relics, upgrade ship and rover systems, and restore the dormant interstellar beacon at The Silent Archive.

## Run it

Requires **Node.js 22.18+** and a modern desktop browser (such as Chrome). Zero external network requests are made at runtime.

```sh
node serve.ts
# Open http://localhost:8080/ in your desktop browser
```

To generate the competition submission output (`out/game/`, `out/screenshots/`, and `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **W / A / S / D** or **Arrow Keys**: Thrust & steer spacecraft in orbit, or drive rover across planetary terrain
- **SPACE**: Thruster overdrive burn (space) / emergency brake (surface)
- **F**: Emit active interferometric scan pulse (space & surface)
- **E**: Orbit / land / dock / excavate resource node or scan ancient monument
- **M**: Toggle Stellar Navigation Atlas & Route Planner
- **U**: Open Ship & Rover Upgrade Bay
- **L**: Expand Scientific Discovery Codex
- **ESC**: Pause / expedition menu & settings
- **Mouse**: Click planets or waypoints to plot jump routes, inspect telemetry, and interact with console controls

---

<sub>Entered on [make.fun](https://make.fun/?ref=0g79nxv3&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
