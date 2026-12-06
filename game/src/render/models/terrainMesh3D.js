// 3D sculpted planetary terrain mesh, atmospheric horizon sky domes, biome rock/crystal/monolith props & hazards.

import * as THREE from '../../../vendor/three.module.min.js';
import { SURFACE_HEIGHT, SURFACE_TO_3D, SURFACE_WIDTH } from '../../config.js';
import { clamp, fbm2D } from '../../core/random.js';
import { evaluateSurfaceHeight } from '../../world/planetaryTerrain.js';

const BIOME_GRADES = {
  'helios-4': {
    low: new THREE.Color('#6a2c14'),
    mid: new THREE.Color('#c26835'),
    high: new THREE.Color('#f0ac6d'),
    skyTop: '#160d18',
    skyHorizon: '#8a3e1f',
    sunColor: '#ffd27d',
    fog: '#3d1b12',
  },
  'vesper-9': {
    low: new THREE.Color('#0c2848'),
    mid: new THREE.Color('#2d6da3'),
    high: new THREE.Color('#bae6fd'),
    skyTop: '#040a18',
    skyHorizon: '#16456e',
    sunColor: '#a5f3fc',
    fog: '#0d2642',
  },
  aurelia: {
    low: new THREE.Color('#052422'),
    mid: new THREE.Color('#0f6b60'),
    high: new THREE.Color('#34d399'),
    skyTop: '#031218',
    skyHorizon: '#0e4c49',
    sunColor: '#6ee7b7',
    fog: '#072a28',
  },
  'nyx-17': {
    low: new THREE.Color('#191015'),
    mid: new THREE.Color('#36232b'),
    high: new THREE.Color('#5a3d46'),
    skyTop: '#0c050a',
    skyHorizon: '#4f1811',
    sunColor: '#ff7a29',
    fog: '#1e0b0d',
  },
  'silent-archive': {
    low: new THREE.Color('#0c1322'),
    mid: new THREE.Color('#1e293b'),
    high: new THREE.Color('#475569'),
    skyTop: '#02040a',
    skyHorizon: '#172542',
    sunColor: '#fbbf24',
    fog: '#070b15',
  },
};

