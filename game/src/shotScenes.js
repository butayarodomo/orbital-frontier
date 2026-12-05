// Deterministic ?shot= staging scenes running real game simulation for verification screenshots.

import { MODE_SPACE, MODE_SURFACE, SIM_STEP } from './config.js';
import { recordDiscovery } from './discoveryCodex.js';
import { triggerSpaceScan, stepSpaceScan } from './orbitalScanner.js';
import { createPlanetSurface } from './planetaryTerrain.js';
import { triggerSurfaceScan, stepSurface, completeNodeExtraction } from './roverPhysics.js';
import { syncEconomyFromUpgrades } from './upgradeShop.js';

export function stageShotScene(shotName, ctx) {
  const { spaceWorld, econ, upgrades, log, fx, setMode, setSurface } = ctx;
  spaceWorld.resetPositions();
  fx.clearAll();

  if (shotName === 'space') {
    // 01 — Deep Space Exploration: Panoramic Cygnus-Prime star system showing Star, Helios-4, Vesper-9, Aurelia, USV Aurelion & scan pulse
    setMode(MODE_SPACE);
    setSurface(null);
    upgrades.thruster = 1;
    upgrades.scanner = 1;
    syncEconomyFromUpgrades(econ, upgrades);
    econ.fuel = 84;
    econ.energy = 78;
    econ.hull = 94;
    econ.minerals = 26;
    econ.data = 68;
    econ.cycles = 4.6;
    econ.relayLocks['helios-4'] = true;

    const helios = spaceWorld.state.planets.find((p) => p.id === 'helios-4');
    const vesper = spaceWorld.state.planets.find((p) => p.id === 'vesper-9');
    const aurelia = spaceWorld.state.planets.find((p) => p.id === 'aurelia');
    // Place inner-mid worlds along a dramatic sweeping diagonal across the star system
    helios.angle = -0.35;
    helios.x = Math.cos(helios.angle) * helios.orbitRadius;
    helios.y = Math.sin(helios.angle) * helios.orbitRadius;
    vesper.angle = 0.28;
    vesper.x = Math.cos(vesper.angle) * vesper.orbitRadius;
    vesper.y = Math.sin(vesper.angle) * vesper.orbitRadius;
    aurelia.angle = -0.34;
    aurelia.x = Math.cos(aurelia.angle) * aurelia.orbitRadius;
    aurelia.y = Math.sin(aurelia.angle) * aurelia.orbitRadius;

    helios.visited = true;
    helios.scanned = true;
    helios.collectedSites = 4;
    vesper.scanned = true;
    spaceWorld.state.selectedId = 'vesper-9';
    spaceWorld.state.zoom = 0.56;

    recordDiscovery(log, 'space-probe-k01', 1.2);
    recordDiscovery(log, 'helios-fulgurite', 2.8);
    recordDiscovery(log, 'helios-obelisk', 4.1);

    const sx = 540;
    const sy = 55;
    spaceWorld.state.ship.x = sx;
    spaceWorld.state.ship.y = sy;
    const dx = vesper.x - sx;
    const dy = vesper.y - sy;
    const ang = Math.atan2(dy, dx);
    spaceWorld.state.ship.heading = ang;
    spaceWorld.state.ship.vx = Math.cos(ang) * 140;
    spaceWorld.state.ship.vy = Math.sin(ang) * 140;

    triggerSpaceScan(spaceWorld, econ, upgrades, log, fx);
    for (let i = 0; i < 14; i += 1) {
      spaceWorld.stepSpace(SIM_STEP, { x: Math.cos(ang), y: Math.sin(ang) }, false, econ, upgrades, fx);
      stepSpaceScan(spaceWorld, econ, upgrades, log, fx, SIM_STEP);
      fx.step(SIM_STEP);
    }
    // Frame Cygnus-Prime star + Helios-4 + USV Aurelion + Vesper-9 + Aurelia cleanly in center
    spaceWorld.state.cameraX = 580;
    spaceWorld.state.cameraY = 0;
    fx.spawnCallout(vesper.x, vesper.y - 88, 'SIGNAL HARMONIC DETECTED', '#7dd3fc', 'RELAY 2/3 TARGET', 2.6);
  } else if (shotName === 'surface') {
    // 02 — Planetary Surface: Rover exploring Vesper-9 icy glaciers near cryo-vents and crystals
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
    // Clear any obstacle overlapping rover/node sightline and place rover cleanly on open ice shelf
    surface.obstacles = surface.obstacles.filter((o) => Math.hypot(o.x - 660, o.y - 840) > 130);
    surface.rover.x = 610;
    surface.rover.y = 895;
    surface.rover.heading = -0.22;
    surface.rover.nearNodeId = surface.nodes[0].id;

    for (let i = 0; i < 18; i += 1) {
      stepSurface(surface, SIM_STEP, { x: 0.9, y: -0.22 }, false, false, econ, upgrades, log, fx);
      fx.step(SIM_STEP);
    }
    triggerSurfaceScan(surface, econ, upgrades, fx);
    for (let i = 0; i < 12; i += 1) {
      stepSurface(surface, SIM_STEP, { x: 0, y: 0 }, false, false, econ, upgrades, log, fx);
      fx.step(SIM_STEP);
    }
  } else if (shotName === 'discovery') {
    // 03 — Scientific Discovery: Rover calibrating ancient Solar Harmonic Obelisk on Helios-4 with glowing monument & clear callouts
    const helios = spaceWorld.state.planets.find((p) => p.id === 'helios-4');
    helios.scanned = true;
    helios.visited = true;
    upgrades.scanner = 2;
    upgrades.drillRig = 1;
    syncEconomyFromUpgrades(econ, upgrades);
    econ.fuel = 79;
    econ.energy = 68;
    econ.hull = 96;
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
    surface.obstacles = surface.obstacles.filter((o) => Math.hypot(o.x - relayNode.x, o.y - relayNode.y) > 150);
    surface.rover.x = relayNode.x - 145;
    surface.rover.y = relayNode.y + 42;
    surface.rover.heading = -0.28;
    surface.rover.nearNodeId = relayNode.id;

    triggerSurfaceScan(surface, econ, upgrades, fx);
    for (let i = 0; i < 10; i += 1) {
      stepSurface(surface, SIM_STEP, { x: 0, y: 0 }, false, false, econ, upgrades, log, fx);
      fx.step(SIM_STEP);
    }
    completeNodeExtraction(surface, relayNode, econ, upgrades, log, fx);
    for (let i = 0; i < 4; i += 1) fx.step(SIM_STEP);
  } else if (shotName === 'progression') {
    // 04 — Expedition Progression: 3/3 Relays Locked, triangulation beams converging on unlocked Silent Archive, upgraded USV Aurelion Mk-II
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

    for (const p of spaceWorld.state.planets) {
      p.scanned = true;
      if (p.id !== 'silent-archive') {
        p.visited = true;
        p.collectedSites = p.totalSites - 1;
      }
    }
    spaceWorld.state.selectedId = 'silent-archive';
    spaceWorld.state.zoom = 0.72;
    const archive = spaceWorld.state.planets.find((p) => p.id === 'silent-archive');
    spaceWorld.state.ship.x = archive.x - 245;
    spaceWorld.state.ship.y = archive.y + 110;
    spaceWorld.state.ship.heading = Math.atan2(archive.y - spaceWorld.state.ship.y, archive.x - spaceWorld.state.ship.x);
    spaceWorld.state.ship.vx = Math.cos(spaceWorld.state.ship.heading) * 115;
    spaceWorld.state.ship.vy = Math.sin(spaceWorld.state.ship.heading) * 115;

    recordDiscovery(log, 'helios-obelisk', 4.1);
    recordDiscovery(log, 'vesper-relay-dome', 8.3);
    recordDiscovery(log, 'aurelia-conduit', 12.1);
    recordDiscovery(log, 'nyx-core-crystal', 13.7);

    triggerSpaceScan(spaceWorld, econ, upgrades, log, fx);
    for (let i = 0; i < 16; i += 1) {
      spaceWorld.stepSpace(SIM_STEP, { x: Math.cos(spaceWorld.state.ship.heading), y: Math.sin(spaceWorld.state.ship.heading) }, true, econ, upgrades, fx);
      stepSpaceScan(spaceWorld, econ, upgrades, log, fx, SIM_STEP);
      fx.step(SIM_STEP);
    }
    spaceWorld.state.cameraX = archive.x - 105;
    spaceWorld.state.cameraY = archive.y + 35;
    fx.spawnCallout(archive.x, archive.y - 118, 'ARCHIVE VEIL BROKEN · 3/3 RELAYS', '#fbbf24', 'ALL MK-II UPGRADES ONLINE', 3.0);
  }
}

export function buildTextSnapshot(ctx) {
  const { mode, econ, upgrades, log, spaceWorld, currentSurface } = ctx;
  const base = {
    coordinateSystem: 'origin=(0,0) center in space; origin=(0,0) top-left on surface; +x right, +y down',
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
    },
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
