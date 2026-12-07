# orbital-frontier

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/butayarodomo/orbital-frontier/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/butayarodomo/orbital-frontier/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**ORBITAL FRONTIER — ECHOES OF THE FIRST LIGHT** is an original offline 3D deep-space exploration and planetary rover expedition game powered by **Three.js r170 (WebGL2)** and native **ES Modules**. Pilot humanity's last survey vessel `USV AURELION` across the Cygnus-Prime star system, balance propellant, energy, hull integrity, and cargo weight, triangulate ancient First Light harmonic relays, land `M.A.R.V. PATHFINDER` across five procedurally sculpted 3D worlds, excavate rare minerals and relics with active scientific perks, upgrade ship and rover hardware (`Mk-I` to `Mk-III` visibly transforming hull and overdrive plumage), and awaken **The Silent Archive**.

## Run it

Requires **Node.js 22.18+** and a modern desktop browser with WebGL2 (such as Chrome or Chromium). Zero external network requests are made at runtime.

```sh
node serve.ts
# Open http://localhost:8080/ in your desktop browser
```

To generate the competition submission output (`out/game/`, `out/screenshots/`, and `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **W / A / S / D** or **Arrow Keys**: Thrust & steer spacecraft in deep space, or drive 6-wheel rover across planetary terrain
- **SPACE**: Thruster overdrive burn (space) / emergency brake (surface)
- **G**: Toggle route strategy (`DIRECT BURN` fast vs. `GRAVITY DRIFT` fuel-saving inertial coast)
- **F**: Emit active interferometric scan pulse (space) or spectrograph terrain pulse (surface)
- **E**: Orbit / land / salvage anomaly / excavate mineral vein or lock First Light Relay
- **M**: Toggle Stellar Navigation Atlas & Route Planner
- **U**: Open Ship & Rover Upgrade Bay (7 tracks, `Mk-I` to `Mk-III`)
- **L**: Open Scientific Discovery Codex (16 discoveries + active expedition perks)
- **ESC**: Pause / audio toggle / save & restart
- **Mouse**: Click planets to plot autopilot route, drag to tilt/orbit camera perspective, scroll wheel to zoom

---

<sub>Entered on [make.fun](https://make.fun/?ref=0g79nxv3&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