function makeMicroGrainTexture(planetId, seed) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y += 1) {
    for (let x = 0; x < s; x += 1) {
      const tx = (x / s) * Math.PI * 2;
      const ty = (y / s) * Math.PI * 2;
      const v = fbm2D(Math.cos(tx) * 2.2 + 4, Math.sin(ty) * 2.2 + 4, seed + 17, 3);
      let g = Math.round(180 + v * 75);
      if (planetId === 'silent-archive') {
        const line = (x % 32) < 2 || (y % 32) < 2;
        g = line ? 140 : 235;
      }
      const idx = (y * s + x) * 4;
      img.data[idx] = g;
      img.data[idx + 1] = g;
      img.data[idx + 2] = g;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTerrainMesh3D(surface) {
  const grade = BIOME_GRADES[surface.planetId] ?? BIOME_GRADES['helios-4'];
  const segX = 144;
  const segZ = 102;
  const worldW = SURFACE_WIDTH * SURFACE_TO_3D;
  const worldH = SURFACE_HEIGHT * SURFACE_TO_3D;

  const geo = new THREE.PlaneGeometry(worldW, worldH, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(worldW * 0.5, 0, worldH * 0.5);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const wx = pos.getX(i);
    const wz = pos.getZ(i);
    const gx = wx / SURFACE_TO_3D;
    const gy = wz / SURFACE_TO_3D;
    const h = evaluateSurfaceHeight(surface, gx, gy);
    pos.setY(i, h);

    // Compute gradient-aware elevation tint + crevice contact AO + molten/ice seams
    const t = clamp((h + 3.8) / 7.6, 0, 1);
    if (t < 0.45) {
      col.copy(grade.low).lerp(grade.mid, t / 0.45);
    } else {
      col.copy(grade.mid).lerp(grade.high, (t - 0.45) / 0.55);
    }

    if (surface.planetId === 'nyx-17' && h < -2.6) {
      col.setHex(0xff6b1a);
    } else if (surface.planetId === 'vesper-9' && h < -2.1) {
      col.setHex(0x38bdf8);
    } else if (surface.planetId === 'silent-archive' && h < -1.1) {
      col.setHex(0xf59e0b);
    } else {
      const ao = 0.74 + 0.26 * t;
      col.multiplyScalar(ao);
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const grain = makeMicroGrainTexture(surface.planetId, surface.seed);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: grain,
    roughness: surface.planetId === 'vesper-9' ? 0.36 : surface.planetId === 'silent-archive' ? 0.42 : 0.88,
    metalness: surface.planetId === 'silent-archive' ? 0.65 : 0.08,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  // Celestial biome sky dome
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(grade.skyTop) },
      uHorizon: { value: new THREE.Color(grade.skyHorizon) },
      uSunColor: { value: new THREE.Color(grade.sunColor) },
      uSunDir: { value: new THREE.Vector3(-0.68, 0.26, -0.58).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position + vec3(1e-5));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uSunColor, uSunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir + vec3(1e-5));
        float h = clamp(d.y * 0.9 + 0.12, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(max(0.0001, h), 0.68));
        float s = clamp(dot(d, normalize(uSunDir + vec3(1e-5))), 0.0, 1.0);
        col += uSunColor * (pow(max(0.0001, s), 220.0) * 1.4 + pow(max(0.0001, s), 6.0) * 0.32);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), skyMat);
  skyDome.position.set(worldW * 0.5, 0, worldH * 0.5);

  // Horizon atmospheric spectacle: Vesper giant ringed planet / Helios bright binary moon / Silent Archive Dyson arc
  let skyMonument = null;
  if (surface.planetId === 'vesper-9') {
    skyMonument = new THREE.Group();
    const moonBody = new THREE.Mesh(
      new THREE.SphereGeometry(22, 32, 22),
      new THREE.MeshBasicMaterial({ color: 0x3b82b8 }),
    );
    const moonRing = new THREE.Mesh(
      new THREE.RingGeometry(29, 44, 56),
      new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
    );
    moonRing.rotation.x = Math.PI * 0.38;
    moonRing.rotation.z = -0.34;
    skyMonument.add(moonBody, moonRing);
    skyMonument.position.set(worldW * 0.44, 24, -52);
  } else if (surface.planetId === 'helios-4') {
    skyMonument = new THREE.Mesh(
      new THREE.SphereGeometry(15, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xffd27d }),
    );
    skyMonument.position.set(worldW * 0.88, 22, -48);
  } else if (surface.planetId === 'silent-archive') {
    skyMonument = new THREE.Mesh(
      new THREE.TorusGeometry(210, 4.5, 12, 64, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0xf59e0b, emissiveIntensity: 0.7, metalness: 0.7, roughness: 0.3 }),
    );
    skyMonument.position.set(worldW * 0.5, -18, worldH * 0.5);
    skyMonument.rotation.y = Math.PI * 0.25;
  }

  return { mesh, skyDome, skyMonument, fogColor: grade.fog };
}

export function buildObstacleProp3D(obs, yBase) {
  const g = new THREE.Group();
  const r3 = obs.r * SURFACE_TO_3D;
  const hScale = obs.heightScale ?? 1.0;

  if (obs.kind === 'mesa') {
    const tier1 = new THREE.Mesh(
      new THREE.CylinderGeometry(r3 * 0.82, r3 * 1.04, 1.8 * hScale, 7),
      new THREE.MeshStandardMaterial({ color: 0x9c4620, roughness: 0.9, metalness: 0.05 }),
    );
    tier1.position.y = 0.85 * hScale;
    tier1.castShadow = true;
    tier1.receiveShadow = true;
    const tier2 = new THREE.Mesh(
      new THREE.CylinderGeometry(r3 * 0.55, r3 * 0.78, 1.35 * hScale, 6),
      new THREE.MeshStandardMaterial({ color: 0xc26534, roughness: 0.85, metalness: 0.05 }),
    );
    tier2.position.y = 2.2 * hScale;
    tier2.castShadow = true;
    g.add(tier1, tier2);
  } else if (obs.kind === 'glacier') {
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0x8be2ff,
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 1.0,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.35,
    });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(r3 * 0.92, 4.4 * hScale, 6), iceMat);
    spire.position.y = 2.0 * hScale;
    spire.castShadow = true;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(r3 * 0.55, 2.8 * hScale, 5), iceMat);
    shard.position.set(r3 * 0.45, 1.2 * hScale, -r3 * 0.3);
    shard.rotation.z = -0.34;
    shard.castShadow = true;
    g.add(spire, shard);
  } else if (obs.kind === 'coral') {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(r3 * 0.25, r3 * 0.38, 2.2 * hScale, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f514a, roughness: 0.7 }),
    );
    stem.position.y = 1.0 * hScale;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(r3 * 0.98, r3 * 0.42, 0.7 * hScale, 10),
      new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.75, roughness: 0.4 }),
    );
    cap.position.y = 2.25 * hScale;
    cap.castShadow = true;
    g.add(stem, cap);
  } else if (obs.kind === 'obsidian') {
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x261d24, roughness: 0.42, metalness: 0.4 });
    for (let k = 0; k < 2; k += 1) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(r3 * (k === 0 ? 0.85 : 0.5), 4.6 * hScale * (k === 0 ? 1 : 0.7), 5), darkStone);
      spire.position.set(k * r3 * 0.4, 1.8 * hScale, -k * r3 * 0.35);
      spire.rotation.set(k * 0.15, k * 0.8, k * -0.25);
      spire.castShadow = true;
      g.add(spire);
    }
  } else {
    // Archive architectural pylon
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(r3 * 0.95, 5.4, r3 * 0.95),
      new THREE.MeshStandardMaterial({ color: 0x253247, metalness: 0.78, roughness: 0.28 }),
    );
    pylon.position.y = 2.6;
    pylon.castShadow = true;
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(r3 * 1.05, 0.28, r3 * 1.05),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.8 }),
    );
    collar.position.y = 4.6;
    g.add(pylon, collar);
  }

  g.position.set(obs.x * SURFACE_TO_3D, yBase, obs.y * SURFACE_TO_3D);
  g.rotation.y = obs.angle ?? 0;
  return g;
}

