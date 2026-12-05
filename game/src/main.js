// Main game controller: fixed-timestep 60Hz loop, unified keyboard+mouse input, mode transitions, audio & persistence.

import { MODE_SPACE, MODE_SURFACE, MODE_TITLE, MODE_VICTORY, SIM_STEP } from './config.js';
import { createSeededRng } from './random.js';
import { createEconomyState, countRelayLocks, emergencyPatchHull, refineCargoToShip, synthesizeFieldFuel } from './resourceEconomy.js';
import { createUpgradesState, purchaseUpgrade, syncEconomyFromUpgrades } from './upgradeShop.js';
import { createDiscoveryLog, recordDiscovery } from './discoveryCodex.js';
import { createEffectsSystem } from './particlesFx.js';
import { createSpaceWorld } from './spaceFlight.js';
import { triggerSpaceScan, stepSpaceScan } from './orbitalScanner.js';
import { createSpaceRenderer } from './spaceRenderer.js';
import { createPlanetSurface } from './planetaryTerrain.js';
import { stepSurface, triggerSurfaceScan } from './roverPhysics.js';
import { createSurfaceRenderer } from './surfaceRenderer.js';
import { createAudioSynth } from './audioSynth.js';
import { createHudConsole } from './hudConsole.js';
import { clearSavedExpedition, hasSavedExpedition, loadExpeditionState, saveExpeditionState } from './saveStorage.js';
import { buildTextSnapshot, stageShotScene } from './shotScenes.js';

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '1', 10);
const worldSeed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('viewport');
const ctx = canvas.getContext('2d');

let mode = MODE_TITLE;
let econ = createEconomyState();
let upgrades = createUpgradesState();
let log = createDiscoveryLog();
let fx = createEffectsSystem();
let spaceWorld = createSpaceWorld(createSeededRng(worldSeed));
let surfaceCache = new Map();
let currentSurface = null;
let saveStatusText = 'AUTO-SAVE READY';
let activeExtractNodeId = null;

const spaceRenderer = createSpaceRenderer();
const surfaceRenderer = createSurfaceRenderer();
const audio = createAudioSynth();

