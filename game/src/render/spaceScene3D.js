// Deep-space 3D orbital scene: nebula backdrop, spectral parallax stars, hero planets, holographic brackets & route arcs.

import * as THREE from '../../vendor/three.module.min.js';
import { SPACE_TO_3D } from '../config.js';
import { countRelayLocks } from '../sim/resourceEconomy.js';
import { ROUTE_MODE_DRIFT } from '../sim/routePlanner.js';
import { configureSpaceLights } from './lightingRig.js';
import { createCosmosBackdrop3D } from './cosmosBackdrop3D.js';
import { createPlanet3D, createStar3D } from './models/planetBuilder3D.js';
import { createAnomalyMesh3D, createAurelionShipMesh } from './models/shipMeshFactory.js';

function createHologramBracketGroup() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i += 1) {
    const seg = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.03, 14, 1, i * (Math.PI / 2) + 0.2, Math.PI / 2 - 0.4),
      mat,
    );
    seg.rotation.x = -Math.PI / 2;
    g.add(seg);
  }
  return g;
}

export function createSpaceScene3D(spaceWorld, vfx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04070f);
  scene.fog = new THREE.FogExp2(0x04070f, 0.00085);

  const camera = new THREE.PerspectiveCamera(44, 16 / 10, 0.5, 1800);
  const lights = configureSpaceLights(scene);

  const cosmos = createCosmosBackdrop3D();
  scene.add(cosmos.group);

  const starRig = createStar3D();
  scene.add(starRig.group);

  const planetRigs = new Map();
  const triangulationBeams = new Map();
  const beamCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beamSheathMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beaconMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(0xfbbf24) } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float fade = smoothstep(1.0, 0.1, vUv.y) * smoothstep(0.0, 0.12, vUv.y);
        gl_FragColor = vec4(uColor * 1.4, fade * 0.68);
      }
    `,
  });

  for (const p of spaceWorld.state.planets) {
    const orbPts = [];
    const segs = 128;
    const or3 = p.orbitRadius * SPACE_TO_3D;
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      orbPts.push(new THREE.Vector3(Math.cos(a) * or3, 0, Math.sin(a) * or3));
    }
    const orbitLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(orbPts),
      new THREE.LineBasicMaterial({
        color: p.isRelayTarget ? 0x38bdf8 : p.id === 'silent-archive' ? 0xf59e0b : 0x475569,
        transparent: true,
        opacity: p.isRelayTarget ? 0.28 : 0.36,
      }),
    );
    scene.add(orbitLine);

    const rig = createPlanet3D(p);
    scene.add(rig.group);
    planetRigs.set(p.id, rig);

    if (p.isRelayTarget) {
      const beamGroup = new THREE.Group();
      const cylGeo = new THREE.CylinderGeometry(0.08, 0.14, 1, 8, 1, true);
      cylGeo.translate(0, 0.5, 0);
      const core = new THREE.Mesh(cylGeo, beamCoreMat);
      const sheath = new THREE.Mesh(cylGeo, beamSheathMat);
      sheath.scale.set(2.4, 1, 2.4);
      const beacon = new THREE.Mesh(cylGeo, beaconMat);
      beacon.scale.set(2.2, 1, 2.2);
      beamGroup.add(core, sheath, beacon);
      beamGroup.visible = false;
      scene.add(beamGroup);
      triangulationBeams.set(p.id, beamGroup);
    }
  }

  const anomalyMeshes = new Map();
  for (const a of spaceWorld.state.anomalies) {
    const mesh = createAnomalyMesh3D(a);
    scene.add(mesh);
    anomalyMeshes.set(a.id, mesh);
  }

  // Instanced Asteroid Belts
  const astCount = spaceWorld.state.asteroids.length;
  const astGeo = new THREE.DodecahedronGeometry(1, 0);
  const astInst = new THREE.InstancedMesh(
    astGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.22 }),
    astCount,
  );
  scene.add(astInst);

  // Hero spacecraft + ribbons + scan cone
  const shipRig = createAurelionShipMesh();
  scene.add(shipRig.root);
  scene.add(vfx.wakeInst);
  scene.add(vfx.ribbonGroup);
  scene.add(vfx.scanCone);

  // Segmented holographic targeting bracket
  const targetReticle = createHologramBracketGroup();
  scene.add(targetReticle);

  // Fuel Reach Horizon Ring around ship
  const reachPts = [];
  for (let i = 0; i <= 96; i += 1) {
    const a = (i / 96) * Math.PI * 2;
    reachPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
  }
  const reachGeo = new THREE.BufferGeometry().setFromPoints(reachPts);
  const reachRing = new THREE.Line(
    reachGeo,
    new THREE.LineDashedMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, dashSize: 0.1, gapSize: 0.06 }),
  );
  reachRing.computeLineDistances();
  scene.add(reachRing);

  // Pre-allocated Navigation trajectory curve (zero per-frame geometry alloc!)
  const ROUTE_PTS = 29;
  const routePos = new Float32Array(ROUTE_PTS * 3);
  const routeGeo = new THREE.BufferGeometry();
  routeGeo.setAttribute('position', new THREE.BufferAttribute(routePos, 3).setUsage(THREE.DynamicDrawUsage));
  const routeMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 });
  const routeLine = new THREE.Line(routeGeo, routeMat);
  scene.add(routeLine);

  // Velocity drift vector needle ahead of USV Aurelion
  const velPos = new Float32Array(12 * 3);
  const velGeo = new THREE.BufferGeometry();
  velGeo.setAttribute('position', new THREE.BufferAttribute(velPos, 3).setUsage(THREE.DynamicDrawUsage));
  const velLine = new THREE.Line(
    velGeo,
    new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72 }),
  );
  scene.add(velLine);

  // Coronal plasma siphon beam connecting Star to Ship
  const coronaBeamGeo = new THREE.CylinderGeometry(0.14, 0.34, 1, 10, 1, true);
  coronaBeamGeo.translate(0, 0.5, 0);
  const coronaSiphon = new THREE.Mesh(
    coronaBeamGeo,
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  coronaSiphon.visible = false;
  scene.add(coronaSiphon);

  // Expanding 3D Interferometer Scan Pulse Wave + Echo Ring Pool
  const scanRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.025, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  scanRing.rotation.x = Math.PI / 2;
  scanRing.visible = false;
  scene.add(scanRing);

  const echoPool = [];
  for (let i = 0; i < 6; i += 1) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    echoPool.push(m);
  }

  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  const _up = new THREE.Vector3(0, 1, 0);
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _shipV = new THREE.Vector3();

  let wakeTimer = 0;

  return {
    scene,
    camera,

    syncAndRender(state, econ, upgrades, fxState, dt, renderFn) {
      const locksCount = countRelayLocks(econ);
      starRig.update(state.time);

      const ship = state.ship;
      const sx = ship.x * SPACE_TO_3D;
      const sz = ship.y * SPACE_TO_3D;
      cosmos.update(sx, sz, state.time);

      const archive = state.planets.find((p) => p.id === 'silent-archive');
      _vA.set(archive.x * SPACE_TO_3D, 0, archive.y * SPACE_TO_3D);

      for (const p of state.planets) {
        const rig = planetRigs.get(p.id);
        rig.group.position.set(p.x * SPACE_TO_3D, 0, p.y * SPACE_TO_3D);
        rig.update(p, locksCount, state.time);

        if (p.isRelayTarget && triangulationBeams.has(p.id)) {
          const beam = triangulationBeams.get(p.id);
          if (econ.relayLocks[p.id] && locksCount >= 3) {
            _vB.set(p.x * SPACE_TO_3D, 0, p.y * SPACE_TO_3D);
            _dir.subVectors(_vA, _vB);
            const len = Math.max(0.1, _dir.length());
            beam.position.copy(_vB);
            beam.quaternion.setFromUnitVectors(_up, _dir.normalize());
            beam.scale.set(1.35, len, 1.35);
            beam.children[0].visible = true;
            beam.children[1].visible = true;
            beam.children[2].visible = false;
            beam.visible = true;
          } else if (econ.relayLocks[p.id]) {
            beam.position.set(p.x * SPACE_TO_3D, 0, p.y * SPACE_TO_3D);
            beam.quaternion.identity();
            beam.scale.set(1.1, 14, 1.1);
            beam.children[0].visible = false;
            beam.children[1].visible = false;
            beam.children[2].visible = true;
            beam.visible = true;
          } else {
            beam.visible = false;
          }
        }
      }

      for (const a of state.anomalies) {
        const mesh = anomalyMeshes.get(a.id);
        mesh.position.set(a.x * SPACE_TO_3D, 0.8 + Math.sin(state.time * 1.4 + a.angle) * 0.45, a.y * SPACE_TO_3D);
        mesh.rotation.y = state.time * 0.55;
      }

      for (let i = 0; i < astCount; i += 1) {
        const ast = state.asteroids[i];
        _dummy.position.set(ast.x * SPACE_TO_3D, ast.heightOffset * SPACE_TO_3D, ast.y * SPACE_TO_3D);
        _dummy.rotation.set(ast.rot, ast.rotY + state.time * 0.3, ast.rot * 0.5);
        _dummy.scale.setScalar(ast.radius * SPACE_TO_3D);
        _dummy.updateMatrix();
        astInst.setMatrixAt(i, _dummy.matrix);
        astInst.setColorAt(i, _col.setHex(ast.rich && !ast.mined ? 0xf59e0b : 0x64748b));
      }
      astInst.instanceMatrix.needsUpdate = true;
      if (astInst.instanceColor) astInst.instanceColor.needsUpdate = true;

      // Update Hero Spacecraft USV Aurelion
      shipRig.root.position.set(sx, 0.72, sz);
      shipRig.root.rotation.set(0, -ship.heading + Math.PI / 2, ship.rollBank, 'YXZ');
      shipRig.updateState(ship, upgrades, state.time);
      lights.shipFollowLight.position.set(sx, 11, sz);

      vfx.updateRibbons(ship, state.time);
      if (ship.thrusting) {
        wakeTimer += dt;
        if (wakeTimer > 0.032) {
          wakeTimer = 0;
          const tailX = sx - Math.cos(ship.heading) * 3.8;
          const tailZ = sz - Math.sin(ship.heading) * 3.8;
          vfx.emitShipWake(tailX, 0.72, tailZ, ship.overdrive, ship.rcsMode);
        }
      }
      vfx.updateSpaceWake(dt);

      // Velocity drift vector arc
      if (ship.speed > 18) {
        velLine.visible = true;
        const vLen = Math.min(12, ship.speed * 0.045);
        const vxN = ship.vx / ship.speed;
        const vzN = ship.vy / ship.speed;
        for (let i = 0; i < 12; i += 1) {
          const f = i / 11;
          velPos[i * 3] = sx + vxN * vLen * f;
          velPos[i * 3 + 1] = 0.72;
          velPos[i * 3 + 2] = sz + vzN * vLen * f;
        }
        velGeo.attributes.position.needsUpdate = true;
      } else {
        velLine.visible = false;
      }

      // Selected target holographic bracket & pre-allocated curved trajectory arc
      const sel = state.planets.find((p) => p.id === state.selectedId)
        ?? state.anomalies.find((a) => a.id === state.selectedId);
      if (sel) {
        const tx = sel.x * SPACE_TO_3D;
        const tz = sel.y * SPACE_TO_3D;
        const tr = ((sel.radius ?? 26) * 1.28 + 18) * SPACE_TO_3D;
        targetReticle.visible = true;
        targetReticle.position.set(tx, 0.14, tz);
        targetReticle.rotation.y = state.time * 0.55;
        targetReticle.scale.setScalar(tr * (1 + Math.sin(state.time * 4) * 0.04));

        const midX = (sx + tx) * 0.5;
        const midZ = (sz + tz) * 0.5;
        const arcH = state.routeMode === ROUTE_MODE_DRIFT
          ? Math.min(18, Math.hypot(tx - sx, tz - sz) * 0.16)
          : 2.2;
        routeMat.color.setHex(state.routeMode === ROUTE_MODE_DRIFT ? 0x38bdf8 : 0xfbbf24);
        for (let i = 0; i < ROUTE_PTS; i += 1) {
          const t = i / (ROUTE_PTS - 1);
          const u = 1 - t;
          routePos[i * 3] = u * u * sx + 2 * u * t * midX + t * t * tx;
          routePos[i * 3 + 1] = 0.72 + 2 * u * t * arcH;
          routePos[i * 3 + 2] = u * u * sz + 2 * u * t * midZ + t * t * tz;
        }
        routeGeo.attributes.position.needsUpdate = true;
        routeLine.visible = true;
      } else {
        targetReticle.visible = false;
        routeLine.visible = false;
      }

      // Fuel reach horizon ring
      const reachGm = Math.max(90, econ.fuel * 28 * (1 + (upgrades.thruster ?? 0) * 0.16));
      reachRing.position.set(sx, 0.06, sz);
      reachRing.scale.setScalar(reachGm * SPACE_TO_3D);

      // Coronal plasma siphon visual link
      if (ship.solarCharging) {
        _shipV.set(sx, 0.72, sz);
        _dir.copy(_shipV);
        const len = Math.max(0.1, _dir.length());
        coronaSiphon.position.set(0, 0.6, 0);
        coronaSiphon.quaternion.setFromUnitVectors(_up, _dir.normalize());
        coronaSiphon.scale.set(1 + Math.sin(state.time * 14) * 0.3, len, 1 + Math.cos(state.time * 14) * 0.3);
        coronaSiphon.visible = true;
      } else {
        coronaSiphon.visible = false;
      }

      // Active Interferometer Scan Ring + Directional Volumetric Scan Cone
      if (state.scanPulse) {
        scanRing.visible = true;
        scanRing.position.set(state.scanPulse.x * SPACE_TO_3D, 0.65, state.scanPulse.y * SPACE_TO_3D);
        const r3 = state.scanPulse.radius * SPACE_TO_3D;
        scanRing.scale.set(r3, r3, 1);
        scanRing.material.opacity = (1 - state.scanPulse.progress) * 0.9;

        vfx.scanCone.visible = true;
        vfx.scanCone.position.set(sx, 0.75, sz);
        if (sel) {
          vfx.scanCone.lookAt(sel.x * SPACE_TO_3D, 0.75, sel.y * SPACE_TO_3D);
        } else {
          vfx.scanCone.rotation.set(0, -ship.heading + Math.PI / 2, 0);
        }
        const coneScale = 0.7 + state.scanPulse.progress * 0.85;
        vfx.scanCone.scale.set(coneScale, coneScale, 1.0 + state.scanPulse.progress * 0.6);
        vfx.scanCone.material.uniforms.uOpacity.value = (1 - state.scanPulse.progress * 0.7) * 0.55;
      } else {
        scanRing.visible = false;
        vfx.scanCone.visible = false;
      }

      // Returning scan echo rings
      for (let i = 0; i < echoPool.length; i += 1) {
        const er = fxState?.echoRings?.[i];
        const m = echoPool[i];
        if (er) {
          m.visible = true;
          m.position.set(er.x * SPACE_TO_3D, 0.25, er.y * SPACE_TO_3D);
          m.scale.setScalar(er.radius * SPACE_TO_3D * 1.28);
          m.material.color.set(er.color);
          m.material.opacity = Math.max(0, (er.life / er.maxLife) * 0.8);
        } else {
          m.visible = false;
        }
      }

      // Dramatic tilted orbital chase camera
      const cx = state.cameraX * SPACE_TO_3D;
      const cz = state.cameraY * SPACE_TO_3D;
      const dist = 74 / Math.max(0.45, Math.min(1.65, state.zoom));
      const yaw = state.cameraYaw;
      const pitch = state.cameraPitch;
      camera.position.set(
        cx + Math.cos(yaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 14,
        cz + Math.sin(yaw) * Math.cos(pitch) * dist,
      );
      camera.lookAt(cx, 0.6, cz);

      const pulseStrength = state.scanPulse ? (1 - state.scanPulse.progress) * 0.16 : 0;
      renderFn(scene, camera, ship.hitFlash * 0.45, pulseStrength);
    },

    pickTargetFromScreen(ndcX, ndcY, state) {
      const candidates = [...state.planets, ...state.anomalies];
      let bestId = null;
      let bestD = 0.095;
      const tmp = _vB;
      for (const c of candidates) {
        tmp.set(c.x * SPACE_TO_3D, 0, c.y * SPACE_TO_3D).project(camera);
        if (tmp.z > 1) continue;
        const d = Math.hypot(tmp.x - ndcX, tmp.y - ndcY);
        if (d < bestD) {
          bestD = d;
          bestId = c.id;
        }
      }
      return bestId;
    },

    dispose() {
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
    },
  };
}
