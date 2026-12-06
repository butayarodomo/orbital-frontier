// Deterministic ?shot= staging running real simulation ticks for authentic multi-scene captures & text snapshot.

import { MODE_SPACE, MODE_SURFACE, SIM_STEP } from '../config.js';
import { recordDiscovery } from '../world/discoveryCodex.js';
import { createPlanetSurface } from '../world/planetaryTerrain.js';
import { triggerSpaceScan, stepSpaceScan } from '../sim/orbitalScanner.js';
import { completeNodeExtraction, stepSurface, triggerSurfaceScan } from '../sim/roverPhysics.js';
import { syncEconomyFromUpgrades } from '../sim/upgradeShop.js';

export function stageShotScene(shotName, ctx) {
  const { spaceWorld, econ, upgrades, log, fx, setMode, setSurface } = ctx;
  spaceWorld.resetPositions();
  fx.clearAll();

  if (shotName === 'space') {
    // 01 — Deep Space Exploration: Tilted 3D Cygnus-Prime system, USV Aurelion firing engines & interferometer pulse toward ringed Vesper-9
    setMode(MODE_SPACE);
    setSurface(null);
    upgrades.thruster = 1;
    upgrades.scanner = 1;
    upgrades.fuelTank = 1;
    syncEconomyFromUpgrades(econ, upgrades);
    econ.fuel = 96;
    econ.energy = 82;
    econ.hull = 94;
    econ.minerals = 26;
    econ.data = 68;
    econ.cycles = 4.6;
    econ.relayLocks['helios-4'] = true;

    const helios = spaceWorld.state.planets.find((p) => p.id === 'helios-4');
    const vesper = spaceWorld.state.planets.find((p) => p.id === 'vesper-9');
    const aurelia = spaceWorld.state.planets.find((p) => p.id === 'aurelia');
    helios.angle = -0.35;
    helios.x = Math.cos(helios.angle) * helios.orbitRadius;
    helios.y = Math.sin(helios.angle) * helios.orbitRadius;
    vesper.angle = 0.36;
    vesper.x = Math.cos(vesper.angle) * vesper.orbitRadius;
    vesper.y = Math.sin(vesper.angle) * vesper.orbitRadius;
    aurelia.angle = -0.62;
    aurelia.x = Math.cos(aurelia.angle) * aurelia.orbitRadius;
    aurelia.y = Math.sin(aurelia.angle) * aurelia.orbitRadius;

    helios.visited = true;
    helios.scanned = true;
    helios.collectedSites = 4;
    vesper.scanned = true;
    spaceWorld.state.selectedId = 'vesper-9';
    spaceWorld.state.zoom = 0.59;
    spaceWorld.state.cameraYaw = -0.52;
    spaceWorld.state.cameraPitch = 0.62;

    recordDiscovery(log, 'space-probe-k01', 1.2);
    recordDiscovery(log, 'helios-fulgurite', 2.8);
    recordDiscovery(log, 'helios-obelisk', 4.1);

    const sx = 520;
    const sy = 55;
    spaceWorld.state.ship.x = sx;
    spaceWorld.state.ship.y = sy;
    const ang = Math.atan2(vesper.y - sy, vesper.x - sx);
    spaceWorld.state.ship.heading = ang;
    spaceWorld.state.ship.vx = Math.cos(ang) * 145;
    spaceWorld.state.ship.vy = Math.sin(ang) * 145;

    triggerSpaceScan(spaceWorld, econ, upgrades, log, fx);
    for (let i = 0; i < 16; i += 1) {
      spaceWorld.stepSpace(SIM_STEP, { x: Math.cos(ang), y: Math.sin(ang) }, false, econ, upgrades, fx, {}, log);
      stepSpaceScan(spaceWorld, econ, upgrades, log, fx, SIM_STEP);
      fx.step(SIM_STEP);
    }
    fx.callouts.length = 0;
    spaceWorld.state.cameraX = 590;
    spaceWorld.state.cameraY = -65;
    fx.spawnCallout(sx, sy - 42, 'INTERFEROMETER PULSE', '#38bdf8', 'RANGE 598 Gm · ACTIVE', 2.4, 16);
    fx.spawnCallout(vesper.x, vesper.y - 68, 'RELAY 2/3 TARGET', '#fbbf24', 'CRYO-OCEANIC SUPER-EARTH', 2.8, 22);
  } else if (shotName === 'surface') {
    // 02 — Planetary Surface: Articulated 6-wheel M.A.R.V. Pathfinder driving across sculpted 3D Vesper-9 ice ridges near crystals & LZ Lander
    const vesper = spaceWorld.state.planets.find((p) => p.id === 'vesper-9');
    vesper.scanned = true;
    vesper.visited = true;
    upgrades.thruster = 1;
    upgrades.roverDrive = 1;
    upgrades.cargoBay = 1;
    syncEconomyFromUpgrades(econ, upgrades);
    econ.fuel = 72;
    econ.energy = 86;
    econ.hull = 92;
    econ.minerals = 34;
    econ.data = 88;
    econ.cargo = 16;
    econ.cycles = 7.4;
    econ.relayLocks['helios-4'] = true;

    recordDiscovery(log, 'helios-obelisk', 4.1);
    recordDiscovery(log, 'vesper-methane-core', 6.8);

    const surface = createPlanetSurface(vesper);
    setSurface(surface);
    setMode(MODE_SURFACE);
    surface.nodes[2].collected = true;
    surface.nodes[0].pinged = true;
    surface.obstacles = surface.obstacles.filter((o) => Math.hypot(o.x - 580, o.y - 890) > 150);
    surface.rover.x = 505;
    surface.rover.y = 910;
    surface.rover.heading = -0.24;
    surface.rover.nearNodeId = surface.nodes[0].id;

    for (let i = 0; i < 20; i += 1) {
      stepSurface(surface, SIM_STEP, { x: 0.94, y: -0.25 }, false, false, econ, upgrades, log, fx);
      fx.step(SIM_STEP);
    }
    triggerSurfaceScan(surface, econ, upgrades, fx, log);
    for (let i = 0; i < 12; i += 1) {
      stepSurface(surface, SIM_STEP, { x: 0.45, y: -0.1 }, false, false, econ, upgrades, log, fx);
      fx.step(SIM_STEP);
    }
  } else if (shotName === 'discovery') {
    // 03 — Scientific Discovery: M.A.R.V. Pathfinder calibrating Solar Harmonic Obelisk on Helios-4 canyons with active laser & skyward beam
    const helios = spaceWorld.state.planets.find((p) => p.id === 'helios-4');
    helios.scanned = true;
    helios.visited = true;
    upgrades.scanner = 2;
    upgrades.drillRig = 1;
    upgrades.hull = 1;
    syncEconomyFromUpgrades(econ, upgrades);
    econ.fuel = 89;
    econ.energy = 74;
    econ.hull = 128;
    econ.minerals = 32;
    econ.data = 74;
    econ.cargo = 14;
    econ.cycles = 5.3;

    recordDiscovery(log, 'space-probe-k01', 1.4);
    recordDiscovery(log, 'helios-fulgurite', 3.6);

    const surface = createPlanetSurface(helios);
    setSurface(surface);
    setMode(MODE_SURFACE);
    const relayNode = surface.nodes.find((n) => n.isRelay);
    surface.obstacles = surface.obstacles.filter((o) => Math.hypot(o.x - relayNode.x, o.y - relayNode.y) > 165);
    surface.rover.x = relayNode.x - 102;
    surface.rover.y = relayNode.y + 44;
    surface.rover.heading = Math.atan2(relayNode.y - surface.rover.y, relayNode.x - surface.rover.x);
    surface.rover.nearNodeId = relayNode.id;

    for (let i = 0; i < 12; i += 1) {
      stepSurface(surface, SIM_STEP, { x: 0, y: 0 }, false, true, econ, upgrades, log, fx);
      fx.step(SIM_STEP);
    }
    fx.callouts.length = 0;
    completeNodeExtraction(surface, relayNode, econ, upgrades, log, fx);
    surface.rover.extractingId = relayNode.id;
    for (let i = 0; i < 6; i += 1) fx.step(SIM_STEP);
  } else if (shotName === 'progression') {
    // 04 — Progression: 3/3 Gold Relay Triangulation Beams converging on The Silent Archive Dyson Ring as Mk-II USV Aurelion approaches in Overdrive
    setMode(MODE_SPACE);
    setSurface(null);
    upgrades.thruster = 2;
    upgrades.fuelTank = 2;
    upgrades.scanner = 2;
    upgrades.hull = 2;
    upgrades.roverDrive = 2;
    upgrades.cargoBay = 2;
    upgrades.drillRig = 2;
    syncEconomyFromUpgrades(econ, upgrades);
    econ.fuel = 158;
    econ.energy = 100;
    econ.hull = 162;
    econ.minerals = 64;
    econ.data = 195;
    econ.cycles = 14.8;
    econ.relayLocks['helios-4'] = true;
    econ.relayLocks['vesper-9'] = true;
    econ.relayLocks.aurelia = true;

    const archive = spaceWorld.state.planets.find((p) => p.id === 'silent-archive');
    archive.angle = 0.05;
    archive.x = Math.cos(archive.angle) * archive.orbitRadius;
    archive.y = Math.sin(archive.angle) * archive.orbitRadius;

    for (const p of spaceWorld.state.planets) {
      p.scanned = true;
      if (p.id !== 'silent-archive') {
        p.visited = true;
        p.collectedSites = p.totalSites - 1;
      }
    }
    spaceWorld.state.selectedId = 'silent-archive';
    spaceWorld.state.zoom = 1.12;
    spaceWorld.state.cameraYaw = 0.68;
    spaceWorld.state.cameraPitch = 0.44;

    spaceWorld.state.ship.x = archive.x - 245;
    spaceWorld.state.ship.y = archive.y + 110;
    const ang = Math.atan2(archive.y - spaceWorld.state.ship.y, archive.x - spaceWorld.state.ship.x);
    spaceWorld.state.ship.heading = ang;
    spaceWorld.state.ship.vx = Math.cos(ang) * 165;
    spaceWorld.state.ship.vy = Math.sin(ang) * 165;

    recordDiscovery(log, 'helios-obelisk', 4.1);
    recordDiscovery(log, 'vesper-relay-dome', 8.3);
    recordDiscovery(log, 'aurelia-conduit', 12.1);
    recordDiscovery(log, 'nyx-core-crystal', 13.7);

    triggerSpaceScan(spaceWorld, econ, upgrades, log, fx);
    for (let i = 0; i < 16; i += 1) {
      spaceWorld.stepSpace(SIM_STEP, { x: Math.cos(ang), y: Math.sin(ang) }, true, econ, upgrades, fx, {}, log);
      stepSpaceScan(spaceWorld, econ, upgrades, log, fx, SIM_STEP);
      fx.step(SIM_STEP);
    }
    fx.callouts.length = 0;
    spaceWorld.state.cameraX = archive.x - 108;
    spaceWorld.state.cameraY = archive.y + 42;
    fx.spawnCallout(archive.x, archive.y - 88, 'ARCHIVE VEIL BROKEN · 3/3 RELAYS', '#fbbf24', 'MK-II CRUISER ON APPROACH', 3.0, 28);
  }
}

