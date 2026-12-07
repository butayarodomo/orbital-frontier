# ORBITAL FRONTIER — ECHOES OF THE FIRST LIGHT

**Game Dossier & Engineering Specification**

---

## 1. Game Title and Concept

**Title:** *ORBITAL FRONTIER — ECHOES OF THE FIRST LIGHT*  
**Genre:** Deep-Space Exploration Adventure, Planetary Rover Expedition, Scientific Discovery & Resource Progression  
**Target Platform:** Offline Desktop Browser (Three.js r170 WebGL2 + HDR Bloom + ES Modules + Web Audio API)

Players command humanity's final deep-space survey vessel, **USV Aurelion**, and its articulated planetary rover, **M.A.R.V. Pathfinder**, across the uncharted **Cygnus-Prime** star system. Blending inertial Newtonian-assisted spaceflight with multi-biome surface exploration, players balance propellant, energy, hull integrity, and cargo weight to triangulate three ancient planetary relays and awaken **The Silent Archive**.

---

## 2. Main Gameplay Objective

1. Launch from inner Cygnus-Prime orbit aboard **USV Aurelion**.
2. Scan planetary bodies and deep-space anomalies using the active **Interferometer Pulse (`F`)**.
3. Land **M.A.R.V. Pathfinder** on the three relay worlds (**Helios-4**, **Vesper-9**, **Aurelia**) to excavate minerals, gather scientific data, and lock all **3/3 First Light Harmonic Relays**.
4. Upgrade ship and rover subsystems using refined Minerals and Research Data—including **Thermal / Cryo Hull Plating** to survive extreme worlds like **Nyx-17**.
5. Break the quantum phase veil around **The Silent Archive**, navigate its rotating calibration beams, and awaken **The First Light Core Nexus** to complete the expedition.

---

## 3. World-Building and Story Premise

Long after interstellar beacon traffic fell dark, humanity's surviving deep-space observatory traced a repeating carrier pulse to **Cygnus-Prime**, an F4V star surrounded by four sharply contrasting worlds and an artificial outer orbital ring. Earlier expedition craft **Pioneer Relay K-01** and **USV Hyperion-III** vanished leaving fragmentary black-box bearings. As commander of **USV Aurelion**, every scan, fossil core, and excavated monolith brings the expedition closer to restoring the First Light network.

---

## 4. Core Exploration Loop

- **Observe & Plan:** Inspect planetary classifications, temperatures, gravity, atmospheric hazard levels, and estimated jump propellant costs from the Stellar Atlas (`M`) or Navigation Console.
- **Fly & Survey:** Pilot **USV Aurelion** (`WASD` / `Arrows`, `Space` overdrive, mouse course-plotting) while avoiding asteroid belt debris and harvesting solar plasma in Cygnus-Prime's outer corona (`175–350 Gm`) to recharge fuel and capacitors.
- **Descend & Explore:** Enter planetary orbit and deploy **M.A.R.V. Pathfinder** (`E`). Drive across unique procedural landscapes, emit spectrographic scans (`F`), avoid environmental hazards, and excavate deposits (`E`) within your rover's cargo capacity.
- **Refine & Upgrade:** Board `LZ-ALPHA Lander` (`E`) to ascend to orbit—automatically refining raw surface cargo into usable **Minerals**—and invest Minerals + Data into 7 subsystem upgrade paths (`U`).

---

## 5. Space Navigation Mechanics

- **Inertial Vector Flight:** Smooth angular heading alignment with momentum drift, visible velocity vector needle, ion Mach-diamond plumes, and zero-fuel auxiliary RCS emergency thrusters (`44%` speed) preventing softlocks.
- **Route Telemetry, Burn vs. Drift Planner & Safe Reach Ring:** Selecting any world or anomaly renders a curved navigation trajectory with live distance (`Gm`), estimated propellant burn vs. inertial drift (`G` to toggle `DIRECT BURN` vs. `GRAVITY DRIFT`), return-to-corona margin calculation, outer-rim payout multipliers (`1.0x` to `3.0x`), and a dashed fuel-reach horizon ring around the vessel.
- **Coronal Harvesting Risk-Reward:** Skimming the outer solar corona (`175–350 Gm`) replenishes Fuel (`+6.5/s`) and Energy (`+18/s`), whereas penetrating inside `175 Gm` inflicts solar flare hull damage.
- **Deep-Space Points of Interest:** **Pioneer Relay K-01**, **Solar Slingshot Buoy**, **Derelict USV Hyperion-III**, and ore-rich asteroids inside two orbital debris bands.