const keys = new Set();
let pendingInteract = false;
let pendingScan = false;

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(320, Math.round(window.innerWidth * dpr));
  const h = Math.max(240, Math.round(window.innerHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

function serializeGame() {
  const surfaces = {};
  for (const [pid, surf] of surfaceCache.entries()) {
    surfaces[pid] = {
      collectedIds: surf.nodes.filter((n) => n.collected).map((n) => n.id),
      pingedIds: surf.nodes.filter((n) => n.pinged).map((n) => n.id),
      roverX: surf.rover.x,
      roverY: surf.rover.y,
    };
  }
  return {
    version: 1,
    mode: mode === MODE_SURFACE ? MODE_SURFACE : MODE_SPACE,
    currentPlanetId: currentSurface?.planetId ?? null,
    econ,
    upgrades,
    discoveredIds: [...log.discoveredIds],
    logEntries: log.entries,
    spaceShip: {
      x: spaceWorld.state.ship.x,
      y: spaceWorld.state.ship.y,
      vx: spaceWorld.state.ship.vx,
      vy: spaceWorld.state.ship.vy,
      heading: spaceWorld.state.ship.heading,
      selectedId: spaceWorld.state.selectedId,
      time: spaceWorld.state.time,
    },
    planetMeta: spaceWorld.state.planets.map((p) => ({
      id: p.id,
      angle: p.angle,
      scanned: p.scanned,
      visited: p.visited,
      collectedSites: p.collectedSites,
    })),
    anomaliesMeta: spaceWorld.state.anomalies.map((a) => ({
      id: a.id,
      angle: a.angle,
      scanned: a.scanned,
      salvaged: a.salvaged,
    })),
    surfaces,
  };
}

function persistNow(label = 'SAVED') {
  if (mode === MODE_TITLE) return;
  const ok = saveExpeditionState(serializeGame());
  saveStatusText = ok ? label : 'STORAGE OFF';
}

function restoreFromSave() {
  const data = loadExpeditionState();
  if (!data) return false;

  econ = { ...createEconomyState(), ...data.econ };
  upgrades = { ...createUpgradesState(), ...data.upgrades };
  syncEconomyFromUpgrades(econ, upgrades);
  log = createDiscoveryLog();
  log.entries = Array.isArray(data.logEntries) ? data.logEntries : [];
  log.discoveredIds = new Set(Array.isArray(data.discoveredIds) ? data.discoveredIds : []);
  fx.clearAll();
  surfaceCache = new Map();

  spaceWorld = createSpaceWorld(createSeededRng(worldSeed));
  if (data.spaceShip) {
    spaceWorld.state.ship.x = data.spaceShip.x ?? 340;
    spaceWorld.state.ship.y = data.spaceShip.y ?? -175;
    spaceWorld.state.ship.vx = data.spaceShip.vx ?? 0;
    spaceWorld.state.ship.vy = data.spaceShip.vy ?? 0;
    spaceWorld.state.ship.heading = data.spaceShip.heading ?? 0;
    spaceWorld.state.selectedId = data.spaceShip.selectedId ?? 'helios-4';
    spaceWorld.state.time = data.spaceShip.time ?? 0;
    spaceWorld.state.cameraX = spaceWorld.state.ship.x;
    spaceWorld.state.cameraY = spaceWorld.state.ship.y;
  }

  for (const pm of data.planetMeta ?? []) {
    const p = spaceWorld.state.planets.find((item) => item.id === pm.id);
    if (!p) continue;
    p.angle = pm.angle ?? p.angle;
    p.x = Math.cos(p.angle) * p.orbitRadius;
    p.y = Math.sin(p.angle) * p.orbitRadius;
    p.scanned = Boolean(pm.scanned);
    p.visited = Boolean(pm.visited);
    p.collectedSites = pm.collectedSites ?? 0;
  }
  for (const am of data.anomaliesMeta ?? []) {
    const a = spaceWorld.state.anomalies.find((item) => item.id === am.id);
    if (!a) continue;
    a.angle = am.angle ?? a.angle;
    a.x = Math.cos(a.angle) * a.orbitRadius;
    a.y = Math.sin(a.angle) * a.orbitRadius;
    a.scanned = Boolean(am.scanned);
    a.salvaged = Boolean(am.salvaged);
  }
  for (const [pid, savedSurf] of Object.entries(data.surfaces ?? {})) {
    const def = spaceWorld.state.planets.find((p) => p.id === pid);
    if (!def) continue;
    const surf = createPlanetSurface(def);
    const colSet = new Set(savedSurf.collectedIds ?? []);
    const pingSet = new Set(savedSurf.pingedIds ?? []);
    for (const node of surf.nodes) {
      if (colSet.has(node.id)) {
        node.collected = true;
        node.extractProgress = 1;
      }
      if (pingSet.has(node.id)) node.pinged = true;
    }
    if (typeof savedSurf.roverX === 'number') surf.rover.x = savedSurf.roverX;
    if (typeof savedSurf.roverY === 'number') surf.rover.y = savedSurf.roverY;
    surfaceCache.set(pid, surf);
  }

  if (data.mode === MODE_SURFACE && data.currentPlanetId && surfaceCache.has(data.currentPlanetId)) {
    currentSurface = surfaceCache.get(data.currentPlanetId);
    mode = MODE_SURFACE;
  } else {
    currentSurface = null;
    mode = MODE_SPACE;
  }
  audio.setModeAmbience(mode === MODE_SURFACE ? 'surface' : 'space');
  saveStatusText = 'EXPEDITION LOADED';
  return true;
}

function landOnPlanet(planet) {
  const locks = countRelayLocks(econ);
  if (planet.requiresLocks > locks) {
    fx.spawnCallout(planet.x, planet.y - 72, 'ARCHIVE PHASE LOCKED', '#f59e0b', `NEED ${planet.requiresLocks - locks} MORE RELAY`, 2.0);
    audio.playHazard();
    return false;
  }
  if (planet.requiresShieldLevel > (upgrades.hull ?? 0)) {
    fx.spawnCallout(planet.x, planet.y - 72, 'EXTREME THERMAL HAZARD', '#f97316', 'INSTALL HULL PLATING MK-I TO LAND', 2.2);
    audio.playHazard();
    return false;
  }

  planet.visited = true;
  planet.scanned = true;
  let surf = surfaceCache.get(planet.id);
  if (!surf) {
    surf = createPlanetSurface(planet);
    surfaceCache.set(planet.id, surf);
  }
  surf.rover.x = surf.lander.x + 86;
  surf.rover.y = surf.lander.y + 18;
  surf.rover.vx = 0;
  surf.rover.vy = 0;
  currentSurface = surf;
  activeExtractNodeId = null;
  fx.clearAll();
  mode = MODE_SURFACE;
  audio.setModeAmbience('surface');
  audio.playUiClick();
  fx.spawnCallout(surf.rover.x, surf.rover.y - 34, `TOUCHDOWN: ${planet.name}`, '#34d399', 'DEPLOYING M.A.R.V. PATHFINDER', 2.2);
  persistNow('LANDED · SAVED');
  return true;
}

function returnToOrbit() {
  if (!currentSurface) return;
  const refined = refineCargoToShip(econ);
  const pid = currentSurface.planetId;
  const p = spaceWorld.state.planets.find((item) => item.id === pid);
  if (p) {
    p.collectedSites = currentSurface.nodes.filter((n) => n.collected).length;
    spaceWorld.state.ship.x = p.x + p.radius + 38;
    spaceWorld.state.ship.y = p.y;
    spaceWorld.state.ship.vx = 0;
    spaceWorld.state.ship.vy = 0;
    spaceWorld.state.cameraX = spaceWorld.state.ship.x;
    spaceWorld.state.cameraY = spaceWorld.state.ship.y;
  }
  currentSurface = null;
  activeExtractNodeId = null;
  fx.clearAll();
  mode = MODE_SPACE;
  audio.setModeAmbience('space');
  audio.playCollect();
  if (refined > 0) {
    fx.spawnCallout(spaceWorld.state.ship.x, spaceWorld.state.ship.y - 34, `ORBITAL ASCENT · +${refined} MIN REFINED`, '#38bdf8', 'CARGO BAY CLEARED', 2.2);
  }
  persistNow('ORBIT · SAVED');
}

function getHudSnapshot() {
  const routeInfo = mode === MODE_SPACE ? spaceWorld.estimateRoute(spaceWorld.state.selectedId, econ, upgrades) : null;
  return {
    mode,
    econ,
    upgrades,
    log,
    spaceState: spaceWorld.state,
    currentSurface,
    routeInfo,
    saveStatusText,
    hasSave: hasSavedExpedition(),
  };
}

const hud = createHudConsole({
  startNew: () => {
    audio.unlock();
    audio.playUiClick();
    clearSavedExpedition();
    econ = createEconomyState();
    upgrades = createUpgradesState();
    log = createDiscoveryLog();
    fx.clearAll();
    surfaceCache = new Map();
    spaceWorld = createSpaceWorld(createSeededRng(worldSeed));
    currentSurface = null;
    activeExtractNodeId = null;
    mode = MODE_SPACE;
    audio.setModeAmbience('space');
    fx.spawnCallout(spaceWorld.state.ship.x, spaceWorld.state.ship.y - 36, 'EXPEDITION LAUNCHED', '#38bdf8', 'SCAN OR FLY TO HELIOS-4', 2.4);
    persistNow('NEW LOG SAVED');
  },
  resumeSave: () => {
    audio.unlock();
    audio.playUiClick();
    if (!restoreFromSave()) {
      mode = MODE_SPACE;
    }
  },
  toggleModal: (name) => {
    audio.unlock();
    audio.playUiClick();
    if (mode === MODE_TITLE || mode === MODE_VICTORY) return;
    hud.openModal(name, getHudSnapshot());
  },
  selectAndEngage: (targetId) => {
    audio.unlock();
    audio.playUiClick();
    spaceWorld.state.selectedId = targetId;
    if (mode === MODE_SPACE) {
      spaceWorld.state.autopilotActive = true;
    }
  },
  buyUpgrade: (upgradeId) => {
    audio.unlock();
    const newLevel = purchaseUpgrade(econ, upgrades, upgradeId);
    if (newLevel !== null) {
      audio.playUpgrade();
      persistNow('UPGRADE SAVED');
      hud.update(getHudSnapshot());
    }
  },
  primaryContextAction: () => {
    audio.unlock();
    pendingInteract = true;
  },
  scanAction: () => {
    audio.unlock();
    pendingScan = true;
  },
  autopilotAction: () => {
    audio.unlock();
    audio.playUiClick();
    if (mode === MODE_SPACE) {
      spaceWorld.state.autopilotActive = !spaceWorld.state.autopilotActive;
    } else if (mode === MODE_SURFACE && currentSurface) {
      currentSurface.rover.x = currentSurface.lander.x + 86;
      currentSurface.rover.y = currentSurface.lander.y + 18;
      currentSurface.rover.vx = 0;
      currentSurface.rover.vy = 0;
      fx.spawnCallout(currentSurface.rover.x, currentSurface.rover.y - 28, 'RECALLED TO LANDER', '#38bdf8', '', 1.4);
    }
  },
  synthFuel: () => {
    audio.unlock();
    if (synthesizeFieldFuel(econ)) {
      audio.playCollect();
      persistNow('FUEL SYNTH SAVED');
    }
  },
  patchHull: () => {
    audio.unlock();
    if (emergencyPatchHull(econ)) {
      audio.playUpgrade();
      persistNow('HULL PATCH SAVED');
    }
  },
  toggleMute: () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    hud.syncAudioLabels(audio.isMuted(), audio.getVolume());
  },
  setVolume: (v) => {
    audio.unlock();
    audio.setVolume(v);
    hud.syncAudioLabels(audio.isMuted(), audio.getVolume());
  },
  saveNow: () => {
    audio.unlock();
    audio.playUiClick();
    persistNow('MANUAL SAVE OK');
  },
  continueAfterVictory: () => {
    audio.unlock();
    audio.playUiClick();
    if (currentSurface) mode = MODE_SURFACE;
    else mode = MODE_SPACE;
  },
});

function readDirectionalInput() {
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  return { x, y };
}

function handleImmediateTriggers() {
  if (pendingScan) {
    pendingScan = false;
    if (mode === MODE_SPACE) {
      const res = triggerSpaceScan(spaceWorld, econ, upgrades, log, fx);
      if (res.triggered) audio.playScanPulse();
    } else if (mode === MODE_SURFACE && currentSurface) {
      if (triggerSurfaceScan(currentSurface, econ, upgrades, fx)) {
        audio.playScanPulse();
      }
    }
  }

  if (pendingInteract) {
    pendingInteract = false;
    if (mode === MODE_SPACE) {
      const pid = spaceWorld.state.ship.orbitCandidateId;
      const aid = spaceWorld.state.ship.nearestAnomalyId;
      if (pid) {
        const target = spaceWorld.state.planets.find((p) => p.id === pid);
        if (target) landOnPlanet(target);
      } else if (aid) {
        const anom = spaceWorld.state.anomalies.find((a) => a.id === aid);
        if (anom && !anom.salvaged) {
          anom.scanned = true;
          anom.salvaged = true;
          econ.minerals += anom.rewardMinerals;
          econ.data += anom.rewardData;
          econ.fuel = Math.min(econ.maxFuel, econ.fuel + anom.rewardFuel);
          recordDiscovery(log, anom.discoveryId, econ.cycles);
          audio.playDiscovery();
          fx.spawnCallout(anom.x, anom.y - 26, anom.name, '#fbbf24', `+${anom.rewardMinerals} MIN · +${anom.rewardData} DATA`, 2.4);
          persistNow('SALVAGE SAVED');
        }
      }
    } else if (mode === MODE_SURFACE && currentSurface) {
      const rover = currentSurface.rover;
      if (rover.nearNodeId) {
        activeExtractNodeId = rover.nearNodeId;
      } else if (rover.nearLander) {
        returnToOrbit();
      } else if (Math.hypot(rover.x - currentSurface.lander.x, rover.y - currentSurface.lander.y) > 74 && !rover.nearNodeId) {
        // Primary HUD button when clicked away from lander returns cleanly on second click or warns
        returnToOrbit();
      }
    }
  }
}

function stepSimulation(dt) {
  if (hud.getActiveModal() !== null) return;

  if (mode === MODE_TITLE) {
    spaceWorld.stepOrbits(dt);
    return;
  }

  handleImmediateTriggers();

  if (mode === MODE_SPACE) {
    const dir = readDirectionalInput();
    const overdrive = keys.has('Space');
    spaceWorld.stepSpace(dt, dir, overdrive, econ, upgrades, fx);
    const newlyFound = stepSpaceScan(spaceWorld, econ, upgrades, log, fx, dt);
    for (const found of newlyFound) {
      if (found.kind === 'anomaly') {
        audio.playDiscovery();
        persistNow('ANOMALY SAVED');
      } else {
        audio.playCollect();
      }
    }
    fx.step(dt);
  } else if (mode === MODE_SURFACE && currentSurface) {
    const dir = readDirectionalInput();
    const brake = keys.has('Space');

    // Auto-latch extraction when player tapped [E] or keeps [E] held while standing by target node
    const rover = currentSurface.rover;
    if (activeExtractNodeId && rover.nearNodeId !== activeExtractNodeId) {
      activeExtractNodeId = null;
    }
    const wantsExtract = keys.has('KeyE') || Boolean(activeExtractNodeId);

    stepSurface(currentSurface, dt, dir, brake, wantsExtract, econ, upgrades, log, fx, {
      onCollect: (node, logEntry) => {
        activeExtractNodeId = null;
        const p = spaceWorld.state.planets.find((item) => item.id === currentSurface.planetId);
        if (p) p.collectedSites = currentSurface.nodes.filter((n) => n.collected).length;

        if (node.isNexus) {
          audio.playVictory();
          mode = MODE_VICTORY;
          persistNow('ARCHIVE RESTORED');
        } else if (logEntry || node.isRelay) {
          audio.playDiscovery();
          persistNow('DISCOVERY SAVED');
        } else {
          audio.playCollect();
          persistNow('SAMPLE SAVED');
        }
      },
    });
    fx.step(dt);
  }
}

function renderFrame() {
  resizeCanvas();
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.width / dpr;
  const cssH = canvas.height / dpr;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (mode === MODE_SURFACE && currentSurface) {
    surfaceRenderer.render(ctx, cssW, cssH, currentSurface, fx);
  } else {
    const routeInfo = mode === MODE_SPACE ? spaceWorld.estimateRoute(spaceWorld.state.selectedId, econ, upgrades) : null;
    spaceRenderer.render(ctx, cssW, cssH, spaceWorld.state, econ, upgrades, fx, routeInfo);
  }
  hud.update(getHudSnapshot());
}

// Input Listeners
window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);

  if (mode === MODE_TITLE) {
    if (e.code === 'Enter' || e.code === 'Space') {
      document.getElementById('btn-start-new').click();
    }
    return;
  }

  if (e.code === 'Escape') {
    if (hud.getActiveModal()) hud.closeAllModals();
    else if (mode !== MODE_VICTORY) hud.openModal('pause', getHudSnapshot());
    return;
  }

  if (e.code === 'KeyM' && !e.repeat) {
    hud.openModal('atlas', getHudSnapshot());
    return;
  }
  if (e.code === 'KeyU' && !e.repeat) {
    hud.openModal('upgrades', getHudSnapshot());
    return;
  }
  if (e.code === 'KeyL' && !e.repeat) {
    hud.openModal('codex', getHudSnapshot());
    return;
  }

  if (hud.getActiveModal() !== null) return;

  if (e.code === 'KeyF' && !e.repeat) {
    pendingScan = true;
  }
  if (e.code === 'KeyE' && !e.repeat) {
    pendingInteract = true;
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('blur', () => {
  keys.clear();
});

canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (mode !== MODE_SPACE || hud.getActiveModal() !== null) return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const wx = (mx - rect.width / 2) / spaceWorld.state.zoom + spaceWorld.state.cameraX;
  const wy = (my - rect.height / 2) / spaceWorld.state.zoom + spaceWorld.state.cameraY;

  for (const p of spaceWorld.state.planets) {
    if (Math.hypot(wx - p.x, wy - p.y) <= p.radius + 30) {
      const same = spaceWorld.state.selectedId === p.id;
      spaceWorld.state.selectedId = p.id;
      if (same) spaceWorld.state.autopilotActive = !spaceWorld.state.autopilotActive;
      audio.playUiClick();
      return;
    }
  }
  for (const a of spaceWorld.state.anomalies) {
    if (Math.hypot(wx - a.x, wy - a.y) <= a.radius + 24) {
      const same = spaceWorld.state.selectedId === a.id;
      spaceWorld.state.selectedId = a.id;
      if (same) spaceWorld.state.autopilotActive = !spaceWorld.state.autopilotActive;
      audio.playUiClick();
      return;
    }
  }
});

