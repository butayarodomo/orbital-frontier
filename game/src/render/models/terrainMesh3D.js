// Sculpted 3D planetary terrain with slope-aware vertex shading, fog-exempt sky monuments, & multi-part biome props.

import * as THREE from '../../../vendor/three.module.min.js';
import { SURFACE_HEIGHT, SURFACE_TO_3D, SURFACE_WIDTH } from '../../config.js';
import { clamp } from '../../core/random.js';
import { evaluateSurfaceHeight, evaluateSurfaceNormal } from '../../world/planetaryTerrain.js';
import { PLANET_DEFS } from '../../world/starSystemData.js';
import { createBiomeTerrainMaps } from '../hullTextures.js';
import { generatePlanetMaps, generateRingBandTexture } from '../planetTextures.js';

const BIOME_GRADES = {
  'helios-4': {
    low: new THREE.Color('#61240e'),
    mid: new THREE.Color('#c76b35'),
    high: new THREE.Color('#f4b477'),
    cliff: new THREE.Color('#4d1c0c'),
    skyTop: '#160c1a',
    skyHorizon: '#a84920',
    sunColor: '#ffd480',
    fog: '#5e2715',
  },
  'vesper-9': {
    low: new THREE.Color('#0d2c4f'),
    mid: new THREE.Color('#3074ad'),
    high: new THREE.Color('#cde9ff'),
    cliff: new THREE.Color('#133a61'),
    skyTop: '#040a18',
    skyHorizon: '#164c78',
    sunColor: '#a5f3fc',
    fog: '#0f2e4d',
  },
  aurelia: {
    low: new THREE.Color('#042422'),
    mid: new THREE.Color('#0f6e62'),
    high: new THREE.Color('#3de0a3'),
    cliff: new THREE.Color('#073835'),
    skyTop: '#031218',
    skyHorizon: '#0e524e',
    sunColor: '#6ee7b7',
    fog: '#082c2a',
  },
  'nyx-17': {
    low: new THREE.Color('#1a1016'),
    mid: new THREE.Color('#38242d'),
    high: new THREE.Color('#64434e'),
    cliff: new THREE.Color('#24151b'),
    skyTop: '#0d050a',
    skyHorizon: '#591b12',
    sunColor: '#ff7a29',
    fog: '#260d10',
  },
  'silent-archive': {
    low: new THREE.Color('#0c1322'),
    mid: new THREE.Color('#223047'),
    high: new THREE.Color('#53647d'),
    cliff: new THREE.Color('#162033'),
    skyTop: '#02040a',
    skyHorizon: '#1a2b4c',
    sunColor: '#fbbf24',
    fog: '#080e1a',
  },
};