---

## 6. Planetary Exploration Mechanics (5 Bespoke Worlds)

Each world features dedicated procedural terrain generation, custom color grading, distinct obstacle types, drifting atmospheric particles, and unique hazard behaviors:

1. **HELIOS-4** (*Arid Dune & Solar Monolith World*): Sculpted ochre wind dunes, sandstone mesas, orbiting dust-devil vortexes, Glass Meteorite Fulgurite, Sunken Heliodome Ruins, and **Solar Harmonic Obelisk (Relay 1/3)**.
2. **VESPER-9** (*Cryogenic Glacial Ocean World*): Fractured glacial ice plates, low-traction ice physics, pulsing cryo-vent geysers, Fossilized Cryo-Vents, Glacial Acoustic Fossil, and **Sub-Glacial Relay Spire (Relay 2/3)**.
3. **AURELIA** (*Bioluminescent Spore Reef World*): Terraced teal-emerald fungal shelves, toxic pulsing spore pods, Luminescent Crystal Reefs, Symbiotic Spore Sanctuary, and **Living Conduit Monolith (Relay 3/3)**.
4. **NYX-17** (*Volcanic Basalt & Obsidian World*): Dark cracked basalt flats with glowing magma fissures, extreme thermal surge pools (requires Hull Plating Mk-I+ for safe descent), Pyrite-Obsidian Matrix, and Tidal Forge Vault.
5. **THE SILENT ARCHIVE** (*Precursor Megastructure Orbital Ring*): Unlocked once **3/3 Relays** transmit triangulation beams across the star map. Features precision titanium circuit deck plates, rotating calibration laser sweepers, Archive Pylon Alpha, and **The First Light Core Nexus**.

---

## 7. Discovery System

Sixteen handcrafted scientific discoveries span `SIGNAL`, `MINERAL`, `BIO`, `RELIC`, `FIRST LIGHT RELAY`, and `ARCHIVE` classifications. Every discovery triggers:
- Non-overlapping in-world diagnostic callouts projected cleanly from 3D world space onto the HUD showing mineral, data, fuel, or relay rewards.
- A persistent **Expedition Discovery Log** entry in the top-right console rail (`DISCOVERY LOG`) showing classification badge, cycle timestamp, active expedition perk, and reward breakdown.
- Active permanent telemetry/mechanics perks tracked via `effectsState.js` (scan energy discount, extended scan reach, cargo refine yield, icy traction boost, faster extraction, veil unlock).
- Full tracking inside the **Scientific Discovery Codex (`L`)**.

---

## 8. Resource and Upgrade Systems

### Core Resources (Every Resource Has Real Gameplay Consequence)
- **Fuel:** Consumed by spaceflight thrust and overdrive; replenished via Cygnus-Prime coronal harvesting, supply caches, or field synthesis (`6 Minerals + 22 Energy -> +26 Fuel`).
- **Energy:** Powers interferometer/spectrograph scan pulses (`F`), overdrive thrust, and field fabrication; recharges passively over time.
- **Hull Integrity:** Reduced by asteroid collisions, solar flares, dust squalls, cryo-geysers, spore bursts, magma pools, and Archive lasers; repaired with Minerals (`8 Minerals + 15 Energy -> +28 Hull`).
- **Cargo Capacity:** Caps mineral haul per rover excursion (`40 t` base); returning to orbit refines cargo into permanent Minerals.
- **Minerals & Research Data:** Spent together to unlock subsystem upgrades.

