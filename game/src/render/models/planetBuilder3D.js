// Procedural 3D Cygnus-Prime star & flare sprite, terminator-lit Fresnel atmospheres, cloud decks, rings & Silent Archive Citadel.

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

function createStarFlareTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
  g.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
  g.addColorStop(0.24, 'rgba(255, 198, 92, 0.58)');
  g.addColorStop(0.55, 'rgba(249, 115, 22, 0.16)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
      uSunWorld: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal + vec3(1e-5));
        vec4 mvPos = viewMatrix * wp;
        vNormalView = normalize(normalMatrix * normal + vec3(1e-5));
        vViewDir = normalize(-mvPos.xyz + vec3(1e-5));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform vec3 uSunWorld;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        float rim = clamp(0.68 - dot(normalize(vNormalView + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))), 0.0, 1.0);
        vec3 toSun = normalize(uSunWorld - vWorldPos + vec3(1e-5));
        float dayTerm = clamp(dot(normalize(vWorldNormal + vec3(1e-5)), toSun) * 0.6 + 0.52, 0.18, 1.0);
        float glow = pow(max(0.0001, rim), 2.2) * uIntensity * dayTerm;
        gl_FragColor = vec4(uColor * glow, clamp(glow, 0.0, 0.88));
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 44, 32), mat);
}

