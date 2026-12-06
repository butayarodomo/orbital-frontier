// Deep-space 3D orbital scene: parallax starfield, nebula ribbons, Cygnus-Prime, planets, belts & navigation arcs.

import * as THREE from '../../vendor/three.module.min.js';
import { SPACE_TO_3D } from '../config.js';
import { createSeededRng } from '../core/random.js';
import { countRelayLocks } from '../sim/resourceEconomy.js';
import { configureSpaceLights } from './lightingRig.js';
import { createPlanet3D, createStar3D } from './models/planetBuilder3D.js';
import { createAnomalyMesh3D, createAurelionShipMesh } from './models/shipMeshFactory.js';

export function createSpaceScene3D(spaceWorld, vfx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04070f);
  scene.fog = new THREE.FogExp2(0x04070f, 0.0012);

  const camera = new THREE.PerspectiveCamera(44, 16 / 10, 0.5, 1600);
  const lights = configureSpaceLights(scene);

  // Multi-depth 3D parallax starfield with spectral colors
  const rng = createSeededRng(8123);
  const starCount = 1900;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const tints = [
    new THREE.Color(0xf8fafc),
    new THREE.Color(0xbae6fd),
    new THREE.Color(0xfde68a),
    new THREE.Color(0xfecdd3),
  ];
  for (let i = 0; i < starCount; i += 1) {
    const r = 180 + rng() * 520;
    const th = rng() * Math.PI * 2;
    const ph = (rng() - 0.5) * 2.1;
    starPos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
    starPos[i * 3 + 1] = Math.sin(ph) * r * 0.72 - 12;
    starPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
    const c = tints[Math.floor(rng() * tints.length)];
    const bright = 0.55 + rng() * 0.75;
    starCol[i * 3] = c.r * bright;
    starCol[i * 3 + 1] = c.g * bright;
    starCol[i * 3 + 2] = c.b * bright;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ size: 1.55, vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true }),
  );
  scene.add(starPoints);

  // Volumetric deep-space ecliptic nebula cloud backdrop
  const nebCanvas = document.createElement('canvas');
  nebCanvas.width = 512;
  nebCanvas.height = 512;
  const nCtx = nebCanvas.getContext('2d');
  const g1 = nCtx.createRadialGradient(256, 256, 20, 256, 256, 250);
  g1.addColorStop(0, 'rgba(30, 64, 175, 0.36)');
  g1.addColorStop(0.45, 'rgba(14, 116, 144, 0.16)');
  g1.addColorStop(0.75, 'rgba(79, 70, 229, 0.08)');
  g1.addColorStop(1, 'rgba(4, 7, 15, 0)');
  nCtx.fillStyle = g1;
  nCtx.fillRect(0, 0, 512, 512);
  const nebTex = new THREE.CanvasTexture(nebCanvas);
  nebTex.colorSpace = THREE.SRGBColorSpace;
  const nebPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(540, 540),
    new THREE.MeshBasicMaterial({ map: nebTex, transparent: true, depthWrite: false, opacity: 0.85, blending: THREE.AdditiveBlending }),
  );
  nebPlane.rotation.x = -Math.PI / 2;
  nebPlane.position.y = -48;
  scene.add(nebPlane);

  // Cygnus-Prime animated star
  const starRig = createStar3D();
  scene.add(starRig.group);

  // Orbital rings + 3D planets + Gold First Light Triangulation Beams
  const planetRigs = new Map();
  const triangulationBeams = new Map();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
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
        opacity: p.isRelayTarget ? 0.25 : 0.35,
      }),
    );
    scene.add(orbitLine);

    const rig = createPlanet3D(p);
    scene.add(rig.group);
    planetRigs.set(p.id, rig);

    if (p.isRelayTarget) {
      const cylGeo = new THREE.CylinderGeometry(0.08, 0.14, 1, 8, 1, true);
      cylGeo.translate(0, 0.5, 0);
      const beam = new THREE.Mesh(cylGeo, beamMat);
      beam.visible = false;
      scene.add(beam);
      triangulationBeams.set(p.id, beam);
    }
  }

  // Deep-space anomaly meshes
  const anomalyMeshes = new Map();
  for (const a of spaceWorld.state.anomalies) {
    const mesh = createAnomalyMesh3D(a);
    scene.add(mesh);
    anomalyMeshes.set(a.id, mesh);
  }

  // Instanced Asteroid Belts (84 sculpted icosahedron boulders + ore accent)
  const astCount = spaceWorld.state.asteroids.length;
  const astGeo = new THREE.DodecahedronGeometry(1, 0);
  const astInst = new THREE.InstancedMesh(
    astGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.2 }),
    astCount,
  );
  scene.add(astInst);

  // Hero spacecraft
  const shipRig = createAurelionShipMesh();
  scene.add(shipRig.root);
  scene.add(vfx.wakeInst);

  // Selected target ring marker
  const targetReticle = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.05, 48),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
  );
  targetReticle.rotation.x = -Math.PI / 2;
  scene.add(targetReticle);

  // Fuel Reach Horizon Ring around ship
  const reachRing = new THREE.Mesh(
    new THREE.RingGeometry(0.985, 1.0, 96),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }),
  );
  reachRing.rotation.x = -Math.PI / 2;
  scene.add(reachRing);

  // Navigation trajectory arc line
  const routeLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
  );
  scene.add(routeLine);

  // Coronal plasma siphon beam connecting Star to Ship when harvesting
  const coronaBeamGeo = new THREE.CylinderGeometry(0.14, 0.34, 1, 10, 1, true);
  coronaBeamGeo.translate(0, 0.5, 0);
  const coronaSiphon = new THREE.Mesh(
    coronaBeamGeo,
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  coronaSiphon.visible = false;
  scene.add(coronaSiphon);

  // Expanding 3D Interferometer Scan Pulse Wave
  const scanRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.025, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  scanRing.rotation.x = Math.PI / 2;
  scanRing.visible = false;
  scene.add(scanRing);

  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  const _up = new THREE.Vector3(0, 1, 0);
  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();

  let wakeTimer = 0;

  return {
    scene,
    camera,

    syncAndRender(state, econ, upgrades, dt, renderFn) {
      const locksCount = countRelayLocks(econ);
      starRig.update(state.time);

      const archive = state.planets.find((p) => p.id === 'silent-archive');
      const arcPos = _vA.set(archive.x * SPACE_TO_3D, 0, archive.y * SPACE_TO_3D);

      for (const p of state.planets) {
        const rig = planetRigs.get(p.id);
        rig.group.position.set(p.x * SPACE_TO_3D, 0, p.y * SPACE_TO_3D);
        rig.update(p, locksCount, state.time);

        if (p.isRelayTarget && triangulationBeams.has(p.id)) {
          const beam = triangulationBeams.get(p.id);
          if (econ.relayLocks[p.id] && locksCount >= 3) {
            _vB.set(p.x * SPACE_TO_3D, 0, p.y * SPACE_TO_3D);
            const dir = arcPos.clone().sub(_vB);
            const len = Math.max(0.1, dir.length());
            beam.position.copy(_vB);
            beam.quaternion.setFromUnitVectors(_up, dir.normalize());
            beam.scale.set(1.35, len, 1.35);
            beam.visible = true;
          } else if (econ.relayLocks[p.id]) {
            // Vertical harmonic beacon spire above locked world until 3/3 full convergence triggers
            beam.position.set(p.x * SPACE_TO_3D, 0, p.y * SPACE_TO_3D);
            beam.quaternion.identity();
            beam.scale.set(1.2, 16, 1.2);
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
      const ship = state.ship;
      const sx = ship.x * SPACE_TO_3D;
      const sz = ship.y * SPACE_TO_3D;
      shipRig.root.position.set(sx, 0.65, sz);
      shipRig.root.rotation.set(0, -ship.heading + Math.PI / 2, ship.rollBank, 'YXZ');
      shipRig.updateState(ship, upgrades, state.time);
      lights.shipFollowLight.position.set(sx, 9, sz);

      if (ship.thrusting) {
        wakeTimer += dt;
        if (wakeTimer > 0.032) {
          wakeTimer = 0;
          const tailX = sx - Math.cos(ship.heading) * 2.8;
          const tailZ = sz - Math.sin(ship.heading) * 2.8;
          vfx.emitShipWake(tailX, 0.65, tailZ, ship.overdrive, ship.rcsMode);
        }
      }
      vfx.updateSpaceWake(dt);

      // Selected target reticle & curved route line
      const sel = state.planets.find((p) => p.id === state.selectedId)
        ?? state.anomalies.find((a) => a.id === state.selectedId);
      if (sel) {
        const tx = sel.x * SPACE_TO_3D;
        const tz = sel.y * SPACE_TO_3D;
        const tr = ((sel.radius ?? 24) + 18) * SPACE_TO_3D;
        targetReticle.visible = true;
        targetReticle.position.set(tx, 0.1, tz);
        targetReticle.scale.setScalar(tr * (1 + Math.sin(state.time * 4) * 0.06));

        const midX = (sx + tx) * 0.5;
        const midZ = (sz + tz) * 0.5;
        const arcHeight = Math.min(18, Math.hypot(tx - sx, tz - sz) * 0.14);
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(sx, 0.65, sz),
          new THREE.Vector3(midX, 0.65 + arcHeight, midZ),
          new THREE.Vector3(tx, 0.65, tz),
        );
        routeLine.geometry.setFromPoints(curve.getPoints(28));
        routeLine.visible = true;
      } else {
        targetReticle.visible = false;
        routeLine.visible = false;
      }

      // Fuel reach radius indicator
      const reachGm = Math.max(90, econ.fuel * 28 * (1 + (upgrades.thruster ?? 0) * 0.16));
      reachRing.position.set(sx, 0.05, sz);
      reachRing.scale.setScalar(reachGm * SPACE_TO_3D);

      // Coronal plasma siphon visual link
      if (ship.solarCharging) {
        const shipPos = new THREE.Vector3(sx, 0.65, sz);
        const dir = shipPos.clone();
        const len = Math.max(0.1, dir.length());
        coronaSiphon.position.set(0, 0.6, 0);
        coronaSiphon.quaternion.setFromUnitVectors(_up, dir.normalize());
        coronaSiphon.scale.set(1 + Math.sin(state.time * 14) * 0.3, len, 1 + Math.cos(state.time * 14) * 0.3);
        coronaSiphon.visible = true;
      } else {
        coronaSiphon.visible = false;
      }

      // Scan wave ring
      if (state.scanPulse) {
        scanRing.visible = true;
        scanRing.position.set(state.scanPulse.x * SPACE_TO_3D, 0.6, state.scanPulse.y * SPACE_TO_3D);
        const r3 = state.scanPulse.radius * SPACE_TO_3D;
        scanRing.scale.set(r3, r3, 1);
        scanRing.material.opacity = (1 - state.scanPulse.progress) * 0.9;
      } else {
        scanRing.visible = false;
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
      camera.lookAt(cx - 2, 0.6, cz);

      renderFn(scene, camera, ship.hitFlash * 0.45);
    },

    pickTargetFromScreen(ndcX, ndcY, state) {
      const candidates = [...state.planets, ...state.anomalies];
      let bestId = null;
      let bestD = 0.095;
      const tmp = new THREE.Vector3();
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