### 7 Subsystem Upgrades (Mk-I to Mk-III)
- **Ion Thruster Core:** `+22%` thrust and `-14%` fuel burn per level.
- **Cryo Propellant Tank:** `+40` maximum Fuel per level.
- **Deep-Range Interferometer:** `+35%` scan radius and `+20%` Data yield per level.
- **Thermal / Cryo Hull Plating:** `+35` maximum Hull and `-24%` hazard damage per level (Mk-I unlocks Nyx-17 descent).
- **Articulated Rover Drive:** `+18%` rover speed and enhanced icy surface traction.
- **Modular Cargo Bay:** `+25 t` surface cargo capacity per level.
- **Deep-Core Extraction Rig:** `+30%` mineral yield and `+38%` faster excavation speed.

---

## 9. Control Guide

| Input | Space Mode | Surface Mode |
|---|---|---|
| `W / A / S / D` or `Arrow Keys` | Vector thrust & heading alignment | Drive rover across terrain |
| `SPACE` | Overdrive burn (faster speed, higher burn) | Emergency brake |
| `G` | Toggle Direct Burn vs. Gravity Drift route mode | - |
| `F` | Active Interferometer Scan Pulse | Surface Spectrograph Pulse |
| `E` | Land on orbited planet / salvage anomaly | Excavate deposit / activate relay / board lander |
| `M` | Toggle Stellar Atlas & Route Planner | Toggle Stellar Atlas |
| `U` | Open Ship & Rover Upgrade Bay | Open Ship & Rover Upgrade Bay |
| `L` | Open Scientific Discovery Codex | Open Scientific Discovery Codex |
| `Mouse Click / Wheel` | Select destination, double-click autopilot, zoom | Interact with HUD controls |
| `ESC` | Pause menu, audio settings, save & restart | Pause menu, audio settings, save & restart |

---

## 10. Visual Design Direction

Built around a restrained **NASA JPL / Deep Space Network mission-control** aesthetic:
- **Palette:** Deep midnight void (`#050811`), graphite instrumentation (`#0c1424`), atmospheric cyan telemetry (`#38bdf8`), Kapton amber highlights (`#f59e0b`), bioluminescent emerald (`#34d399`), and emergency coral (`#f97316`).
- **Perimeter Console Framing:** Persistent resource strip, target telemetry rail, and discovery log frame the outer borders so the playable star system and planetary landscapes dominate the center viewport cleanly at `1280x800` and `1280x720`.
- **Self-Hosted Typography:** Bundled `Inter` and `JetBrains Mono` fonts with tabular numerals.

---

## 11. Technical Architecture

Static zero-build ES module architecture under `game/` (30 authored JS modules + HTML/CSS + vendored `Three.js r170`):
- `game/src/config.js` — Palette tokens, tuning parameters, state constants.
- `game/src/core/` — `random.js` (Mulberry32 PRNG + 2D FBM noise), `saveStorage.js` (`localStorage` serialization), `audioSynth.js` (procedural Web Audio SFX & thrusters).
- `game/src/world/` — `starSystemData.js` (Cygnus-Prime bodies, relays, space anomalies), `discoveryCodex.js` (16 scientific discoveries & perks), `planetaryTerrain.js` (5 procedural biome terrain generators, hazards, POIs).
- `game/src/sim/` — `resourceEconomy.js`, `upgradeShop.js`, `effectsState.js` (cumulative codex perk aggregation, deterministic dust/sparks & discovery banner), `routePlanner.js` (Direct Burn vs. Gravity Drift trade-offs & outer-rim yield multipliers), `spaceFlight.js` (inertial navigation, orbits, coronal harvesting, asteroid field), `orbitalScanner.js` (interferometric scan pulse), `roverPhysics.js` (6-wheel planetary driving, hazards, extraction beam).
- `game/src/render/` — `lightingRig.js` (ACES tone-mapped key/fill/rim + Hemisphere lighting), `hdrBloomPipeline.js` (custom selective bright-pass + Gaussian bloom shader composite with render-stat snapshotting), `cosmosBackdrop3D.js` (seamless galactic nebula dome & 3-layer spectral starfield), `hullTextures.js` (aerospace panel & per-biome micro-bump maps), `planetTextures.js` (512x256 procedural diffuse/bump/roughness/cloud/emissive maps), `vfxManager3D.js` (twin ion ribbon trails, volumetric scan cones, sparks, wheel dust, dual tread tracks), `spaceScene3D.js` (3D star system, orbit rings, triangulation beams), `surfaceScene3D.js` (biome terrain, sky gradient, weather dust/snow/ash, rover tracks).
- `game/src/render/models/` — `shipMeshFactory.js` (`Mk-I` / `Mk-III` geometric spacecraft hull & upgrade pods), `planetBuilder3D.js` (3D planets, cloud decks, terminator-lit atmospheres, rings, Silent Archive Dyson Citadel, anomalies), `roverMeshFactory.js` (articulated rocker-bogie 6-wheel M.A.R.V. rover with soft-Fresnel headlights, cargo canisters, mast-cam, drill arm, antenna), `terrainMesh3D.js` (slope-shaded 3D heightfield, sky monuments, multi-part landmarks, relay altars).
- `game/src/ui/` — `hudConsole.js` (floating corner pods, Discovery Milestone Banner & projected non-overlapping 3D callouts), `tacticalRadar.js` (polar Star Chart & Surface Radar canvas), `modalsView.js` (Atlas, Upgrade Bay, Codex, Pause/Victory drawers).
- `game/src/qa/shotStager.js` — Deterministic `?shot=` staging and `render_game_to_text` telemetry bridge.
- `game/src/main.js` — 60 Hz fixed-timestep simulation loop, WebGL2 render bridge, unified input, and `advanceTime` QA hook.
- `game/vendor/three.module.min.js` — Self-contained Three.js r170 ES module bundle.

