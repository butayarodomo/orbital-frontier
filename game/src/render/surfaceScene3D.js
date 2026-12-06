// 3D planetary surface exploration scene: sculpted heightmap, biome props, hazards, M.A.R.V. Pathfinder & LZ Lander.

import * as THREE from '../../vendor/three.module.min.js';
import { SURFACE_HEIGHT, SURFACE_TO_3D, SURFACE_WIDTH } from '../config.js';
import { evaluateSurfaceHeight } from '../world/planetaryTerrain.js';
import { configureSurfaceLights } from './lightingRig.js';
import { createLanderMesh3D, createRoverMesh3D } from './models/roverMeshFactory.js';
import { buildObstacleProp3D, buildSurfaceNode3D, buildTerrainMesh3D } from './models/terrainMesh3D.js';

export function createSurfaceScene3D(vfx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 16 / 10, 0.4, 900);
  const lights = configureSurfaceLights(scene);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const roverRig = createRoverMesh3D();
  scene.add(roverRig.root);

  const landerMesh = createLanderMesh3D();
  scene.add(landerMesh);

  scene.add(vfx.sparkInst);
  scene.add(vfx.trackInst);
  scene.add(vfx.extractionLaser);

  // Surface active spectrograph wave
  const scanRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.0, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
  );
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.visible = false;
  scene.add(scanRing);

  // Ambient dust / snow / ember weather particles
  const particleCount = 320;
  const pPos = new Float32Array(particleCount * 3);
  const worldW = SURFACE_WIDTH * SURFACE_TO_3D;
  const worldH = SURFACE_HEIGHT * SURFACE_TO_3D;
  for (let i = 0; i < particleCount; i += 1) {
    pPos[i * 3] = Math.random() * worldW;
    pPos[i * 3 + 1] = 0.5 + Math.random() * 18;
    pPos[i * 3 + 2] = Math.random() * worldH;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const weatherMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0.58 });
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
        new THREE.ConeGeometry(r3 * 0.72, 9.5, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
      );
      funnel.rotation.x = Math.PI;
      funnel.position.y = 4.8;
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
        new THREE.CylinderGeometry(1.1, 1.85, 0.9, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }),
      );
      base.position.y = 0.45;
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(r3 * 0.65, 8.2, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
      );
      plume.rotation.x = Math.PI;
      plume.position.y = 4.2;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r3 * 0.85, r3 * 0.96, 28),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.22;
      g.add(base, plume, ring);
      g.userData = { plume, ring };
    } else if (haz.kind === 'lava-pool') {
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(r3 * 0.95, 24),
        new THREE.MeshStandardMaterial({ color: 0x220804, emissive: 0xf97316, emissiveIntensity: 2.3, roughness: 0.3 }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.25;
      g.add(pool);
      g.userData = { pool };
    } else {
      // Archive rotating gold hardlight laser sweep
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
    scene.fog = new THREE.FogExp2(terrainPack.fogColor, 0.0046);
    worldGroup.add(terrainPack.mesh, terrainPack.skyDome);
    if (terrainPack.skyMonument) worldGroup.add(terrainPack.skyMonument);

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

    for (const obs of surface.obstacles) {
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

    syncAndRender(surface, fxState, dt, renderFn) {
      if (builtPlanetId !== surface.planetId) {
        rebuildPlanet(surface);
      }

      const rover = surface.rover;
      const rx = rover.x * SURFACE_TO_3D;
      const rz = rover.y * SURFACE_TO_3D;

      roverRig.root.position.set(rx, rover.height + 0.08, rz);
      roverRig.root.rotation.set(rover.pitch, -rover.heading + Math.PI / 2, -rover.roll, 'YXZ');
      roverRig.updateState(rover);

      // Update key light shadow target to track rover cleanly
      lights.sunKey.position.set(rx - 75, rover.height + 72, rz - 58);
      lights.sunKey.target.position.set(rx, rover.height, rz);

      // Update surface nodes (spin rings, fade collected crystals, ignite triangulation beams)
      for (const node of surface.nodes) {
        const ng = nodeGroups.get(node.id);
        if (!ng) continue;
        const ud = ng.userData;
        if (node.isRelay || node.isNexus) {
          ud.ringA.rotation.y = surface.time * (node.collected ? 2.1 : 0.7);
          ud.ringB.rotation.z = surface.time * (node.collected ? -2.4 : -0.9);
          ud.obelisk.rotation.y = surface.time * 0.8;
          ud.obelisk.position.y = 3.5 + Math.sin(surface.time * 2.2) * 0.25;
          ud.beam.visible = node.collected;
          ud.coreMat.emissiveIntensity = node.collected ? 2.8 : 1.7;
        } else {
          ng.visible = !node.collected;
          if (!node.collected) {
            ud.pingRing.visible = node.pinged;
            const sc = 1 + Math.sin(surface.time * 4.5) * 0.14;
            ud.pingRing.scale.setScalar(sc);
          }
        }
      }

      // Animate 3D hazards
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
          hg.userData.ring.material.opacity = active ? 0.78 : warn ? 0.45 : 0.16;
        } else if (haz.kind === 'laser-sweep') {
          hg.userData.beam.rotation.y = -haz.angle;
        }
      }

      // Spectrograph scan wave on ground
      if (rover.scanWave) {
        scanRing.visible = true;
        scanRing.position.set(rover.scanWave.x * SURFACE_TO_3D, rover.height + 0.55, rover.scanWave.y * SURFACE_TO_3D);
        scanRing.scale.setScalar(rover.scanWave.radius * SURFACE_TO_3D);
        scanRing.material.opacity = (1 - rover.scanWave.progress) * 0.85;
      } else {
        scanRing.visible = false;
      }

      // Drift ambient biome weather particles gently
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

      // Dramatic 3/4 trailing chase camera guaranteed clear above foreground hills
      const camX = rx - 14.5;
      const camZ = rz + 20.5;
      const groundUnderCam = evaluateSurfaceHeight(surface, camX / SURFACE_TO_3D, camZ / SURFACE_TO_3D);
      const camY = Math.max(rover.height + 15.0, groundUnderCam + 11.5);
      camera.position.set(camX, camY, camZ);
      camera.lookAt(rx + 2.8, rover.height + 1.5, rz - 3.2);

      renderFn(scene, camera, rover.hitFlash * 0.5);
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
