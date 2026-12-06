// Procedural 3D Cygnus-Prime star shader, Fresnel planetary atmospheres, banded rings & Silent Archive Dyson torus.

import * as THREE from '../../../vendor/three.module.min.js';
import { SPACE_TO_3D } from '../../config.js';
import { STAR_DEF } from '../../world/starSystemData.js';
import { generatePlanetMaps, generateRingBandTexture } from '../planetTextures.js';

function applyRadialRingUVs(geo, innerR, outerR) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = Math.max(0.001, outerR - innerR);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    const t = Math.max(0, Math.min(1, (r - innerR) / span));
    uv.setXY(i, t, 0.5);
  }
  uv.needsUpdate = true;
}

export function createAtmosphereShell(radius, hexColor, intensity = 1.35) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uIntensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal + vec3(1e-5));
        vViewDir = normalize(-mvPos.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float rim = clamp(0.65 - dot(normalize(vNormalView + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))), 0.0, 1.0);
        float glow = pow(max(0.0001, rim), 2.3) * uIntensity;
        gl_FragColor = vec4(uColor * glow, clamp(glow, 0.0, 0.85));
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 28), mat);
}

export function createStar3D() {
  const group = new THREE.Group();
  group.name = 'Cygnus_Prime_Star';
  const r3d = STAR_DEF.radius * SPACE_TO_3D;

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNorm;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal + vec3(1e-5));
        vViewDir = normalize(-mvPos.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vPos;
      varying vec3 vNorm;
      varying vec3 vViewDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 p = normalize(vPos + vec3(1e-5)) * 3.8;
        float n1 = noise(p + vec3(uTime * 0.22, -uTime * 0.14, uTime * 0.1));
        float n2 = noise(p * 2.4 - vec3(uTime * 0.35, uTime * 0.25, 0.0));
        float plasma = clamp(n1 * 0.6 + n2 * 0.4, 0.0, 1.0);
        float edge = 1.0 - clamp(dot(normalize(vNorm + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))), 0.0, 1.0);

        vec3 core = mix(vec3(1.5, 0.55, 0.08), vec3(2.8, 2.35, 1.35), smoothstep(0.28, 0.88, plasma));
        core += vec3(1.2, 0.6, 0.12) * pow(max(0.0001, edge), 2.2);
        gl_FragColor = vec4(core, 1.0);
      }
    `,
  });

  const photosphere = new THREE.Mesh(new THREE.SphereGeometry(r3d, 48, 36), starMat);
  group.add(photosphere);

  const coronaHalo = createAtmosphereShell(r3d * 1.36, 0xffaa33, 1.6);
  group.add(coronaHalo);

  // Arching solar magnetic prominence loops
  const loopMat = new THREE.MeshBasicMaterial({
    color: 0xffb703,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const loops = [];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * r3d * 0.94, 0.4, Math.sin(a) * r3d * 0.94),
      new THREE.Vector3(Math.cos(a + 0.32) * r3d * 1.38, (i % 2 === 0 ? 1 : -1) * 2.4, Math.sin(a + 0.32) * r3d * 1.38),
      new THREE.Vector3(Math.cos(a + 0.62) * r3d * 0.94, -0.4, Math.sin(a + 0.62) * r3d * 0.94),
    );
    const loop = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.14, 6, false), loopMat);
    group.add(loop);
    loops.push(loop);
  }

  // Coronal Harvest Zone boundary (350 Gm) & Danger limit (175 Gm) rings
  const harvestRing = new THREE.Mesh(
    new THREE.RingGeometry(STAR_DEF.coronaRadius * SPACE_TO_3D - 0.12, STAR_DEF.coronaRadius * SPACE_TO_3D + 0.12, 96),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
  );
  harvestRing.rotation.x = -Math.PI / 2;
  group.add(harvestRing);

  const dangerRing = new THREE.Mesh(
    new THREE.RingGeometry(STAR_DEF.dangerRadius * SPACE_TO_3D - 0.12, STAR_DEF.dangerRadius * SPACE_TO_3D + 0.12, 72),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }),
  );
  dangerRing.rotation.x = -Math.PI / 2;
  group.add(dangerRing);

  return {
    group,
    update(time) {
      starMat.uniforms.uTime.value = time;
      photosphere.rotation.y = time * 0.08;
      for (let i = 0; i < loops.length; i += 1) {
        loops[i].rotation.y = time * 0.05;
        const pulse = 1 + Math.sin(time * 2.0 + i * 1.5) * 0.05;
        loops[i].scale.setScalar(pulse);
      }
    },
  };
}

export function createPlanet3D(planetDef) {
  const group = new THREE.Group();
  group.name = `Planet_${planetDef.id}`;
  const r3d = planetDef.radius * SPACE_TO_3D;
  const maps = generatePlanetMaps(planetDef);

  if (planetDef.id === 'silent-archive') {
    // Colossal Multi-Ring Precursor Dyson Megastructure
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      map: maps.map,
      bumpMap: maps.bumpMap,
      bumpScale: 0.12,
      emissiveMap: maps.emissiveMap,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 1.5,
      metalness: 0.72,
      roughness: 0.34,
    });

    const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(r3d * 1.15, r3d * 0.16, 18, 56), chassisMat);
    outerTorus.rotation.x = Math.PI * 0.38;
    group.add(outerTorus);

    const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(r3d * 0.78, r3d * 0.1, 14, 48), chassisMat);
    innerTorus.rotation.y = Math.PI * 0.28;
    innerTorus.rotation.x = -0.35;
    group.add(innerTorus);

    // 8 architectural pylon ribs jutting around outer megastructure ring
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.8), pylonMat);
      pylon.position.set(Math.cos(a) * r3d * 1.32, Math.sin(a) * r3d * 1.32, 0);
      pylon.lookAt(0, 0, 0);
      outerTorus.add(pylon);
    }

    const coreOrb = new THREE.Mesh(
      new THREE.SphereGeometry(r3d * 0.36, 24, 20),
      new THREE.MeshStandardMaterial({
        color: 0x1a1508,
        emissive: 0xfbbf24,
        emissiveIntensity: 2.35,
        roughness: 0.2,
      }),
    );
    group.add(coreOrb);

    const phaseVeil = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r3d * 1.58, 1),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.38,
      }),
    );
    group.add(phaseVeil);

    return {
      group,
      sphere: outerTorus,
      innerTorus,
      coreOrb,
      phaseVeil,
      moons: [],
      update(pState, locksCount, time) {
        const unlocked = locksCount >= pState.requiresLocks;
        outerTorus.rotation.z = time * 0.18;
        innerTorus.rotation.z = -time * 0.32;
        phaseVeil.visible = !unlocked;
        phaseVeil.rotation.y = time * 0.22;
        coreOrb.material.emissive.setHex(unlocked ? 0xfbbf24 : 0x38bdf8);
        coreOrb.material.emissiveIntensity = unlocked ? 2.8 + Math.sin(time * 4) * 0.35 : 1.1;
      },
    };
  }

  const planetMat = new THREE.MeshStandardMaterial({
    map: maps.map,
    bumpMap: maps.bumpMap,
    bumpScale: planetDef.id === 'helios-4' ? 0.24 : 0.16,
    emissiveMap: maps.emissiveMap,
    emissive: new THREE.Color(planetDef.id === 'nyx-17' ? 0xff6b1a : planetDef.id === 'vesper-9' ? 0x38bdf8 : 0x34d399),
    emissiveIntensity: planetDef.id === 'nyx-17' ? 1.85 : 1.1,
    roughness: planetDef.id === 'vesper-9' ? 0.34 : 0.72,
    metalness: 0.08,
  });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(r3d, 56, 40), planetMat);
  group.add(sphere);

  const atmo = createAtmosphereShell(r3d * 1.16, planetDef.colors.atmoHex, 1.3);
  group.add(atmo);

  if (planetDef.colors.ring) {
    const innerR = planetDef.colors.ring.inner * SPACE_TO_3D;
    const outerR = planetDef.colors.ring.outer * SPACE_TO_3D;
    const rGeo = new THREE.RingGeometry(innerR, outerR, 72, 2);
    applyRadialRingUVs(rGeo, innerR, outerR);
    const ringMat = new THREE.MeshBasicMaterial({
      map: generateRingBandTexture(planetDef.colors.ring.color),
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(rGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2 + planetDef.colors.ring.tiltX;
    ringMesh.rotation.z = planetDef.colors.ring.tiltZ;
    group.add(ringMesh);
  }

  // Orbiting Moon Meshes
  const moonMeshes = [];
  for (const m of planetDef.moons) {
    const mMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(m.radius * SPACE_TO_3D, 2),
      new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.85, metalness: 0.08 }),
    );
    group.add(mMesh);
    moonMeshes.push({ mesh: mMesh, def: m });
  }

  return {
    group,
    sphere,
    moons: moonMeshes,
    update(pState, _locksCount, time) {
      sphere.rotation.y = time * 0.14;
      for (let i = 0; i < moonMeshes.length; i += 1) {
        const mm = moonMeshes[i];
        const mState = pState.moons[i] ?? mm.def;
        const d3 = mState.dist * SPACE_TO_3D;
        mm.mesh.position.set(Math.cos(mState.angle) * d3, Math.sin(mState.angle * 0.7) * 0.65, Math.sin(mState.angle) * d3);
        mm.mesh.rotation.y = time * 0.4;
      }
    },
  };
}
