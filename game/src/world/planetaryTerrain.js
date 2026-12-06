// Deterministic procedural 3D terrain heightfields, geological craters, hazards, and survey sites per planet.

import { SURFACE_HEIGHT, SURFACE_WIDTH } from '../config.js';
import { clamp, createSeededRng, fbm2D, ridgedFbm2D } from '../core/random.js';

const PLANET_SEEDS = {
  'helios-4': 1041,
  'vesper-9': 2099,
  aurelia: 3307,
  'nyx-17': 4177,
  'silent-archive': 5903,
};

function craterProfile(dist, radius, depth) {
  const t = dist / radius;
  if (t > 1.45) return 0;
  if (t < 0.78) {
    const u = t / 0.78;
    return -depth * (1 - u * u);
  }
  const rim = 1 - Math.abs(t - 0.94) / 0.51;
  return depth * 0.42 * Math.max(0, rim);
}

export function evaluateSurfaceHeight(surface, x, y) {
  const nx = x / 170;
  const ny = y / 170;
  const base = fbm2D(nx, ny, surface.seed, 4);
  const ridge = ridgedFbm2D(nx * 0.9 + 4.1, ny * 0.9 - 2.3, surface.seed + 71, 3);
  let h = 0;

  if (surface.planetId === 'helios-4') {
    const dune = Math.sin(nx * 4.8 + ny * 2.1 + base * 4.2) * 0.5 + 0.5;
    h = (base - 0.45) * 4.4 + dune * 1.8 + (ridge - 0.5) * 3.1;
  } else if (surface.planetId === 'vesper-9') {
    const crack = Math.abs(fbm2D(nx * 1.4, ny * 1.4, surface.seed + 51, 3) - 0.5);
    const fissure = crack < 0.055 ? -3.4 * (1 - crack / 0.055) : 0;
    h = (ridge - 0.4) * 4.8 + (base - 0.5) * 2.4 + fissure;
  } else if (surface.planetId === 'aurelia') {
    const stepped = Math.round(base * 5) / 5;
    h = (stepped - 0.45) * 5.2 + (base - stepped) * 2.2 + ridge * 1.5;
  } else if (surface.planetId === 'nyx-17') {
    const magma = Math.abs(fbm2D(nx * 1.8, ny * 1.8, surface.seed + 99, 3) - 0.5);
    const channel = magma < 0.042 ? -3.2 : 0;
    h = ridge * 5.6 - 1.8 + channel;
  } else {
    // Precursor titanium deck: crisp geometric terraces and recessed energy trenches
    const gx = Math.abs((x % 240) - 120);
    const gy = Math.abs((y % 240) - 120);
    const trench = gx < 16 || gy < 16 ? -2.0 : 0;
    const pad = Math.floor(x / 480) + Math.floor(y / 480);
    h = (pad % 2 === 0 ? 1.2 : 0.2) + trench;
  }

  for (const crater of surface.craters) {
    const d = Math.hypot(x - crater.x, y - crater.y);
    if (d < crater.r * 1.45) {
      h += craterProfile(d, crater.r, crater.depth * 0.48);
    }
  }

  // Smoothly grade landing apron & wide site clearings so rover sightlines stay dramatic yet clear
  const dLander = Math.hypot(x - surface.lander.x, y - surface.lander.y);
  if (dLander < 185) {
    const blend = clamp((dLander - 65) / 120, 0, 1);
    h *= blend * blend;
  }
  for (const node of surface.nodes) {
    const dn = Math.hypot(x - node.x, y - node.y);
    if (dn < 155) {
      const blend = clamp((dn - 52) / 103, 0, 1);
      h *= 0.2 + 0.8 * blend * blend;
    }
  }
  return h;
}