function createSoftBeamShader(hexColor) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: 0.72 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal + vec3(1e-5));
        vViewDir = normalize(-mvPos.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float facing = abs(dot(normalize(vNormalView + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))));
        float soft = pow(max(0.0001, facing), 1.65);
        float heightFade = smoothstep(1.0, 0.15, vUv.y) * smoothstep(0.0, 0.08, vUv.y);
        float alpha = soft * heightFade * uOpacity;
        gl_FragColor = vec4(mix(uColor, vec3(1.0), soft * 0.45) * 1.4, clamp(alpha, 0.0, 0.85));
      }
    `,
  });
}

export function buildTerrainMesh3D(surface) {
  const grade = BIOME_GRADES[surface.planetId] ?? BIOME_GRADES['helios-4'];
  const segX = 116;
  const segZ = 82;
  const worldW = SURFACE_WIDTH * SURFACE_TO_3D;
  const worldH = SURFACE_HEIGHT * SURFACE_TO_3D;

  const geo = new THREE.PlaneGeometry(worldW, worldH, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(worldW * 0.5, 0, worldH * 0.5);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();
  const nrm = { x: 0, y: 1, z: 0 };

  for (let i = 0; i < pos.count; i += 1) {
    const wx = pos.getX(i);
    const wz = pos.getZ(i);
    const gx = wx / SURFACE_TO_3D;
    const gy = wz / SURFACE_TO_3D;
    const h = evaluateSurfaceHeight(surface, gx, gy);
    pos.setY(i, h);

    evaluateSurfaceNormal(surface, gx, gy, nrm);
    const slope = clamp((1 - nrm.y) * 3.8, 0, 1);

    const t = clamp((h + 3.8) / 7.6, 0, 1);
    if (t < 0.45) {
      col.copy(grade.low).lerp(grade.mid, t / 0.45);
    } else {
      col.copy(grade.mid).lerp(grade.high, (t - 0.45) / 0.55);
    }
    col.lerp(grade.cliff, slope * 0.55);

    if (surface.planetId === 'nyx-17' && h < -2.6) {
      col.setHex(0xff6b1a);
    } else if (surface.planetId === 'vesper-9' && h < -2.1) {
      col.setHex(0x38bdf8);
    } else if (surface.planetId === 'silent-archive' && h < -1.1) {
      col.setHex(0xf59e0b);
    } else {
      const ao = 0.78 + 0.22 * t;
      col.multiplyScalar(ao);
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const detailMaps = createBiomeTerrainMaps(surface.planetId, surface.seed);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailMaps.map,
    bumpMap: detailMaps.bumpMap,
    bumpScale: surface.planetId === 'silent-archive' ? 0.14 : 0.28,
    roughness: surface.planetId === 'vesper-9' ? 0.34 : surface.planetId === 'silent-archive' ? 0.38 : 0.88,
    metalness: surface.planetId === 'silent-archive' ? 0.68 : 0.08,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  // Celestial biome sky dome (fog: false so horizon & sky stay crystal crisp)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(grade.skyTop) },
      uHorizon: { value: new THREE.Color(grade.skyHorizon) },
      uSunColor: { value: new THREE.Color(grade.sunColor) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.22, -0.86).normalize() },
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
        float h = clamp(d.y * 1.15 + 0.08, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(max(0.0001, h), 0.62));
        float s = clamp(dot(d, normalize(uSunDir + vec3(1e-5))), 0.0, 1.0);
        col += uSunColor * (pow(max(0.0001, s), 180.0) * 1.55 + pow(max(0.0001, s), 5.0) * 0.34);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(540, 36, 22), skyMat);
  skyDome.position.set(worldW * 0.5, 0, worldH * 0.5);

  // Horizon sky spectacles (fog: false!)
  let skyMonument = null;
  if (surface.planetId === 'vesper-9') {
    skyMonument = new THREE.Group();
    const vesperDef = PLANET_DEFS.find((p) => p.id === 'vesper-9');
    const vMaps = generatePlanetMaps(vesperDef);
    const moonBody = new THREE.Mesh(
      new THREE.SphereGeometry(32, 36, 24),
      new THREE.MeshBasicMaterial({ map: vMaps.map, color: 0xbae6fd, fog: false }),
    );
    const rGeo = new THREE.RingGeometry(42, 66, 64, 2);
    const posR = rGeo.attributes.position;
    const uvR = rGeo.attributes.uv;
    for (let i = 0; i < posR.count; i += 1) {
      const rr = Math.hypot(posR.getX(i), posR.getY(i));
      uvR.setXY(i, clamp((rr - 42) / 24, 0, 1), 0.5);
    }
    const moonRing = new THREE.Mesh(
      rGeo,
      new THREE.MeshBasicMaterial({
        map: generateRingBandTexture('#a5d8ff'),
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    moonRing.rotation.x = Math.PI * 0.36;
    moonRing.rotation.z = -0.32;
    const smallMoon = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false }),
    );
    smallMoon.position.set(-56, 18, 12);
    skyMonument.add(moonBody, moonRing, smallMoon);
    skyMonument.position.set(worldW * 0.55, 44, -128);
  } else if (surface.planetId === 'helios-4') {
    skyMonument = new THREE.Group();
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(16, 28, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe49e, fog: false }),
    );
    const flareC = document.createElement('canvas');
    flareC.width = 128;
    flareC.height = 128;
    const fCtx = flareC.getContext('2d');
    const fg = fCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
    fg.addColorStop(0, 'rgba(255, 228, 158, 0.85)');
    fg.addColorStop(0.45, 'rgba(245, 158, 11, 0.28)');
    fg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    fCtx.fillStyle = fg;
    fCtx.fillRect(0, 0, 128, 128);
    const flareTex = new THREE.CanvasTexture(flareC);
    flareTex.colorSpace = THREE.SRGBColorSpace;
    const sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: flareTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    sunHalo.scale.set(78, 78, 1);
    skyMonument.add(sunDisc, sunHalo);
    skyMonument.position.set(worldW * 0.64, 34, -135);
  } else if (surface.planetId === 'aurelia') {
    skyMonument = new THREE.Group();
    const m1 = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 18), new THREE.MeshBasicMaterial({ color: 0x6ee7b7, fog: false }));
    const m2 = new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14), new THREE.MeshBasicMaterial({ color: 0x99f6e4, fog: false }));
    m2.position.set(-34, 14, 10);
    skyMonument.add(m1, m2);
    skyMonument.position.set(worldW * 0.62, 44, -125);
  } else if (surface.planetId === 'silent-archive') {
    skyMonument = new THREE.Mesh(
      new THREE.TorusGeometry(235, 5.2, 12, 72, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x64748b, fog: false }),
    );
    skyMonument.position.set(worldW * 0.5, -16, worldH * 0.5);
    skyMonument.rotation.y = Math.PI * 0.25;
  }

  return { mesh, skyDome, skyMonument, fogColor: grade.fog };
}

export function buildObstacleProp3D(obs, yBase) {
  const g = new THREE.Group();
  const r3 = obs.r * SURFACE_TO_3D;
  const hScale = obs.heightScale ?? 1.0;

  if (obs.kind === 'mesa') {
    const stoneDark = new THREE.MeshStandardMaterial({ color: 0x873818, roughness: 0.92, metalness: 0.04 });
    const stoneMid = new THREE.MeshStandardMaterial({ color: 0xb85b2c, roughness: 0.88, metalness: 0.04 });
    const stoneTop = new THREE.MeshStandardMaterial({ color: 0xd98048, roughness: 0.84, metalness: 0.04 });
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.85, r3 * 1.12, 1.9 * hScale, 8), stoneDark);
    tier1.position.y = 0.85 * hScale;
    tier1.castShadow = true;
    tier1.receiveShadow = true;
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.56, r3 * 0.82, 1.45 * hScale, 7), stoneMid);
    tier2.position.set(r3 * 0.08, 2.25 * hScale, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.38, r3 * 0.52, 0.85 * hScale, 6), stoneTop);
    cap.position.set(r3 * 0.08, 3.25 * hScale, 0);
    g.add(tier1, tier2, cap);
    // Occasional sandstone canyon arch on larger mesas
    if ((obs.id ?? Math.round(obs.x)) % 5 === 0) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(r3 * 0.72, r3 * 0.16, 7, 16, Math.PI), stoneMid);
      arch.position.set(-r3 * 0.75, 0.2, 0);
      g.add(arch);
    }
  } else if (obs.kind === 'glacier') {
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0x9be9ff,
      roughness: 0.16,
      metalness: 0.06,
      clearcoat: 1.0,
      emissive: 0x0e4f75,
      emissiveIntensity: 0.42,
    });
    const baseCollar = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r3 * 0.95, 0),
      new THREE.MeshStandardMaterial({ color: 0x3b6c94, roughness: 0.62 }),
    );
    baseCollar.scale.set(1.2, 0.42, 1.2);
    baseCollar.position.y = 0.35;
    g.add(baseCollar);
    for (let s = 0; s < 4; s += 1) {
      const ang = (s / 4) * Math.PI * 2 + 0.4;
      const hMul = s === 0 ? 1.0 : 0.62 - s * 0.08;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, r3 * (0.48 - s * 0.06), 4.6 * hScale * hMul, 5), iceMat);
      spire.position.set(Math.cos(ang) * r3 * 0.32 * (s > 0 ? 1 : 0), 1.9 * hScale * hMul, Math.sin(ang) * r3 * 0.32 * (s > 0 ? 1 : 0));
      spire.rotation.set((s - 1) * 0.16, ang, (s % 2 === 0 ? 1 : -1) * 0.22);
      spire.castShadow = true;
      g.add(spire);
    }
  } else if (obs.kind === 'coral') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x0f514a, roughness: 0.72 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.85, roughness: 0.38 });
    for (let k = 0; k < 2; k += 1) {
      const sc = k === 0 ? 1.0 : 0.62;
      const offX = k === 0 ? 0 : r3 * 0.55;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.2 * sc, r3 * 0.34 * sc, 2.4 * hScale * sc, 8), stemMat);
      stem.position.set(offX, 1.1 * hScale * sc, 0);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r3 * 0.92 * sc, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), capMat);
      cap.scale.y = 0.48;
      cap.position.set(offX, 2.2 * hScale * sc, 0);
      cap.castShadow = true;
      g.add(stem, cap);
    }
  } else if (obs.kind === 'obsidian') {
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x291e26, roughness: 0.42, metalness: 0.42 });
    const emberMat = new THREE.MeshStandardMaterial({ color: 0x331409, emissive: 0xf97316, emissiveIntensity: 1.5 });
    for (let k = 0; k < 4; k += 1) {
      const ang = (k / 4) * Math.PI * 2;
      const hMul = k === 0 ? 1.0 : 0.55 + (k % 2) * 0.2;
      const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(r3 * 0.34, r3 * 0.42, 4.4 * hScale * hMul, 6), darkStone);
      colMesh.position.set(Math.cos(ang) * r3 * 0.36 * (k > 0 ? 1 : 0), 1.9 * hScale * hMul, Math.sin(ang) * r3 * 0.36 * (k > 0 ? 1 : 0));
      colMesh.castShadow = true;
      g.add(colMesh);
    }
    const baseCrack = new THREE.Mesh(new THREE.RingGeometry(r3 * 0.55, r3 * 0.82, 12), emberMat);
    baseCrack.rotation.x = -Math.PI / 2;
    baseCrack.position.y = 0.14;
    g.add(baseCrack);
  } else {
    const pylon = new THREE.Mesh(
      new THREE.BoxGeometry(r3 * 0.95, 5.8, r3 * 0.95),
      new THREE.MeshStandardMaterial({ color: 0x253247, metalness: 0.8, roughness: 0.26 }),
    );
    pylon.position.y = 2.8;
    pylon.castShadow = true;
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(r3 * 1.08, 0.3, r3 * 1.08),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.85 }),
    );
    collar.position.y = 4.9;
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
    emissiveIntensity: node.isRelay || node.isNexus ? 2.35 : 1.75,
    roughness: 0.22,
    metalness: 0.35,
  });

  if (node.isRelay || node.isNexus) {
    const altarMat = new THREE.MeshStandardMaterial({ color: 0x1c283d, metalness: 0.78, roughness: 0.32 });
    const plinthA = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 3.5, 0.65, 8), altarMat);
    plinthA.position.y = 0.32;
    plinthA.castShadow = true;
    plinthA.receiveShadow = true;
    const plinthB = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 0.65, 8), altarMat);
    plinthB.position.y = 0.92;
    g.add(plinthA, plinthB);

    const runeRing = new THREE.Mesh(
      new THREE.RingGeometry(3.75, 4.1, 32),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }),
    );
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.14;
    g.add(runeRing);

    // 3 angled framing monolith fins around the central crystal
    for (let f = 0; f < 3; f += 1) {
      const a = (f / 3) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.2, 0.75), altarMat);
      pillar.position.set(Math.cos(a) * 1.85, 2.4, Math.sin(a) * 1.85);
      pillar.lookAt(0, 3.2, 0);
      pillar.castShadow = true;
      g.add(pillar);
    }

    const obelisk = new THREE.Mesh(
      new THREE.OctahedronGeometry(node.isNexus ? 1.9 : 1.4, 0),
      coreMat,
    );
    obelisk.scale.set(0.85, 2.25, 0.85);
    obelisk.position.y = 3.85;
    g.add(obelisk);

    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.13, 10, 36), coreMat);
    ringA.position.y = 3.85;
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.1, 10, 32), coreMat);
    ringB.position.y = 3.85;
    ringB.rotation.x = Math.PI / 2;
    g.add(ringA, ringB);

    // Soft Fresnel-faded skyward energy column (zero hard cylinder edges)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.95, 110, 18, 1, true),
      createSoftBeamShader(colorHex),
    );
    beam.position.y = 56;
    beam.visible = node.collected;
    g.add(beam);

    g.userData = { obelisk, ringA, ringB, beam, coreMat, colorHex };
  } else {
    const base = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.55, 0),
      new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.86 }),
    );
    base.scale.set(1.25, 0.55, 1.25);
    base.position.y = 0.35;
    base.receiveShadow = true;
    g.add(base);

    const crystals = [];
    for (let k = 0; k < 5; k += 1) {
      const ang = (k / 5) * Math.PI * 2;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(k === 0 ? 0.98 : 0.58, 0), coreMat);
      crystal.scale.set(0.62, k === 0 ? 2.05 : 1.35, 0.62);
      crystal.position.set(
        k === 0 ? 0 : Math.cos(ang) * 0.82,
        k === 0 ? 1.55 : 0.95,
        k === 0 ? 0 : Math.sin(ang) * 0.82,
      );
      crystal.rotation.set(0.18 * (k % 2), ang, (k === 0 ? 0 : 0.32));
      if (k === 0) crystal.castShadow = true;
      g.add(crystal);
      crystals.push(crystal);
    }

    const pingRing = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.38, 32),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }),
    );
    pingRing.rotation.x = -Math.PI / 2;
    pingRing.position.y = 0.22;
    g.add(pingRing);

    g.userData = { crystals, pingRing, coreMat, colorHex };
  }

  return g;
}
