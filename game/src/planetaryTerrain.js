// Deterministic procedural planetary surface generator for 5 genuinely distinct worlds.

import { SURFACE_HEIGHT, SURFACE_WIDTH } from './config.js';
import { createSeededRng } from './random.js';

const PLANET_SEEDS = {
  'helios-4': 1041,
  'vesper-9': 2099,
  aurelia: 3307,
  'nyx-17': 4177,
  'silent-archive': 5903,
};

function makeNode(id, x, y, kind, name, minerals, data, cargoMass, fuelBonus, discoveryId = null, isRelay = false, isNexus = false) {
  return {
    id,
    x,
    y,
    radius: isNexus ? 46 : isRelay ? 36 : 24,
    kind,
    name,
    minerals,
    data,
    cargoMass,
    fuelBonus,
    discoveryId,
    isRelay,
    isNexus,
    collected: false,
    pinged: false,
    extractProgress: 0,
  };
}

export function createPlanetSurface(planetDef) {
  const seed = PLANET_SEEDS[planetDef.id] ?? 9001;
  const rng = createSeededRng(seed);
  const w = SURFACE_WIDTH;
  const h = SURFACE_HEIGHT;

  const lander = {
    x: 420,
    y: h * 0.56,
    radius: 42,
  };

  const obstacles = [];
  const hazards = [];
  const nodes = [];

  if (planetDef.id === 'helios-4') {
    // Sandstone mesas and dunes
    for (let i = 0; i < 24; i += 1) {
      const ox = 220 + rng() * (w - 440);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 170) continue;
      obstacles.push({ x: ox, y: oy, r: 24 + rng() * 34, kind: 'mesa', angle: rng() * Math.PI * 2 });
    }
    // Orbiting dust devils
    for (let i = 0; i < 5; i += 1) {
      hazards.push({
        id: i,
        kind: 'dust-devil',
        anchorX: 650 + i * 330,
        anchorY: 380 + (i % 2) * 760,
        x: 650 + i * 330,
        y: 380 + (i % 2) * 760,
        orbitR: 110 + rng() * 75,
        speed: 0.7 + rng() * 0.45,
        phase: rng() * Math.PI * 2,
        radius: 56,
        damage: 7,
      });
    }
    nodes.push(
      makeNode('h-m1', 760, 620, 'mineral', 'Ferro-Titanium Vein', 14, 10, 8, 0),
      makeNode('h-m2', 1120, 1180, 'mineral', 'Exposed Iron Crater', 16, 12, 9, 0),
      makeNode('h-f1', 940, 380, 'fuel', 'Solar Condensate Pod', 6, 8, 4, 22),
      makeNode('h-d1', 1390, 520, 'crystal', 'Glass Meteorite Fulgurite', 14, 18, 7, 0, 'helios-fulgurite'),
      makeNode('h-d2', 1760, 1240, 'ruin', 'Sunken Heliodome Ruins', 8, 28, 5, 0, 'helios-canyon-shrine'),
      makeNode('h-relay', 2020, 720, 'relay', 'Solar Harmonic Obelisk', 10, 40, 4, 10, 'helios-obelisk', true, false),
    );
  } else if (planetDef.id === 'vesper-9') {
    // Glacial nitrogen spires
    for (let i = 0; i < 26; i += 1) {
      const ox = 200 + rng() * (w - 400);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 175) continue;
      obstacles.push({ x: ox, y: oy, r: 22 + rng() * 32, kind: 'glacier', angle: rng() * Math.PI * 2 });
    }
    // Pulsing cryo-geysers
    for (let i = 0; i < 7; i += 1) {
      const gx = 620 + i * 245;
      const gy = 340 + ((i * 390) % 1020);
      hazards.push({
        id: i,
        kind: 'cryo-vent',
        x: gx,
        y: gy,
        radius: 68,
        period: 4.2,
        phase: i * 0.9,
        damage: 11,
      });
    }
    nodes.push(
      makeNode('v-m1', 740, 860, 'mineral', 'Cryo-Silicate Ridge', 16, 12, 8, 0),
      makeNode('v-m2', 1290, 420, 'mineral', 'Frozen Brine Spire', 18, 14, 9, 0),
      makeNode('v-d1', 1050, 1260, 'fuel', 'Fossilized Cryo-Vents', 16, 20, 8, 14, 'vesper-methane-core'),
      makeNode('v-d2', 1640, 1140, 'bio', 'Glacial Acoustic Fossil', 6, 32, 4, 0, 'vesper-frozen-leviathan'),
      makeNode('v-m3', 1580, 560, 'mineral', 'Deuterium Ice Seam', 14, 15, 7, 10),
      makeNode('v-relay', 2060, 810, 'relay', 'Sub-Glacial Relay Spire', 12, 45, 4, 12, 'vesper-relay-dome', true, false),
    );
  } else if (planetDef.id === 'aurelia') {
    // Giant luminescent mushroom/coral canopies
    for (let i = 0; i < 24; i += 1) {
      const ox = 220 + rng() * (w - 440);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 175) continue;
      obstacles.push({ x: ox, y: oy, r: 28 + rng() * 32, kind: 'coral', angle: rng() * Math.PI * 2 });
    }
    // Toxic spore burst pods
    for (let i = 0; i < 7; i += 1) {
      const sx = 640 + i * 240;
      const sy = 360 + ((i * 470) % 980);
      hazards.push({
        id: i,
        kind: 'spore-pod',
        x: sx,
        y: sy,
        radius: 72,
        period: 4.8,
        phase: i * 1.1,
        damage: 10,
      });
    }
    nodes.push(
      makeNode('a-m1', 790, 540, 'mineral', 'Photonic Reef Outcrop', 16, 14, 8, 0),
      makeNode('a-d1', 1120, 1180, 'crystal', 'Luminescent Crystal Reef', 18, 22, 9, 0, 'aurelia-xenofiber'),
      makeNode('a-d2', 1450, 460, 'bio', 'Symbiotic Spore Sanctuary', 10, 34, 5, 0, 'aurelia-amber-hive'),
      makeNode('a-f1', 960, 760, 'fuel', 'Bio-Methane Sac Cluster', 6, 12, 4, 24),
      makeNode('a-m2', 1730, 1190, 'mineral', 'Resonant Coral Node', 18, 16, 9, 0),
      makeNode('a-relay', 2040, 780, 'relay', 'Living Conduit Monolith', 12, 50, 4, 15, 'aurelia-conduit', true, false),
    );
  } else if (planetDef.id === 'nyx-17') {
    // Basalt volcanic pillars
    for (let i = 0; i < 24; i += 1) {
      const ox = 220 + rng() * (w - 440);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 175) continue;
      obstacles.push({ x: ox, y: oy, r: 24 + rng() * 34, kind: 'basalt', angle: rng() * Math.PI * 2 });
    }
    // Active magma fissure pools
    for (let i = 0; i < 8; i += 1) {
      hazards.push({
        id: i,
        kind: 'magma-pool',
        x: 680 + (i % 4) * 410 + (rng() - 0.5) * 90,
        y: 420 + Math.floor(i / 4) * 760 + (rng() - 0.5) * 100,
        radius: 82,
        period: 3.4,
        phase: i * 0.7,
        damage: 16,
      });
    }
    nodes.push(
      makeNode('n-m1', 780, 660, 'mineral', 'Superheated Basalt Seam', 22, 18, 10, 0),
      makeNode('n-d1', 1280, 490, 'crystal', 'Pyrite-Obsidian Matrix', 28, 42, 12, 0, 'nyx-core-crystal'),
      makeNode('n-f1', 1040, 1210, 'fuel', 'Geothermal Fuel Pocket', 8, 15, 5, 28),
      makeNode('n-m2', 1650, 1120, 'mineral', 'Core Superconductor Ore', 26, 22, 11, 0),
      makeNode('n-m3', 1520, 780, 'mineral', 'Refractory Titanium', 22, 18, 10, 0),
      makeNode('n-d2', 2020, 740, 'ruin', 'Tidal Forge Vault', 18, 52, 8, 12, 'nyx-forge-altar'),
    );
  } else {
    // THE SILENT ARCHIVE: geometric precursor pylons & rotating laser calibration beams
    const pylonCoords = [
      [760, 480], [760, 1220], [1200, 360], [1200, 1340], [1640, 480], [1640, 1220],
    ];
    for (const [px, py] of pylonCoords) {
      obstacles.push({ x: px, y: py, r: 38, kind: 'pylon', angle: 0 });
    }
    hazards.push(
      { id: 0, kind: 'laser-sweep', x: 1020, y: h * 0.5, length: 340, speed: 0.75, angle: 0.3, damage: 15 },
      { id: 1, kind: 'laser-sweep', x: 1520, y: h * 0.5, length: 360, speed: -0.68, angle: 2.1, damage: 15 },
    );
    nodes.push(
      makeNode('sa-m1', 820, 860, 'mineral', 'Precursor Alloy Conduit', 24, 25, 8, 0),
      makeNode('sa-d1', 1280, 620, 'ruin', 'Archive Pylon Alpha', 15, 45, 5, 20, 'archive-pylon-alpha'),
      makeNode('sa-m2', 1320, 1120, 'mineral', 'Harmonic Resonator Cell', 24, 30, 8, 0),
      makeNode('sa-nexus', 2020, h * 0.5, 'nexus', 'First Light Core Nexus', 20, 100, 0, 30, 'archive-nexus-core', false, true),
    );
  }

  return {
    planetId: planetDef.id,
    planetName: planetDef.name,
    planetSubtitle: planetDef.subtitle,
    hazardType: planetDef.hazardType,
    width: w,
    height: h,
    seed,
    lander,
    obstacles,
    hazards,
    nodes,
    rover: {
      x: lander.x + 86,
      y: lander.y + 18,
      vx: 0,
      vy: 0,
      heading: 0,
      speed: 0,
      driving: false,
      hitFlash: 0,
      extractingNodeId: null,
      nearNodeId: null,
      nearLander: false,
      scanWave: null,
      trackCooldown: 0,
      dishAngle: 0,
    },
    time: 0,
    hazardCooldown: 0,
    ambientParticles: [],
  };
}
