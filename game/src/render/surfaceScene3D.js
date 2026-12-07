// 3D planetary surface exploration scene: sculpted heightmap, biome props, hazards, M.A.R.V. Pathfinder & LZ Lander.

import * as THREE from '../../vendor/three.module.min.js';
import { SURFACE_HEIGHT, SURFACE_TO_3D, SURFACE_WIDTH } from '../config.js';
import { createSeededRng } from '../core/random.js';
import { evaluateSurfaceHeight } from '../world/planetaryTerrain.js';
import { configureSurfaceLights } from './lightingRig.js';
import { createLanderMesh3D, createRoverMesh3D } from './models/roverMeshFactory.js';
import { buildObstacleProp3D, buildSurfaceNode3D, buildTerrainMesh3D } from './models/terrainMesh3D.js';

const BIOME_LIGHTING = {
  'helios-4': { sun: 0xffd599, sky: 0xffb36b, ground: 0x3b180b, sunInt: 2.75 },
  'vesper-9': { sun: 0xcffafe, sky: 0x7dd3fc, ground: 0x0c243d, sunInt: 2.55 },
  aurelia: { sun: 0xa7f3d0, sky: 0x5eead4, ground: 0x062925, sunInt: 2.5 },
  'nyx-17': { sun: 0xff9f68, sky: 0xfb7185, ground: 0x2a0f0a, sunInt: 2.6 },
  'silent-archive': { sun: 0xfef3c7, sky: 0x93c5fd, ground: 0x0d1526, sunInt: 2.65 },
};