export function buildSurfaceNode3D(node, yBase) {
  const g = new THREE.Group();
  g.position.set(node.x * SURFACE_TO_3D, yBase, node.y * SURFACE_TO_3D);

  const colorHex = node.isNexus
    ? 0xfbbf24
    : node.isRelay
      ? 0xf59e0b
      : node.kind === 'fuel'
        ? 0xfb923c
        : node.kind === 'bio'
          ? 0x34d399
          : 0x38bdf8;

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    emissive: colorHex,
    emissiveIntensity: node.isRelay || node.isNexus ? 2.25 : 1.7,
    roughness: 0.25,
    metalness: 0.3,
  });

  if (node.isRelay || node.isNexus) {
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.75, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.35 }),
    );
    plinth.position.y = 0.45;
    plinth.castShadow = true;
    g.add(plinth);

    const obelisk = new THREE.Mesh(
      new THREE.OctahedronGeometry(node.isNexus ? 1.85 : 1.35, 0),
      coreMat,
    );
    obelisk.scale.set(0.85, 2.25, 0.85);
    obelisk.position.y = 3.5;
    g.add(obelisk);

    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 10, 32), coreMat);
    ringA.position.y = 3.5;
    g.add(ringA);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.11, 10, 28), coreMat);
    ringB.position.y = 3.5;
    ringB.rotation.x = Math.PI / 2;
    g.add(ringB);

    // Tall skyward triangulation laser column (visible once activated!)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.65, 95, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    beam.position.y = 48;
    beam.visible = node.collected;
    g.add(beam);

    g.userData = { obelisk, ringA, ringB, beam, coreMat, colorHex };
  } else {
    // Faceted cluster of 3 glowing crystals / pods protruding from dark rock base
    const base = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.45, 0),
      new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.85 }),
    );
    base.scale.set(1.2, 0.55, 1.2);
    base.position.y = 0.35;
    base.receiveShadow = true;
    g.add(base);

    const crystals = [];
    for (let k = 0; k < 3; k += 1) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(k === 0 ? 0.95 : 0.62, 0), coreMat);
      crystal.scale.set(0.65, k === 0 ? 1.9 : 1.45, 0.65);
      crystal.position.set((k - 1) * 0.72, k === 0 ? 1.45 : 1.0, (k === 2 ? -0.5 : 0.35));
      crystal.rotation.set(0.15 * k, k * 1.1, (k - 1) * 0.28);
      crystal.castShadow = true;
      g.add(crystal);
      crystals.push(crystal);
    }

    const pingRing = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.25, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
    );
    pingRing.rotation.x = -Math.PI / 2;
    pingRing.position.y = 0.2;
    g.add(pingRing);

    g.userData = { crystals, pingRing, coreMat, colorHex };
  }

  return g;
}
