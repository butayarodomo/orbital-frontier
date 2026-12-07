// 3D fixed-timestep orchestrator: Three.js WebGL2 HDR pipeline, unified input, camera orbit, mode switches & persistence.

import * as THREE from '../vendor/three.module.min.js';
import { MODE_SPACE, MODE_SURFACE, MODE_TITLE, MODE_VICTORY, SIM_STEP } from './config.js';
import { createSeededRng } from './core/random.js';
import { createAudioSynth } from './core/audioSynth.js';
import { clearSavedExpedition, hasSavedExpedition, loadExpeditionState, saveExpeditionState } from './core/saveStorage.js';
import { createDiscoveryLog, recordDiscovery } from './world/discoveryCodex.js';
import { createPlanetSurface } from './world/planetaryTerrain.js';
import { createEconomyState, countRelayLocks, emergencyPatchHull, refineCargoToShip, synthesizeFieldFuel } from './sim/resourceEconomy.js';
import { createUpgradesState, purchaseUpgrade, syncEconomyFromUpgrades } from './sim/upgradeShop.js';
import { createEffectsSystem } from './sim/effectsState.js';
import { ROUTE_MODE_BURN, ROUTE_MODE_DRIFT } from './sim/routePlanner.js';
import { createSpaceWorld } from './sim/spaceFlight.js';
import { triggerSpaceScan, stepSpaceScan } from './sim/orbitalScanner.js';
import { stepSurface, triggerSurfaceScan } from './sim/roverPhysics.js';
import { buildProceduralEnvironment } from './render/lightingRig.js';
import { createHdrBloomPipeline } from './render/hdrBloomPipeline.js';
import { createVfxManager3D } from './render/vfxManager3D.js';
import { createSpaceScene3D } from './render/spaceScene3D.js';
import { createSurfaceScene3D } from './render/surfaceScene3D.js';
import { createHudConsole } from './ui/hudConsole.js';
import { buildTextSnapshot, stageShotScene } from './qa/shotStager.js';

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '1', 10);
const worldSeed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('viewport');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

const envRT = buildProceduralEnvironment(renderer);
const bloomPipeline = createHdrBloomPipeline(renderer, window.innerWidth, window.innerHeight);

let mode = MODE_TITLE;
let econ = createEconomyState();
let upgrades = createUpgradesState();
let log = createDiscoveryLog();
let fx = createEffectsSystem();
let spaceWorld = createSpaceWorld(createSeededRng(worldSeed));
let surfaceCache = new Map();
let currentSurface = null;
let saveStatusText = 'AUTO-SAVE READY';

const vfx3D = createVfxManager3D();
const spaceScene3D = createSpaceScene3D(spaceWorld, vfx3D);
const surfaceScene3D = createSurfaceScene3D(vfx3D);
spaceScene3D.scene.environment = envRT.texture;
surfaceScene3D.scene.environment = envRT.texture;

const audio = createAudioSynth();
const keys = new Set();
let pendingInteract = false;
let pendingScan = false;

