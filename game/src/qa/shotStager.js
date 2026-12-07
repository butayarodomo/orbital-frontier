// Deterministic ?shot= staging running real simulation ticks for authentic multi-scene captures & text snapshot.

import { MODE_SPACE, MODE_SURFACE, SIM_STEP } from '../config.js';
import { recordDiscovery } from '../world/discoveryCodex.js';
import { createPlanetSurface } from '../world/planetaryTerrain.js';
import { triggerSpaceScan, stepSpaceScan } from '../sim/orbitalScanner.js';
import { completeNodeExtraction, stepSurface, triggerSurfaceScan } from '../sim/roverPhysics.js';
import { ROUTE_MODE_BURN, ROUTE_MODE_DRIFT } from '../sim/routePlanner.js';
import { syncEconomyFromUpgrades } from '../sim/upgradeShop.js';

export function stageShotScene(shotName, ctx) {
  const { spaceWorld, econ, upgrades, log, fx, setMode, setSurface } = ctx;
  spaceWorld.resetPositions();
  fx.clearAll();

  if (shotName === 'space') {
    // 01 — HERO COVER: Close orbital 3D vista of ringed Vesper-9, Cygnus-Prime, Helios-4, & USV Aurelion scanning in Drift route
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
    helios.angle = -0.34;
    helios.x = Math.cos(helios.angle) * helios.orbitRadius;
    helios.y = Math.sin(helios.angle) * helios.orbitRadius;
    vesper.angle = 0.24;
    vesper.x = Math.cos(vesper.angle) * vesper.orbitRadius;
    vesper.y = Math.sin(vesper.angle) * vesper.orbitRadius;
    aurelia.angle = -0.58;
    aurelia.x = Math.cos(aurelia.angle) * aurelia.orbitRadius;
    aurelia.y = Math.sin(aurelia.angle) * aurelia.orbitRadius;

    helios.visited = true;
    helios.scanned = true;
    helios.collectedSites = 4;
    vesper.scanned = false;
    spaceWorld.state.selectedId = 'vesper-9';
    spaceWorld.state.routeMode = ROUTE_MODE_DRIFT;
    spaceWorld.state.zoom = 0.94;
    spaceWorld.state.cameraYaw = 0.82;
    spaceWorld.state.cameraPitch = 0.44;

    recordDiscovery(log, 'space-probe-k01', 1.2);
    recordDiscovery(log, 'helios-fulgurite', 2.8);
    recordDiscovery(log, 'helios-obelisk', 4.1);

    // Position ship sweeping diagonally toward ringed Vesper-9 so ship + scan cone + Vesper-9 + Cygnus-Prime compose cleanly
    const sx = vesper.x - 290;
    const sy = vesper.y - 165;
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
    spaceWorld.state.cameraX = (sx + vesper.x) * 0.5 - 35;
    spaceWorld.state.cameraY = (sy + vesper.y) * 0.5 + 12;
    fx.spawnCallout(sx - 55, sy - 65, 'INTERFEROMETER SCAN', '#38bdf8', 'RANGE 598 Gm · ACTIVE', 2.4, 18);
  } else if (shotName === 'surface') {
    // 02 — Planetary Surface: Articulated 6-wheel M.A.R.V. on Vesper-9 ice ridge beneath ringed gas giant sky monument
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
    econ.cargo = 22;
    econ.cycles = 7.4;
    econ.relayLocks['helios-4'] = true;

    recordDiscovery(log, 'helios-obelisk', 4.1);
    recordDiscovery(log, 'vesper-methane-core', 6.8);

    const surface = createPlanetSurface(vesper);
    setSurface(surface);
    setMode(MODE_SURFACE);
    surface.lander.x = 585;
    surface.lander.y = 775;
    surface.nodes[2].collected = true;
    surface.nodes[0].pinged = true;
    surface.obstacles = surface.obstacles.filter((o) => Math.hypot(o.x - 550, o.y - 910) > 155 && Math.hypot(o.x - 585, o.y - 775) > 120);
    surface.rover.x = 530;
    surface.rover.y = 925;
    surface.rover.heading = -0.22;
    surface.rover.nearNodeId = surface.nodes[0].id;
    surface.cameraYaw = -0.18;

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
    // 03 — Discovery Moment: M.A.R.V. excavating Solar Harmonic Obelisk on Helios-4 canyon with Milestone Banner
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
    econ.cargo = 18;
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
    surface.cameraYaw = -0.06;

    for (let i = 0; i < 12; i += 1) {
      stepSurface(surface, SIM_STEP, { x: 0, y: 0 }, false, true, econ, upgrades, log, fx);
      fx.step(SIM_STEP);
    }
    fx.callouts.length = 0;
    completeNodeExtraction(surface, relayNode, econ, upgrades, log, fx);
    surface.rover.extractingId = relayNode.id;
    for (let i = 0; i < 6; i += 1) fx.step(SIM_STEP);
  } else if (shotName === 'progression') {
    // 04 — Progression: 3/3 Relays converging on The Silent Archive Citadel as Mk-III USV Aurelion approaches in Overdrive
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
    spaceWorld.state.routeMode = ROUTE_MODE_BURN;
    spaceWorld.state.zoom = 1.06;
    spaceWorld.state.cameraYaw = 0.72;
    spaceWorld.state.cameraPitch = 0.42;

    spaceWorld.state.ship.x = archive.x - 325;
    spaceWorld.state.ship.y = archive.y + 145;
    const ang = Math.atan2(archive.y - spaceWorld.state.ship.y, archive.x - spaceWorld.state.ship.x);
    spaceWorld.state.ship.heading = ang;
    spaceWorld.state.ship.vx = Math.cos(ang) * 165;
    spaceWorld.state.ship.vy = Math.sin(ang) * 165;

    recordDiscovery(log, 'helios-obelisk', 4.1);
    recordDiscovery(log, 'vesper-relay-dome', 8.3);
    const conduitEntry = recordDiscovery(log, 'aurelia-conduit', 12.1);
    recordDiscovery(log, 'nyx-core-crystal', 13.7);

    triggerSpaceScan(spaceWorld, econ, upgrades, log, fx);
    for (let i = 0; i < 16; i += 1) {
      spaceWorld.stepSpace(SIM_STEP, { x: Math.cos(ang), y: Math.sin(ang) }, true, econ, upgrades, fx, {}, log);
      stepSpaceScan(spaceWorld, econ, upgrades, log, fx, SIM_STEP);
      fx.step(SIM_STEP);
    }
    fx.callouts.length = 0;
    spaceWorld.state.cameraX = archive.x - 140;
    spaceWorld.state.cameraY = archive.y + 52;
    fx.triggerDiscoveryBanner(conduitEntry, '3/3 RELAYS CONVERGED · ARCHIVE VEIL UNLOCKED');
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
    routeMode: spaceWorld.state.routeMode,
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