export function evaluateSurfaceNormal(surface, x, y, out) {
  const eps = 10;
  const hx0 = evaluateSurfaceHeight(surface, x - eps, y);
  const hx1 = evaluateSurfaceHeight(surface, x + eps, y);
  const hz0 = evaluateSurfaceHeight(surface, x, y - eps);
  const hz1 = evaluateSurfaceHeight(surface, x, y + eps);
  const dx = (hx1 - hx0) / (2 * eps * 0.095);
  const dz = (hz1 - hz0) / (2 * eps * 0.095);
  const len = Math.hypot(-dx, 1, -dz) || 1;
  out.x = -dx / len;
  out.y = 1 / len;
  out.z = -dz / len;
  return out;
}

function makeNode(id, x, y, kind, name, minerals, data, cargoMass, fuelBonus, discoveryId = null, isRelay = false, isNexus = false) {
  return {
    id,
    x,
    y,
    radius: isNexus ? 48 : isRelay ? 38 : 25,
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

  const craters = [];
  if (planetDef.id !== 'silent-archive') {
    const craterCount = planetDef.id === 'nyx-17' ? 14 : 11;
    for (let i = 0; i < craterCount; i += 1) {
      const cx = 240 + rng() * (w - 480);
      const cy = 200 + rng() * (h - 400);
      if (Math.hypot(cx - lander.x, cy - lander.y) < 200) continue;
      craters.push({ x: cx, y: cy, r: 58 + rng() * 68, depth: 4.5 + rng() * 4.5 });
    }
  }

  const obstacles = [];
  const hazards = [];
  const nodes = [];

  if (planetDef.id === 'helios-4') {
    for (let i = 0; i < 24; i += 1) {
      const ox = 220 + rng() * (w - 440);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 175) continue;
      obstacles.push({ x: ox, y: oy, r: 24 + rng() * 34, kind: 'mesa', angle: rng() * Math.PI * 2, heightScale: 0.7 + rng() * 0.9 });
    }
    for (let i = 0; i < 5; i += 1) {
      hazards.push({
        id: i,
        kind: 'dust-devil',
        anchorX: 650 + i * 330,
        anchorY: 380 + (i % 2) * 760,
        x: 650 + i * 330,
        y: 380 + (i % 2) * 760,
        orbitR: 110 + rng() * 75,
        speed: 0.72 + rng() * 0.45,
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
    for (let i = 0; i < 26; i += 1) {
      const ox = 200 + rng() * (w - 400);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 180) continue;
      obstacles.push({ x: ox, y: oy, r: 22 + rng() * 32, kind: 'glacier', angle: rng() * Math.PI * 2, heightScale: 0.8 + rng() * 1.1 });
    }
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
    for (let i = 0; i < 24; i += 1) {
      const ox = 220 + rng() * (w - 440);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 175) continue;
      obstacles.push({ x: ox, y: oy, r: 26 + rng() * 30, kind: 'coral', angle: rng() * Math.PI * 2, heightScale: 0.75 + rng() * 0.95 });
    }
    for (let i = 0; i < 7; i += 1) {
      hazards.push({
        id: i,
        kind: 'spore-pod',
        x: 680 + i * 220,
        y: 320 + ((i * 470) % 1080),
        radius: 66,
        period: 3.6,
        phase: i * 1.15,
        damage: 10,
      });
    }
    nodes.push(
      makeNode('a-m1', 790, 540, 'bio', 'Iridescent Amber Shelf', 16, 14, 8, 0),
      makeNode('a-d1', 1120, 1150, 'bio', 'Symbiotic Spore Sanctuary', 10, 34, 5, 0, 'aurelia-amber-hive'),
      makeNode('a-d2', 1480, 460, 'crystal', 'Luminescent Crystal Reef', 18, 22, 8, 0, 'aurelia-xenofiber'),
      makeNode('a-m2', 1650, 1220, 'mineral', 'Xenofiber Basin', 15, 16, 7, 0),
      makeNode('a-f1', 1320, 830, 'fuel', 'Methane Bio-Siphon', 8, 12, 4, 24),
      makeNode('a-relay', 2030, 860, 'relay', 'Living Conduit Monolith', 12, 50, 4, 10, 'aurelia-conduit', true, false),
    );
  } else if (planetDef.id === 'nyx-17') {
    for (let i = 0; i < 28; i += 1) {
      const ox = 200 + rng() * (w - 400);
      const oy = 180 + rng() * (h - 360);
      if (Math.hypot(ox - lander.x, oy - lander.y) < 175) continue;
      obstacles.push({ x: ox, y: oy, r: 24 + rng() * 34, kind: 'obsidian', angle: rng() * Math.PI * 2, heightScale: 0.85 + rng() * 1.15 });
    }
    for (let i = 0; i < 8; i += 1) {
      hazards.push({
        id: i,
        kind: 'lava-pool',
        x: 640 + i * 215,
        y: 350 + ((i * 530) % 1040),
        radius: 64 + (i % 3) * 14,
        period: 2.8,
        phase: i * 0.7,
        damage: 14,
      });
    }
    nodes.push(
      makeNode('n-m1', 760, 740, 'crystal', 'Basalt Obsidian Cluster', 24, 20, 10, 0),
      makeNode('n-d1', 1260, 440, 'crystal', 'Pyrite-Obsidian Matrix', 28, 42, 10, 0, 'nyx-core-crystal'),
      makeNode('n-f1', 1020, 1260, 'fuel', 'Geothermal Deuterium Vent', 12, 16, 5, 26),
      makeNode('n-m2', 1640, 1190, 'mineral', 'Superheated Magnetite Seam', 26, 22, 11, 0),
      makeNode('n-m3', 1520, 740, 'mineral', 'Tidal Magma Inclusion', 22, 24, 9, 0),
      makeNode('n-d2', 2010, 780, 'ruin', 'Tidal Forge Vault', 18, 52, 6, 0, 'nyx-forge-altar'),
    );
  } else {
    // The Silent Archive Megastructure Interior
    for (let i = 0; i < 16; i += 1) {
      const px = 640 + Math.floor(i / 4) * 380;
      const py = 360 + (i % 4) * 320;
      obstacles.push({ x: px, y: py, r: 30, kind: 'pylon', angle: 0, heightScale: 1.2 });
    }
    for (let i = 0; i < 4; i += 1) {
      hazards.push({
        id: i,
        kind: 'laser-sweep',
        x: 840 + i * 330,
        y: 850 + (i % 2 === 0 ? -240 : 240),
        radius: 170,
        speed: i % 2 === 0 ? 0.95 : -0.95,
        angle: i * 1.1,
        damage: 13,
      });
    }
    nodes.push(
      makeNode('s-d1', 960, 520, 'ruin', 'Archive Harmonic Pylon Alpha', 15, 65, 5, 0, 'archive-pylon-alpha'),
      makeNode('s-f1', 1320, 1240, 'fuel', 'Zero-Point Deuterium Cell', 10, 30, 4, 35),
      makeNode('s-m1', 1620, 460, 'crystal', 'Phase-Locked Diamond Cache', 30, 40, 8, 12),
      makeNode('s-nexus', 2040, 850, 'nexus', 'First Light Core Nexus', 25, 150, 0, 20, 'archive-core-nexus', false, true),
    );
  }

  for (const obs of obstacles) {
    obs.baseY = 0;
  }

  const surface = {
    planetId: planetDef.id,
    planetName: planetDef.name,
    seed,
    width: w,
    height: h,
    lander,
    craters,
    obstacles,
    hazards,
    nodes,
    rover: {
      x: lander.x + 88,
      y: lander.y + 18,
      vx: 0,
      vy: 0,
      heading: 0,
      speed: 0,
      height: 0,
      wheelSpin: 0,
      steerAngle: 0,
      pitch: 0,
      roll: 0,
      dishAngle: 0,
      driving: false,
      extractingId: null,
      extractProgress: 0,
      nearNodeId: null,
      nearLander: false,
      hitFlash: 0,
      trackCooldown: 0,
      scanWave: null,
    },
    time: 0,
    hazardCooldown: 0,
  };

  for (const n of nodes) {
    if (n.isRelay || n.isNexus) n.pinged = true;
  }
  return surface;
}