export function createStar3D() {
  const group = new THREE.Group();
  group.name = 'Cygnus_Prime_Star';
  const r3d = STAR_DEF.radius * SPACE_TO_3D * 1.15;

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
        vec3 p = normalize(vPos + vec3(1e-5)) * 4.2;
        float n1 = noise(p + vec3(uTime * 0.24, -uTime * 0.14, uTime * 0.12));
        float n2 = noise(p * 2.5 - vec3(uTime * 0.38, uTime * 0.28, 0.0));
        float plasma = clamp(n1 * 0.58 + n2 * 0.42, 0.0, 1.0);
        float edge = 1.0 - clamp(dot(normalize(vNorm + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))), 0.0, 1.0);

        vec3 core = mix(vec3(1.55, 0.52, 0.08), vec3(2.9, 2.45, 1.42), smoothstep(0.24, 0.88, plasma));
        core += vec3(1.35, 0.65, 0.14) * pow(max(0.0001, edge), 2.1);
        gl_FragColor = vec4(core, 1.0);
      }
    `,
  });

  const photosphere = new THREE.Mesh(new THREE.SphereGeometry(r3d, 52, 38), starMat);
  group.add(photosphere);

  const coronaHalo = createAtmosphereShell(r3d * 1.4, 0xffaa33, 1.75);
  group.add(coronaHalo);

  // Soft volumetric radial corona glow billboard sprite
  const coronaSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createStarFlareTexture(),
      color: 0xffd27d,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  coronaSprite.scale.set(r3d * 4.4, r3d * 4.4, 1);
  group.add(coronaSprite);

  // 6 Arching solar magnetic prominence loops
  const loopMat = new THREE.MeshBasicMaterial({
    color: 0xffb703,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const loops = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * r3d * 0.94, 0.45, Math.sin(a) * r3d * 0.94),
      new THREE.Vector3(Math.cos(a + 0.34) * r3d * 1.44, (i % 2 === 0 ? 1 : -1) * 2.8, Math.sin(a + 0.34) * r3d * 1.44),
      new THREE.Vector3(Math.cos(a + 0.68) * r3d * 0.94, -0.45, Math.sin(a + 0.68) * r3d * 0.94),
    );
    const loop = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.14, 6, false), loopMat);
    group.add(loop);
    loops.push(loop);
  }

  // Dashed Coronal Harvest Zone (350 Gm) & Danger Limit (175 Gm) orbital telemetry rings
  const makeDashedCircle = (radiusGm, colorHex, opacity, dashSize, gapSize) => {
    const r = radiusGm * SPACE_TO_3D;
    const pts = [];
    for (let i = 0; i <= 128; i += 1) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(
      geo,
      new THREE.LineDashedMaterial({ color: colorHex, transparent: true, opacity, dashSize, gapSize }),
    );
    line.computeLineDistances();
    return line;
  };
  group.add(makeDashedCircle(STAR_DEF.coronaRadius, 0xfbbf24, 0.34, 1.8, 1.1));
  group.add(makeDashedCircle(STAR_DEF.dangerRadius, 0xf97316, 0.48, 1.1, 0.8));

  return {
    group,
    update(time) {
      starMat.uniforms.uTime.value = time;
      photosphere.rotation.y = time * 0.08;
      coronaSprite.scale.setScalar(r3d * (4.35 + Math.sin(time * 2.4) * 0.18));
      for (let i = 0; i < loops.length; i += 1) {
        loops[i].rotation.y = time * 0.05;
        const pulse = 1 + Math.sin(time * 2.0 + i * 1.4) * 0.05;
        loops[i].scale.setScalar(pulse);
      }
    },
  };
}

export function createPlanet3D(planetDef) {
  const group = new THREE.Group();
  group.name = `Planet_${planetDef.id}`;
  // Hero planetary scale (1.28x visual multiplier) for immediate 1-frame readability
  const r3d = planetDef.radius * SPACE_TO_3D * 1.28;
  const maps = generatePlanetMaps(planetDef);

  if (planetDef.id === 'silent-archive') {
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x3b4d68,
      map: maps.map,
      bumpMap: maps.bumpMap,
      bumpScale: 0.15,
      emissiveMap: maps.emissiveMap,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 1.65,
      metalness: 0.78,
      roughness: 0.28,
    });
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, metalness: 0.88, roughness: 0.22 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xfbbf24, emissiveIntensity: 1.75, metalness: 0.7, roughness: 0.25 });

    const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(r3d * 1.16, r3d * 0.15, 20, 64), chassisMat);
    outerTorus.rotation.x = Math.PI * 0.38;
    group.add(outerTorus);

    // 12 architectural buttress towers + 4 cardinal relay receiver spires
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const isCardinal = i % 3 === 0;
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(isCardinal ? 0.65 : 0.42, isCardinal ? 0.65 : 0.42, isCardinal ? 3.2 : 1.9),
        isCardinal ? goldMat : pylonMat,
      );
      tower.position.set(Math.cos(a) * r3d * 1.32, Math.sin(a) * r3d * 1.32, 0);
      tower.lookAt(0, 0, 0);
      outerTorus.add(tower);
    }

    const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(r3d * 0.78, r3d * 0.095, 16, 52), chassisMat);
    innerTorus.rotation.y = Math.PI * 0.28;
    innerTorus.rotation.x = -0.35;
    group.add(innerTorus);

    // Inner harmonic astrolabe ring
    const coreCage = new THREE.Mesh(new THREE.TorusGeometry(r3d * 0.54, 0.12, 10, 42), goldMat);
    coreCage.rotation.x = -Math.PI * 0.25;
    group.add(coreCage);

    const coreOrb = new THREE.Mesh(
      new THREE.SphereGeometry(r3d * 0.34, 28, 22),
      new THREE.MeshStandardMaterial({
        color: 0x1a1508,
        emissive: 0xfbbf24,
        emissiveIntensity: 2.55,
        roughness: 0.18,
      }),
    );
    group.add(coreOrb);

    const coreHalo = createAtmosphereShell(r3d * 0.65, 0xfbbf24, 1.5);
    group.add(coreHalo);

    const phaseVeil = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r3d * 1.56, 1),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.42,
      }),
    );
    group.add(phaseVeil);

    return {
      group,
      r3d,
      sphere: outerTorus,
      innerTorus,
      coreOrb,
      phaseVeil,
      moons: [],
      update(pState, locksCount, time) {
        const unlocked = locksCount >= pState.requiresLocks;
        outerTorus.rotation.z = time * 0.18;
        innerTorus.rotation.z = -time * 0.32;
        coreCage.rotation.y = time * 0.45;
        phaseVeil.visible = !unlocked;
        phaseVeil.rotation.y = time * 0.22;
        coreOrb.material.emissive.setHex(unlocked ? 0xfbbf24 : 0x38bdf8);
        coreOrb.material.emissiveIntensity = unlocked ? 2.9 + Math.sin(time * 4) * 0.35 : 1.15;
      },
    };
  }

  const planetMat = new THREE.MeshStandardMaterial({
    map: maps.map,
    bumpMap: maps.bumpMap,
    bumpScale: planetDef.id === 'helios-4' ? 0.28 : 0.18,
    roughnessMap: maps.roughnessMap,
    emissiveMap: maps.emissiveMap,
    emissive: new THREE.Color(planetDef.id === 'nyx-17' ? 0xff6b1a : planetDef.id === 'vesper-9' ? 0x38bdf8 : 0x34d399),
    emissiveIntensity: planetDef.id === 'nyx-17' ? 1.95 : 1.18,
    roughness: 0.85,
    metalness: 0.08,
  });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(r3d, 64, 44), planetMat);
  group.add(sphere);

  // Rotating cloud/dust atmospheric deck for planets with atmosphere
  let cloudSphere = null;
  if (planetDef.id === 'vesper-9' || planetDef.id === 'aurelia' || planetDef.id === 'helios-4') {
    cloudSphere = new THREE.Mesh(
      new THREE.SphereGeometry(r3d * 1.028, 48, 32),
      new THREE.MeshStandardMaterial({
        map: maps.cloudMap,
        transparent: true,
        opacity: planetDef.id === 'vesper-9' ? 0.72 : 0.55,
        depthWrite: false,
        roughness: 0.9,
      }),
    );
    group.add(cloudSphere);
  }

  const atmo = createAtmosphereShell(r3d * 1.18, planetDef.colors.atmoHex, 1.45);
  group.add(atmo);

  if (planetDef.colors.ring) {
    const innerR = planetDef.colors.ring.inner * SPACE_TO_3D * 1.24;
    const outerR = planetDef.colors.ring.outer * SPACE_TO_3D * 1.24;
    const rGeo = new THREE.RingGeometry(innerR, outerR, 84, 2);
    applyRadialRingUVs(rGeo, innerR, outerR);
    const ringMat = new THREE.MeshBasicMaterial({
      map: generateRingBandTexture(planetDef.colors.ring.color),
      transparent: true,
      opacity: 0.92,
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
      new THREE.IcosahedronGeometry(m.radius * SPACE_TO_3D * 1.18, 2),
      new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.85, metalness: 0.1 }),
    );
    group.add(mMesh);
    moonMeshes.push({ mesh: mMesh, def: m });
  }

  return {
    group,
    r3d,
    sphere,
    moons: moonMeshes,
    update(pState, _locksCount, time) {
      sphere.rotation.y = time * 0.14;
      if (cloudSphere) cloudSphere.rotation.y = time * 0.19;
      for (let i = 0; i < moonMeshes.length; i += 1) {
        const mm = moonMeshes[i];
        const mState = pState.moons[i] ?? mm.def;
        const d3 = mState.dist * SPACE_TO_3D * 1.22;
        mm.mesh.position.set(Math.cos(mState.angle) * d3, Math.sin(mState.angle * 0.7) * 0.85, Math.sin(mState.angle) * d3);
        mm.mesh.rotation.y = time * 0.4;
      }
    },
  };
}