canvas.addEventListener('wheel', (e) => {
  if (mode !== MODE_SPACE || hud.getActiveModal() !== null) return;
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.92 : 1.08;
  spaceWorld.state.zoom = Math.max(0.46, Math.min(1.35, spaceWorld.state.zoom * factor));
}, { passive: false });

window.addEventListener('resize', () => {
  resizeCanvas();
  renderFrame();
});

// Deterministic testing & Playwright QA hooks
window.render_game_to_text = () =>
  buildTextSnapshot({ mode, econ, upgrades, log, spaceWorld, currentSurface });

window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i += 1) {
    stepSimulation(SIM_STEP);
  }
  renderFrame();
};

// Boot sequence: ?shot= renders deterministic scene; normal boot starts live animation loop.
hud.syncAudioLabels(audio.isMuted(), audio.getVolume());

if (shotParam) {
  stageShotScene(shotParam, {
    spaceWorld,
    econ,
    upgrades,
    log,
    fx,
    setMode: (m) => {
      mode = m;
    },
    setSurface: (s) => {
      currentSurface = s;
    },
    getSurface: () => currentSurface,
  });
  let painted = 0;
  const paintShot = () => {
    renderFrame();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintShot);
} else {
  let accumulator = 0;
  let lastTime = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const frameDt = Math.min(0.25, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += frameDt;
    while (accumulator >= SIM_STEP) {
      stepSimulation(SIM_STEP);
      accumulator -= SIM_STEP;
    }
    renderFrame();
  };
  requestAnimationFrame(loop);
}