function handleResize() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(240, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  bloomPipeline.setSize(w * dpr, h * dpr);
  spaceScene3D.camera.aspect = w / h;
  spaceScene3D.camera.updateProjectionMatrix();
  surfaceScene3D.camera.aspect = w / h;
  surfaceScene3D.camera.updateProjectionMatrix();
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
    version: 2,
    mode: mode === MODE_SURFACE ? MODE_SURFACE : MODE_SPACE,
    currentPlanetId: currentSurface?.planetId ?? null,
    econ: { ...econ },
    upgrades: { ...upgrades },
    discoveredIds: [...log.discoveredIds],
    perks: [...log.perks],
    logEntries: log.entries,
    spaceShip: {
      x: spaceWorld.state.ship.x,
      y: spaceWorld.state.ship.y,
      vx: spaceWorld.state.ship.vx,
      vy: spaceWorld.state.ship.vy,
      heading: spaceWorld.state.ship.heading,
      selectedId: spaceWorld.state.selectedId,
      routeMode: spaceWorld.state.routeMode,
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
  log.perks = new Set(Array.isArray(data.perks) ? data.perks : []);
  fx.clearAll();
  surfaceCache = new Map();
  surfaceScene3D.resetCache();

  spaceWorld = createSpaceWorld(createSeededRng(worldSeed));
  if (data.spaceShip) {
    Object.assign(spaceWorld.state.ship, data.spaceShip);
    spaceWorld.state.selectedId = data.spaceShip.selectedId ?? 'helios-4';
    spaceWorld.state.routeMode = data.spaceShip.routeMode ?? ROUTE_MODE_DRIFT;
    spaceWorld.state.time = data.spaceShip.time ?? 0;
  }
  if (Array.isArray(data.planetMeta)) {
    for (const pm of data.planetMeta) {
      const p = spaceWorld.state.planets.find((item) => item.id === pm.id);
      if (p) {
        p.angle = pm.angle;
        p.x = Math.cos(p.angle) * p.orbitRadius;
        p.y = Math.sin(p.angle) * p.orbitRadius;
        p.scanned = pm.scanned;
        p.visited = pm.visited;
        p.collectedSites = pm.collectedSites;
      }
    }
  }
  if (Array.isArray(data.anomaliesMeta)) {
    for (const am of data.anomaliesMeta) {
      const a = spaceWorld.state.anomalies.find((item) => item.id === am.id);
      if (a) {
        a.angle = am.angle;
        a.x = Math.cos(a.angle) * a.orbitRadius;
        a.y = Math.sin(a.angle) * a.orbitRadius;
        a.scanned = am.scanned;
        a.salvaged = am.salvaged;
      }
    }
  }
  if (data.surfaces && typeof data.surfaces === 'object') {
    for (const [pid, meta] of Object.entries(data.surfaces)) {
      const pDef = spaceWorld.state.planets.find((p) => p.id === pid);
      if (!pDef) continue;
      const surf = createPlanetSurface(pDef);
      const colSet = new Set(meta.collectedIds ?? []);
      const pingSet = new Set(meta.pingedIds ?? []);
      for (const node of surf.nodes) {
        if (colSet.has(node.id)) node.collected = true;
        if (pingSet.has(node.id)) node.pinged = true;
      }
      if (Number.isFinite(meta.roverX)) surf.rover.x = meta.roverX;
      if (Number.isFinite(meta.roverY)) surf.rover.y = meta.roverY;
      surfaceCache.set(pid, surf);
    }
  }
  if (data.mode === MODE_SURFACE && data.currentPlanetId && surfaceCache.has(data.currentPlanetId)) {
    currentSurface = surfaceCache.get(data.currentPlanetId);
    mode = MODE_SURFACE;
  } else {
    currentSurface = null;
    mode = MODE_SPACE;
  }
  return true;
}

function landOnPlanet(planet) {
  const locks = countRelayLocks(econ);
  if (planet.requiresLocks > locks) {
    fx.spawnCallout(planet.x, planet.y - 48, `ARCHIVE LOCKED (${locks}/3)`, '#f97316', 'SYNCHRONIZE 3 RELAYS FIRST', 2.0, 20);
    audio.playHazardHit();
    return;
  }
  if (planet.requiresShieldLevel > (upgrades.hull ?? 0)) {
    fx.spawnCallout(planet.x, planet.y - 48, 'EXTREME THERMAL HAZARD', '#f97316', 'INSTALL THERMAL HULL MK-I [U]', 2.2, 20);
    audio.playHazardHit();
    return;
  }
  planet.visited = true;
  planet.scanned = true;
  if (!surfaceCache.has(planet.id)) {
    surfaceCache.set(planet.id, createPlanetSurface(planet));
  }
  currentSurface = surfaceCache.get(planet.id);
  currentSurface.rover.x = currentSurface.lander.x + 88;
  currentSurface.rover.y = currentSurface.lander.y + 18;
  currentSurface.rover.vx = 0;
  currentSurface.rover.vy = 0;
  fx.clearAll();
  mode = MODE_SURFACE;
  audio.playLanding();
  hud.announce(`Landed on ${planet.name}`);
  persistNow('LANDED');
}

function ascendToOrbit() {
  if (!currentSurface) return;
  const planet = spaceWorld.state.planets.find((p) => p.id === currentSurface.planetId);
  if (planet) {
    planet.collectedSites = currentSurface.nodes.filter((n) => n.collected).length;
    spaceWorld.state.ship.x = planet.x + Math.cos(planet.angle) * (planet.radius * 1.45);
    spaceWorld.state.ship.y = planet.y + Math.sin(planet.angle) * (planet.radius * 1.45);
    spaceWorld.state.ship.vx = 0;
    spaceWorld.state.ship.vy = 0;
  }
  const gained = refineCargoToShip(econ, log);
  fx.clearAll();
  currentSurface = null;
  mode = MODE_SPACE;
  audio.playLanding();
  if (planet && gained > 0) {
    fx.spawnCallout(planet.x, planet.y - 54, 'CARGO REFINED IN ORBIT', '#34d399', `+${gained} MINERALS STORED`, 2.4, 20);
  }
  persistNow('ORBIT SYNC');
}

function handlePrimaryContextAction() {
  audio.unlock();
  if (mode === MODE_SPACE) {
    const orbId = spaceWorld.state.ship.orbitCandidateId;
    if (orbId) {
      const planet = spaceWorld.state.planets.find((p) => p.id === orbId);
      if (planet) landOnPlanet(planet);
      return;
    }
    const anomId = spaceWorld.state.ship.nearestAnomalyId;
    if (anomId) {
      const anom = spaceWorld.state.anomalies.find((a) => a.id === anomId);
      if (anom && !anom.salvaged) {
        anom.scanned = true;
        anom.salvaged = true;
        econ.minerals += anom.rewardMinerals;
        econ.data += anom.rewardData;
        econ.fuel = Math.min(econ.maxFuel, econ.fuel + anom.rewardFuel);
        recordDiscovery(log, anom.discoveryId, econ.cycles);
        audio.playDiscovery(false);
        fx.spawnCallout(anom.x, anom.y - 34, `${anom.name} SALVAGED`, '#fbbf24', `+${anom.rewardMinerals} MIN · +${anom.rewardData} DATA`, 2.5, 16);
        persistNow('SALVAGED');
      }
    }
  } else if (mode === MODE_SURFACE && currentSurface) {
    if (currentSurface.rover.nearLander) {
      ascendToOrbit();
    } else if (!currentSurface.rover.nearNodeId) {
      const distLZ = Math.hypot(currentSurface.lander.x - currentSurface.rover.x, currentSurface.lander.y - currentSurface.rover.y);
      if (distLZ > 120) {
        fx.spawnCallout(currentSurface.rover.x, currentSurface.rover.y - 42, 'DRIVE TO LZ-ALPHA LANDER', '#7dd3fc', `${Math.round(distLZ)} m REMAINING`, 1.6);
      } else {
        ascendToOrbit();
      }
    } else {
      pendingInteract = true;
    }
  }
}

function handleScanAction() {
  audio.unlock();
  if (mode === MODE_SPACE) {
    const res = triggerSpaceScan(spaceWorld, econ, upgrades, log, fx);
    if (res.triggered) audio.playScan();
  } else if (mode === MODE_SURFACE && currentSurface) {
    const ok = triggerSurfaceScan(currentSurface, econ, upgrades, fx, log);
    if (ok) audio.playScan();
  }
}

function startNewExpedition() {
  audio.unlock();
  clearSavedExpedition();
  econ = createEconomyState();
  upgrades = createUpgradesState();
  syncEconomyFromUpgrades(econ, upgrades);
  log = createDiscoveryLog();
  fx.clearAll();
  vfx3D.resetRibbons();
  surfaceCache = new Map();
  surfaceScene3D.resetCache();
  currentSurface = null;
  spaceWorld.resetPositions();
  mode = MODE_SPACE;
  saveStatusText = 'NEW EXPEDITION';
  audio.playUiClick();
  persistNow('LAUNCHED');
}

const hud = createHudConsole({
  getSnapshot: () => ({
    mode,
    econ,
    upgrades,
    log,
    fx,
    spaceState: spaceWorld.state,
    surface: currentSurface,
    saveStatus: saveStatusText,
  }),
  startNew: startNewExpedition,
  resumeSaved: () => {
    audio.unlock();
    if (restoreFromSave()) audio.playUiClick();
    else startNewExpedition();
  },
  selectAndEngage: (targetId) => {
    spaceWorld.state.selectedId = targetId;
    if (mode === MODE_SPACE) spaceWorld.state.autopilotActive = true;
    audio.playUiClick();
  },
  setRouteMode: (nextMode) => {
    spaceWorld.state.routeMode = nextMode === ROUTE_MODE_BURN ? ROUTE_MODE_BURN : ROUTE_MODE_DRIFT;
    audio.playUiClick();
  },
  purchaseUpgrade: (id) => {
    if (purchaseUpgrade(econ, upgrades, id)) {
      audio.playUpgrade();
      persistNow('UPGRADED');
    }
  },
  triggerPrimary: handlePrimaryContextAction,
  triggerScan: handleScanAction,
  toggleAutopilot: () => {
    if (mode === MODE_SPACE) {
      spaceWorld.state.autopilotActive = !spaceWorld.state.autopilotActive;
      audio.playUiClick();
    } else if (mode === MODE_SURFACE && currentSurface) {
      currentSurface.rover.x = currentSurface.lander.x + 88;
      currentSurface.rover.y = currentSurface.lander.y + 18;
      currentSurface.rover.vx = 0;
      currentSurface.rover.vy = 0;
      audio.playUiClick();
    }
  },
  synthFuel: () => {
    if (synthesizeFieldFuel(econ, log)) {
      audio.playUpgrade();
      persistNow('FUEL SYNTH');
    }
  },
  patchHull: () => {
    if (emergencyPatchHull(econ, log)) {
      audio.playUpgrade();
      persistNow('HULL PATCH');
    }
  },
  toggleAudio: () => {
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    hud.updateAudioButton(nextMuted);
  },
  setVolume: (v) => audio.setVolume(v),
  saveNow: () => persistNow('MANUAL SAVE'),
  continueAfterVictory: () => { mode = MODE_SPACE; },
});

hud.setResumeAvailable(hasSavedExpedition());

function stepSimulation(dt) {
  if (mode === MODE_TITLE || mode === MODE_VICTORY || hud.isModalOpen()) return;
  let ix = 0;
  let iy = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;

  if (mode === MODE_SPACE) {
    spaceWorld.stepSpace(dt, { x: ix, y: iy }, keys.has('Space'), econ, upgrades, fx, {
      onHazard: () => audio.playHazardHit(),
      onSlingshot: () => audio.playSlingshot(),
    }, log);
    stepSpaceScan(spaceWorld, econ, upgrades, log, fx, dt, {
      onDiscovery: (isR) => { audio.playDiscovery(isR); persistNow('SURVEYED'); },
      onScanHit: () => audio.playUiClick(),
    });
    if (pendingScan) {
      pendingScan = false;
      handleScanAction();
    }
    if (pendingInteract) {
      pendingInteract = false;
      handlePrimaryContextAction();
    }
  } else if (mode === MODE_SURFACE && currentSurface) {
    const wantsInteract = keys.has('KeyE') || pendingInteract;
    stepSurface(currentSurface, dt, { x: ix, y: iy }, keys.has('Space'), wantsInteract, econ, upgrades, log, fx, {
      onHazard: () => audio.playHazardHit(),
      onExtractTick: () => { if (Math.random() < 0.25) audio.playExtractTick(); },
      onDiscovery: (isRelay) => { audio.playDiscovery(isRelay); persistNow('EXCAVATED'); },
      onVictory: () => { mode = MODE_VICTORY; audio.playVictory(); persistNow('COMPLETE'); },
    });
    if (pendingInteract && currentSurface?.rover.nearLander) {
      pendingInteract = false;
      ascendToOrbit();
      return;
    }
    pendingInteract = false;
    if (pendingScan) {
      pendingScan = false;
      handleScanAction();
    }
  }
  fx.step(dt);
}

let extractSoundTimer = 0;
function renderCurrentFrame(dt) {
  const renderCallback = (scn, cam, flash, pulseStrength = 0) => {
    bloomPipeline.render(scn, cam, flash, pulseStrength);
    if (mode === MODE_SURFACE && currentSurface) {
      const tags = vfx3D.projectSurfaceCallouts(cam, window.innerWidth, window.innerHeight, currentSurface, fx.callouts);
      hud.updateWorldCallouts(tags);
    } else {
      const tags = vfx3D.projectSpaceCallouts(cam, window.innerWidth, window.innerHeight, spaceWorld.state, econ, upgrades, fx.callouts);
      hud.updateWorldCallouts(tags);
    }
  };

  if (mode === MODE_SURFACE && currentSurface) {
    surfaceScene3D.syncAndRender(currentSurface, econ, fx, dt, renderCallback);
  } else {
    spaceScene3D.syncAndRender(spaceWorld.state, econ, upgrades, fx, dt, renderCallback);
  }

  const bStats = bloomPipeline.getStats();
  window.__RENDERER_DIAGNOSTICS__ = {
    calls: bStats.calls || renderer.info.render.calls,
    triangles: bStats.triangles || renderer.info.render.triangles,
    geometries: bStats.geometries || renderer.info.memory.geometries,
    textures: bStats.textures || renderer.info.memory.textures,
    webgl2: Boolean(renderer.capabilities.isWebGL2),
  };

  hud.sync({
    mode,
    econ,
    upgrades,
    log,
    fx,
    spaceState: spaceWorld.state,
    surface: currentSurface,
    saveStatus: saveStatusText,
  });
  void extractSoundTimer;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;

  if (mode === MODE_TITLE) {
    if (e.code === 'Enter' || e.code === 'Space') startNewExpedition();
    return;
  }
  if (e.code === 'Escape') {
    hud.openModal('pause', { mode, econ, upgrades, log, spaceState: spaceWorld.state, surface: currentSurface, saveStatus: saveStatusText });
    return;
  }
  if (e.code === 'KeyM') hud.openModal('atlas', { mode, econ, upgrades, log, spaceState: spaceWorld.state, surface: currentSurface, saveStatus: saveStatusText });
  if (e.code === 'KeyU') hud.openModal('upgrades', { mode, econ, upgrades, log, spaceState: spaceWorld.state, surface: currentSurface, saveStatus: saveStatusText });
  if (e.code === 'KeyL') hud.openModal('codex', { mode, econ, upgrades, log, spaceState: spaceWorld.state, surface: currentSurface, saveStatus: saveStatusText });

  if (hud.isModalOpen()) return;
  if (e.code === 'KeyG' && mode === MODE_SPACE) {
    spaceWorld.state.routeMode = spaceWorld.state.routeMode === ROUTE_MODE_DRIFT ? ROUTE_MODE_BURN : ROUTE_MODE_DRIFT;
    audio.playUiClick();
  }
  if (e.code === 'KeyF') pendingScan = true;
  if (e.code === 'KeyE') {
    if (mode === MODE_SPACE) handlePrimaryContextAction();
    else if (mode === MODE_SURFACE && currentSurface?.rover.nearLander && !currentSurface?.rover.nearNodeId) ascendToOrbit();
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

let isDragging = false;
let dragMoved = false;
let lastMouseX = 0;
let lastMouseY = 0;

canvas.addEventListener('pointerdown', (e) => {
  isDragging = true;
  dragMoved = false;
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  const dx = e.clientX - lastMouseX;
  const dy = e.clientY - lastMouseY;
  if (Math.hypot(dx, dy) > 3) dragMoved = true;
  if (mode === MODE_SPACE) {
    spaceWorld.state.cameraYaw += dx * 0.006;
    spaceWorld.state.cameraPitch = Math.max(0.28, Math.min(1.25, spaceWorld.state.cameraPitch + dy * 0.005));
  } else if (mode === MODE_SURFACE && currentSurface) {
    currentSurface.cameraYaw = Math.max(-0.85, Math.min(0.85, (currentSurface.cameraYaw ?? 0) + dx * 0.004));
  }
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});

window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved || mode !== MODE_SPACE || hud.isModalOpen()) return;
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  const picked = spaceScene3D.pickTargetFromScreen(ndcX, ndcY, spaceWorld.state);
  if (picked) {
    spaceWorld.state.selectedId = picked;
    audio.playUiClick();
  }
});