---

## 12. Offline Compatibility

- Zero external HTTP/HTTPS requests at runtime.
- Self-hosted `.ttf` fonts in `game/assets/fonts/`.
- Inline `data:,` favicon preventing 404 console errors.
- Procedural Web Audio sound effects and Canvas 2D rendering.
- `localStorage` offline save state.

---

## 13. Asset Licensing Information

All source code, custom 3D procedural meshes, shaders, terrain generation, UI, and Web Audio synthesis are original and MIT-licensed (`LICENSE`). `game/vendor/three.module.min.js` (Three.js r170) is redistributed under the **MIT License**. Bundled fonts (`Inter` and `JetBrains Mono`) are redistributed under the **SIL Open Font License 1.1** (documented in `ASSET_LICENSES.md`). `vendor/makefun-game.ts` is preserved unmodified from the official competition starter kit.

---

## 14. QA Results

Verified via automated headless Chromium (`1280x720`, `1280x800`, and `1920x1080`) with external network blocking active:
- **0** console errors, **0** uncaught page errors, **0** HTTP >= 400 or failed local requests, **0** external network attempts.
- Verified end-to-end: title launch, inertial thrust & fuel burn, space pulse scanning, autopilot navigation to Helios-4 orbit, planetary descent, rover driving & excavation, cargo refining on ascent, upgrade purchasing, `localStorage` persistence across browser reload, multi-relay progression, and non-overlapping HUD bounds.

---

## 15. Screenshot Descriptions

1. `screenshots/01-space-exploration.jpg` — Panoramic view of the Cygnus-Prime star system showing `CYGNUS-PRIME`, `HELIOS-4` (with active relay triangulation beam), ringed `VESPER-9`, `AURELIA`, deep-space beacons, `USV AURELION` emitting an active scan wave with route cost preview, top resource gauges, and live Discovery Log.
2. `screenshots/02-planetary-surface.jpg` — `M.A.R.V. PATHFINDER` exploring the fractured cryogenic glacier surface of `VESPER-9` with `LZ-ALPHA LANDER`, volumetric headlights, glowing `Cryo-Silicate Ridge` crystal cluster, spectrograph scan pulse, and surface telemetry HUD.
3. `screenshots/03-scientific-discovery.jpg` — Scientific discovery on `HELIOS-4` as `M.A.R.V. PATHFINDER` awakens the `Solar Harmonic Obelisk` (First Light Relay 1/3), displaying in-world reward telemetry (`+13 MIN · +56 DATA · +10 FUEL`) and the updated Discovery Log.
4. `screenshots/04-expedition-progression.jpg` — Late-expedition progression showing all `3/3` First Light Triangulation Beams converging onto the newly unlocked `THE SILENT ARCHIVE` megastructure ring as the fully upgraded (`Mk-2`) `USV AURELION` performs an overdrive approach.