export function buildTextSnapshot(ctx) {
  const { mode, econ, upgrades, log, spaceWorld, currentSurface } = ctx;
  const base = {
    coordinateSystem: 'origin=(0,0) center in space; origin=(0,0) top-left on surface; 3D Y-up',
    mode,
    resources: {
      fuel: Math.round(econ.fuel),
      maxFuel: econ.maxFuel,
      energy: Math.round(econ.energy),
      hull: Math.round(econ.hull),
      cargo: Math.round(econ.cargo),
      maxCargo: econ.maxCargo,
      minerals: Math.round(econ.minerals),
      data: Math.round(econ.data),
      cycles: Number(econ.cycles.toFixed(1)),
      relayLocks: econ.relayLocks,
      archiveRestored: econ.archiveRestored,
      slingshotCharges: econ.slingshotCharges,
    },
    perks: [...log.perks],
    upgrades,
    discoveriesCount: log.entries.length,
    latestDiscovery: log.entries[0]?.title ?? null,
  };

  if (mode === MODE_SURFACE && currentSurface) {
    base.surface = {
      planetId: currentSurface.planetId,
      rover: {
        x: Math.round(currentSurface.rover.x),
        y: Math.round(currentSurface.rover.y),
        height: Number(currentSurface.rover.height.toFixed(2)),
        speed: Math.round(currentSurface.rover.speed),
        nearNodeId: currentSurface.rover.nearNodeId,
        nearLander: currentSurface.rover.nearLander,
      },
      lander: currentSurface.lander,
      remainingNodes: currentSurface.nodes
        .filter((n) => !n.collected)
        .map((n) => ({ id: n.id, name: n.name, x: n.x, y: n.y, isRelay: n.isRelay, isNexus: n.isNexus })),
    };
  } else {
    base.space = {
      ship: {
        x: Math.round(spaceWorld.state.ship.x),
        y: Math.round(spaceWorld.state.ship.y),
        vx: Math.round(spaceWorld.state.ship.vx),
        vy: Math.round(spaceWorld.state.ship.vy),
        orbitCandidateId: spaceWorld.state.ship.orbitCandidateId,
        nearestAnomalyId: spaceWorld.state.ship.nearestAnomalyId,
      },
      selectedId: spaceWorld.state.selectedId,
      planets: spaceWorld.state.planets.map((p) => ({
        id: p.id,
        x: Math.round(p.x),
        y: Math.round(p.y),
        scanned: p.scanned,
        visited: p.visited,
        collectedSites: p.collectedSites,
      })),
    };
  }
  return JSON.stringify(base);
}