function createSoftConeMaterial(hexColor, opacity = 0.45) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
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
        float along = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float alpha = soft * along * uOpacity;
        gl_FragColor = vec4(uColor * 1.25, clamp(alpha, 0.0, 0.72));
      }
    `,
  });
}

function createSoftParticleTex() {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 14);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.45, 'rgba(255, 255, 255, 0.5)');
  g.addColorStop(0.9, 'rgba(255, 255, 255, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSurfaceScene3D(vfx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 16 / 10, 0.4, 950);
  const lights = configureSurfaceLights(scene);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const roverRig = createRoverMesh3D();
  scene.add(roverRig.root);

  const landerMesh = createLanderMesh3D();
  scene.add(landerMesh);

  scene.add(vfx.sparkInst);
  scene.add(vfx.dustInst);
  scene.add(vfx.trackInst);
  scene.add(vfx.extractionLaser);

  const scanRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.0, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }),
  );
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.visible = false;
  scene.add(scanRing);

  // Deterministic ambient biome weather particles
  const particleCount = 320;
  const pPos = new Float32Array(particleCount * 3);
  const worldW = SURFACE_WIDTH * SURFACE_TO_3D;
  const worldH = SURFACE_HEIGHT * SURFACE_TO_3D;
  const pRng = createSeededRng(4242);
  for (let i = 0; i < particleCount; i += 1) {
    pPos[i * 3] = pRng() * worldW;
    pPos[i * 3 + 1] = 0.5 + pRng() * 18;
    pPos[i * 3 + 2] = pRng() * worldH;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: 0xffffff,
    map: createSoftParticleTex(),
    size: 0.72,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  scene.add(weatherPoints);

  let builtPlanetId = null;
  const nodeGroups = new Map();
  const hazardGroups = new Map();

  function clearWorldGroup() {
    nodeGroups.clear();
    hazardGroups.clear();
    while (worldGroup.children.length > 0) {
      const child = worldGroup.children.pop();
      worldGroup.remove(child);
      child.traverse?.((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
    }
  }

  function buildHazardMesh3D(haz, yBase) {
    const g = new THREE.Group();
    const r3 = haz.radius * SURFACE_TO_3D;
    g.position.set(haz.x * SURFACE_TO_3D, yBase, haz.y * SURFACE_TO_3D);

    if (haz.kind === 'dust-devil') {
      const funnel = new THREE.Mesh(
        new THREE.ConeGeometry(r3 * 0.72, 10.5, 18, 1, true),
        createSoftConeMaterial(0xd97706, 0.34),
      );
      funnel.rotation.x = Math.PI;
      funnel.position.y = 5.2;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r3 * 0.85, 0.12, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.48, depthWrite: false }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      g.add(funnel, ring);
      g.userData = { funnel };
    } else if (haz.kind === 'cryo-vent' || haz.kind === 'spore-pod') {
      const colorHex = haz.kind === 'cryo-vent' ? 0x38bdf8 : 0x34d399;
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.9, 0.95, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
      );
      base.position.y = 0.45;
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(r3 * 0.68, 9.2, 18, 1, true),
        createSoftConeMaterial(colorHex, 0.52),
      );
      plume.rotation.x = Math.PI;
      plume.position.y = 4.6;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r3 * 0.85, r3 * 0.96, 28),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.22;
      g.add(base, plume, ring);
      g.userData = { plume, ring };
    } else if (haz.kind === 'lava-pool') {
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(r3 * 0.95, 24),
        new THREE.MeshStandardMaterial({ color: 0x220804, emissive: 0xf97316, emissiveIntensity: 2.35, roughness: 0.3 }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.25;
      g.add(pool);
      g.userData = { pool };
    } else {
      const emitter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.35, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0xfbbf24, emissiveIntensity: 0.9 }),
      );
      emitter.position.y = 1.1;
      const barGeo = new THREE.CylinderGeometry(0.24, 0.24, r3, 10);
      barGeo.rotateZ(-Math.PI / 2);
      barGeo.translate(r3 * 0.5, 1.15, 0);
      const beam = new THREE.Mesh(
        barGeo,
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      g.add(emitter, beam);
      g.userData = { beam };
    }
    return g;
  }

  function rebuildPlanet(surface) {
    clearWorldGroup();
    builtPlanetId = surface.planetId;

    const terrainPack = buildTerrainMesh3D(surface);
    scene.background = new THREE.Color(terrainPack.fogColor);
    scene.fog = new THREE.FogExp2(terrainPack.fogColor, 0.0026);
    worldGroup.add(terrainPack.mesh, terrainPack.skyDome);
    if (terrainPack.skyMonument) worldGroup.add(terrainPack.skyMonument);

    const bLight = BIOME_LIGHTING[surface.planetId] ?? BIOME_LIGHTING['helios-4'];
    lights.sunKey.color.setHex(bLight.sun);
    lights.sunKey.intensity = bLight.sunInt;
    lights.hemi.color.setHex(bLight.sky);
    lights.hemi.groundColor.setHex(bLight.ground);

    const weatherColors = {
      'helios-4': 0xfbbf24,
      'vesper-9': 0xbfe8ff,
      aurelia: 0x34d399,
      'nyx-17': 0xf97316,
      'silent-archive': 0xfde68a,
    };
    weatherMat.color.setHex(weatherColors[surface.planetId] ?? 0xffffff);

    const landerH = evaluateSurfaceHeight(surface, surface.lander.x, surface.lander.y);
    landerMesh.position.set(surface.lander.x * SURFACE_TO_3D, landerH, surface.lander.y * SURFACE_TO_3D);

    for (let i = 0; i < surface.obstacles.length; i += 1) {
      const obs = surface.obstacles[i];
      obs.id = i;
      const h = evaluateSurfaceHeight(surface, obs.x, obs.y);
      worldGroup.add(buildObstacleProp3D(obs, h));
    }

    for (const node of surface.nodes) {
      const h = evaluateSurfaceHeight(surface, node.x, node.y);
      const nGroup = buildSurfaceNode3D(node, h);
      worldGroup.add(nGroup);
      nodeGroups.set(node.id, nGroup);
    }

    for (const haz of surface.hazards) {
      const h = evaluateSurfaceHeight(surface, haz.x, haz.y);
      const hGroup = buildHazardMesh3D(haz, h);
      worldGroup.add(hGroup);
      hazardGroups.set(haz.id, hGroup);
    }
  }

  return {
    scene,
    camera,

    syncAndRender(surface, econ, fxState, dt, renderFn) {
      if (builtPlanetId !== surface.planetId) {
        rebuildPlanet(surface);
      }

      const rover = surface.rover;
      const rx = rover.x * SURFACE_TO_3D;
      const rz = rover.y * SURFACE_TO_3D;

      roverRig.root.position.set(rx, rover.height + 0.08, rz);
      roverRig.root.rotation.set(rover.pitch, -rover.heading + Math.PI / 2, -rover.roll, 'YXZ');
      const cargoRatio = econ ? econ.cargo / Math.max(1, econ.maxCargo) : 0;
      roverRig.updateState(rover, cargoRatio);

      lights.sunKey.position.set(rx - 75, rover.height + 72, rz - 58);
      lights.sunKey.target.position.set(rx, rover.height, rz);

      for (const node of surface.nodes) {
        const ng = nodeGroups.get(node.id);
        if (!ng) continue;
        const ud = ng.userData;
        if (node.isRelay || node.isNexus) {
          ud.ringA.rotation.y = surface.time * (node.collected ? 2.1 : 0.7);
          ud.ringB.rotation.z = surface.time * (node.collected ? -2.4 : -0.9);
          ud.obelisk.rotation.y = surface.time * 0.8;
          ud.obelisk.position.y = 3.85 + Math.sin(surface.time * 2.2) * 0.25;
          ud.beam.visible = node.collected;
          ud.coreMat.emissiveIntensity = node.collected ? 2.85 : 1.75;
        } else {
          ng.visible = !node.collected;
          if (!node.collected) {
            ud.pingRing.visible = node.pinged;
            const sc = 1 + Math.sin(surface.time * 4.5) * 0.14;
            ud.pingRing.scale.setScalar(sc);
          }
        }
      }

      for (const haz of surface.hazards) {
        const hg = hazardGroups.get(haz.id);
        if (!hg) continue;
        if (haz.kind === 'dust-devil') {
          const hy = evaluateSurfaceHeight(surface, haz.x, haz.y);
          hg.position.set(haz.x * SURFACE_TO_3D, hy, haz.y * SURFACE_TO_3D);
          hg.userData.funnel.rotation.y = surface.time * 5.2;
        } else if (haz.kind === 'cryo-vent' || haz.kind === 'spore-pod') {
          const cyc = (surface.time + haz.phase) % haz.period;
          const active = cyc > haz.period * 0.56;
          const warn = cyc > haz.period * 0.34;
          hg.userData.plume.visible = active;
          hg.userData.plume.scale.set(1, active ? 0.85 + Math.sin(surface.time * 18) * 0.22 : 0.01, 1);
          hg.userData.ring.material.opacity = active ? 0.8 : warn ? 0.48 : 0.18;
        } else if (haz.kind === 'laser-sweep') {
          hg.userData.beam.rotation.y = -haz.angle;
        }
      }

      if (rover.scanWave) {
        scanRing.visible = true;
        scanRing.position.set(rover.scanWave.x * SURFACE_TO_3D, rover.height + 0.55, rover.scanWave.y * SURFACE_TO_3D);
        scanRing.scale.setScalar(rover.scanWave.radius * SURFACE_TO_3D);
        scanRing.material.opacity = (1 - rover.scanWave.progress) * 0.88;
      } else {
        scanRing.visible = false;
      }

      const posArr = weatherGeo.attributes.position.array;
      for (let i = 0; i < particleCount; i += 1) {
        posArr[i * 3] += dt * (surface.planetId === 'helios-4' ? 4.5 : 1.5);
        posArr[i * 3 + 1] += surface.planetId === 'nyx-17' || surface.planetId === 'aurelia' ? dt * 1.4 : -dt * 1.2;
        if (posArr[i * 3] > worldW) posArr[i * 3] = 0;
        if (posArr[i * 3 + 1] < 0.2) posArr[i * 3 + 1] = 17;
        if (posArr[i * 3 + 1] > 18) posArr[i * 3 + 1] = 0.5;
      }
      weatherGeo.attributes.position.needsUpdate = true;

      vfx.updateSurfaceFx(surface, fxState, roverRig.root, dt);

      // Cinematic 3/4 horizon exploration camera showcasing sky monument, terrain & M.A.R.V. Pathfinder
      const camYaw = surface.cameraYaw ?? 0;
      const offX = -11.5 * Math.cos(camYaw) - 16.5 * Math.sin(camYaw);
      const offZ = 16.5 * Math.cos(camYaw) - 11.5 * Math.sin(camYaw);
      const camX = rx + offX;
      const camZ = rz + offZ;
      const groundUnderCam = evaluateSurfaceHeight(surface, camX / SURFACE_TO_3D, camZ / SURFACE_TO_3D);
      const camY = Math.max(rover.height + 8.6, groundUnderCam + 6.4);
      camera.position.set(camX, camY, camZ);
      camera.lookAt(rx + 4.5 * Math.cos(camYaw), rover.height + 2.8, rz - 8.5 * Math.cos(camYaw));

      renderFn(scene, camera, rover.hitFlash * 0.5, rover.scanWave ? (1 - rover.scanWave.progress) * 0.14 : 0);
    },

    resetCache() {
      builtPlanetId = null;
      clearWorldGroup();
    },

    dispose() {
      clearWorldGroup();
    },
  };
}