canvas.addEventListener('wheel', (e) => {
  if (mode !== MODE_SPACE) return;
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.91 : 1.09;
  spaceWorld.state.zoom = Math.max(0.45, Math.min(1.65, spaceWorld.state.zoom * factor));
}, { passive: false });

window.addEventListener('resize', handleResize);
handleResize();

if (shotParam) {
  stageShotScene(shotParam, {
    spaceWorld,
    econ,
    upgrades,
    log,
    fx,
    setMode: (m) => { mode = m; },
    setSurface: (s) => { currentSurface = s; },
  });
}

window.render_game_to_text = () => buildTextSnapshot({ mode, econ, upgrades, log, spaceWorld, currentSurface });
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (SIM_STEP * 1000)));
  for (let i = 0; i < steps; i += 1) stepSimulation(SIM_STEP);
  renderCurrentFrame(SIM_STEP);
};

let lastTime = performance.now();
let acc = 0;
function loop(now) {
  const frameDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  if (!shotParam) {
    acc += frameDt;
    while (acc >= SIM_STEP) {
      stepSimulation(SIM_STEP);
      acc -= SIM_STEP;
    }
    if (Math.floor(spaceWorld.state.time * 0.25) > Math.floor((spaceWorld.state.time - frameDt) * 0.25)) {
      persistNow('AUTO-SAVED');
    }
  }
  renderCurrentFrame(frameDt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
