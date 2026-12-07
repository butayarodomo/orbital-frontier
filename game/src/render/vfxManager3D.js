// Zero-alloc pooled 3D VFX manager: twin ion ribbons, scan cone, echo rings, dual tread tracks, wheel dust & sparks.

import * as THREE from '../../vendor/three.module.min.js';
import { SPACE_TO_3D, SURFACE_TO_3D } from '../config.js';
import { ROUTE_MODE_DRIFT, evaluateRouteOptions } from '../sim/routePlanner.js';
import { evaluateSurfaceHeight } from '../world/planetaryTerrain.js';

function declutterCallouts(items, minY, maxY) {
  items.sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        if (Math.abs(a.x - b.x) < 190 && Math.abs(a.y - b.y) < 42) {
          a.y = Math.max(minY, a.y - 22);
          b.y = Math.min(maxY, b.y + 22);
        }
      }
    }
  }
  return items;
}

function makeDualTrackGeometry() {
  // Two parallel tread strips side-by-side in a single merged BufferGeometry
  const positions = new Float32Array([
    // Left tread quad
    -0.88, 0, -0.75,  -0.46, 0, -0.75,  -0.46, 0, 0.75,
    -0.88, 0, -0.75,  -0.46, 0, 0.75,   -0.88, 0, 0.75,
    // Right tread quad
     0.46, 0, -0.75,   0.88, 0, -0.75,   0.88, 0, 0.75,
     0.46, 0, -0.75,   0.88, 0, 0.75,    0.46, 0, 0.75,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function createScanConeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0x38bdf8) },
      uOpacity: { value: 0.48 },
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
        float rim = 1.0 - abs(dot(normalize(vNormalView + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))));
        float fade = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        float pulse = 0.7 + 0.3 * sin(vUv.y * 28.0);
        float alpha = (0.35 + 0.65 * pow(max(0.0001, rim), 1.4)) * fade * pulse * uOpacity;
        gl_FragColor = vec4(uColor * 1.35, clamp(alpha, 0.0, 0.55));
      }
    `,
  });
}

export function createVfxManager3D() {
  const _dummy = new THREE.Object3D();
  const _color = new THREE.Color();
  const _vec = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  // Ring-buffer ship wake particles
  const MAX_WAKE = 96;
  const wakeData = Array.from({ length: MAX_WAKE }, () => ({ x: 0, y: 0, z: 0, life: 0, maxLife: 1, col: 0x38bdf8 }));
  let wakeHead = 0;

  const wakeInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.28, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.74, blending: THREE.AdditiveBlending, depthWrite: false }),
    MAX_WAKE,
  );
  wakeInst.frustumCulled = false;

  // Twin continuous ion ribbon trails behind USV Aurelion
  const RIBBON_LEN = 26;
  const ribbonPointsL = Array.from({ length: RIBBON_LEN }, () => new THREE.Vector3());
  const ribbonPointsR = Array.from({ length: RIBBON_LEN }, () => new THREE.Vector3());
  let ribbonSeeded = false;
  const makeRibbon = () => {
    const pos = new Float32Array(RIBBON_LEN * 2 * 3);
    const col = new Float32Array(RIBBON_LEN * 2 * 3);
    const indices = [];
    for (let i = 0; i < RIBBON_LEN - 1; i += 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(indices);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    return { mesh, geo, pos, col };
  };
  const ribbonL = makeRibbon();
  const ribbonR = makeRibbon();
  const ribbonGroup = new THREE.Group();
  ribbonGroup.add(ribbonL.mesh, ribbonR.mesh);

  // Volumetric Directional Scan Cone for Space Scene (tip at 0, mouth opening toward +Z for lookAt)
  const scanConeGeo = new THREE.ConeGeometry(8.5, 24, 28, 1, true);
  scanConeGeo.translate(0, -12, 0);
  scanConeGeo.rotateX(-Math.PI / 2);
  const scanConeMat = createScanConeMaterial();
  const scanCone = new THREE.Mesh(scanConeGeo, scanConeMat);
  scanCone.visible = false;

  // Sparks InstancedMesh for Surface scene
  const MAX_SPARKS = 220;
  const sparkInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
    MAX_SPARKS,
  );
  sparkInst.frustumCulled = false;

  // Biome wheel dust spray InstancedMesh for Surface scene
  const MAX_DUST = 120;
  const dustInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }),
    MAX_DUST,
  );
  dustInst.frustumCulled = false;

  // Dual-rail rover wheel tread tracks InstancedMesh
  const MAX_TRACKS = 180;
  const trackInst = new THREE.InstancedMesh(
    makeDualTrackGeometry(),
    new THREE.MeshBasicMaterial({ color: 0x050912, transparent: true, opacity: 0.46, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }),
    MAX_TRACKS,
  );
  trackInst.frustumCulled = false;

  // Dynamic Extraction Laser Beam Cylinder + impact core glow
  const laserGeo = new THREE.CylinderGeometry(0.12, 0.24, 1, 10, 1, true);
  laserGeo.translate(0, 0.5, 0);
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const extractionLaser = new THREE.Mesh(laserGeo, laserMat);
  extractionLaser.visible = false;

  const _ribbonSide = new THREE.Vector3();
  const _ribbonBack = new THREE.Vector3();
  const _shipCenter = new THREE.Vector3();

  return {
    wakeInst,
    ribbonGroup,
    scanCone,
    sparkInst,
    dustInst,
    trackInst,
    extractionLaser,

    emitShipWake(x, y, z, overdrive, rcsMode) {
      const slot = wakeData[wakeHead];
      wakeHead = (wakeHead + 1) % MAX_WAKE;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.life = overdrive ? 0.9 : 0.6;
      slot.maxLife = slot.life;
      slot.col = overdrive ? 0x7dd3fc : rcsMode ? 0xf59e0b : 0x38bdf8;
    },

    updateRibbons(ship, time) {
      const sx = ship.x * SPACE_TO_3D;
      const sz = ship.y * SPACE_TO_3D;
      const fwdX = Math.cos(ship.heading);
      const fwdZ = Math.sin(ship.heading);
      const rightX = -fwdZ;
      const rightZ = fwdX;

      // Engine pod world coordinates matching 1.38x scaled USV Aurelion
      const tailOffset = -4.2;
      const podOffset = 2.02;
      const lx = sx + fwdX * tailOffset - rightX * podOffset;
      const lz = sz + fwdZ * tailOffset - rightZ * podOffset;
      const rx = sx + fwdX * tailOffset + rightX * podOffset;
      const rz = sz + fwdZ * tailOffset + rightZ * podOffset;

      if (!ribbonSeeded) {
        ribbonSeeded = true;
        for (let i = 0; i < RIBBON_LEN; i += 1) {
          ribbonPointsL[i].set(lx - fwdX * i * 0.45, 0.72, lz - fwdZ * i * 0.45);
          ribbonPointsR[i].set(rx - fwdX * i * 0.45, 0.72, rz - fwdZ * i * 0.45);
        }
      } else {
        for (let i = RIBBON_LEN - 1; i > 0; i -= 1) {
          ribbonPointsL[i].copy(ribbonPointsL[i - 1]);
          ribbonPointsR[i].copy(ribbonPointsR[i - 1]);
        }
        ribbonPointsL[0].set(lx, 0.72, lz);
        ribbonPointsR[0].set(rx, 0.72, rz);
      }

      const active = ship.thrusting || ship.speed > 45;
      const baseColor = ship.overdrive ? _color.setHex(0x93c5fd) : ship.rcsMode ? _color.setHex(0xf59e0b) : _color.setHex(0x38bdf8);
      const intensity = ship.thrusting ? (ship.overdrive ? 1.1 : 0.8) : active ? 0.35 : 0.08;

      const writeStrip = (pts, rb) => {
        for (let i = 0; i < RIBBON_LEN; i += 1) {
          const p = pts[i];
          const t = 1 - i / (RIBBON_LEN - 1);
          const halfW = 0.24 * t * (ship.overdrive ? 1.35 : 1.0);
          if (i < RIBBON_LEN - 1) {
            _ribbonBack.subVectors(pts[i + 1], p).normalize();
          }
          _ribbonSide.set(-_ribbonBack.z, 0, _ribbonBack.x).multiplyScalar(halfW);
          const idx = i * 6;
          rb.pos[idx] = p.x - _ribbonSide.x;
          rb.pos[idx + 1] = p.y;
          rb.pos[idx + 2] = p.z - _ribbonSide.z;
          rb.pos[idx + 3] = p.x + _ribbonSide.x;
          rb.pos[idx + 4] = p.y;
          rb.pos[idx + 5] = p.z + _ribbonSide.z;

          const fade = t * t * intensity;
          rb.col[idx] = baseColor.r * fade;
          rb.col[idx + 1] = baseColor.g * fade;
          rb.col[idx + 2] = baseColor.b * fade;
          rb.col[idx + 3] = baseColor.r * fade;
          rb.col[idx + 4] = baseColor.g * fade;
          rb.col[idx + 5] = baseColor.b * fade;
        }
        rb.geo.attributes.position.needsUpdate = true;
        rb.geo.attributes.color.needsUpdate = true;
      };

      writeStrip(ribbonPointsL, ribbonL);
      writeStrip(ribbonPointsR, ribbonR);
      void time;
    },

    resetRibbons() {
      ribbonSeeded = false;
    },

    updateSpaceWake(dt) {
      for (let i = 0; i < MAX_WAKE; i += 1) {
        const w = wakeData[i];
        if (w.life > 0) {
          w.life = Math.max(0, w.life - dt);
          const s = (w.life / w.maxLife) * 1.1;
          _dummy.position.set(w.x, w.y, w.z);
          _dummy.scale.setScalar(s);
          _dummy.updateMatrix();
          wakeInst.setMatrixAt(i, _dummy.matrix);
          wakeInst.setColorAt(i, _color.setHex(w.col));
        } else {
          _dummy.position.set(0, -9999, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          wakeInst.setMatrixAt(i, _dummy.matrix);
        }
      }
      wakeInst.instanceMatrix.needsUpdate = true;
      if (wakeInst.instanceColor) wakeInst.instanceColor.needsUpdate = true;
    },

    updateSurfaceFx(surface, fxState, roverGroup, dt) {
      for (let i = 0; i < MAX_SPARKS; i += 1) {
        const s = fxState.sparks[i];
        if (s && s.life > 0) {
          const sc = Math.max(0.18, (s.life / s.maxLife) * 1.35);
          _dummy.position.set(s.x * SURFACE_TO_3D, s.z, s.y * SURFACE_TO_3D);
          _dummy.scale.setScalar(sc);
          _dummy.rotation.set(s.life * 6, s.life * 4, 0);
          _dummy.updateMatrix();
          sparkInst.setMatrixAt(i, _dummy.matrix);
          sparkInst.setColorAt(i, _color.set(s.color));
        } else {
          _dummy.position.set(0, -9999, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          sparkInst.setMatrixAt(i, _dummy.matrix);
        }
      }
      sparkInst.instanceMatrix.needsUpdate = true;
      if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;

      for (let i = 0; i < MAX_DUST; i += 1) {
        const d = fxState.dust[i];
        if (d && d.life > 0) {
          const frac = 1 - d.life / d.maxLife;
          const sc = 0.55 + frac * 1.35;
          _dummy.position.set(d.x * SURFACE_TO_3D, d.z, d.y * SURFACE_TO_3D);
          _dummy.scale.setScalar(sc * (d.life / d.maxLife));
          _dummy.rotation.set(frac * 2, frac * 3, 0);
          _dummy.updateMatrix();
          dustInst.setMatrixAt(i, _dummy.matrix);
          dustInst.setColorAt(i, _color.set(d.color));
        } else {
          _dummy.position.set(0, -9999, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          dustInst.setMatrixAt(i, _dummy.matrix);
        }
      }
      dustInst.instanceMatrix.needsUpdate = true;
      if (dustInst.instanceColor) dustInst.instanceColor.needsUpdate = true;

      for (let i = 0; i < MAX_TRACKS; i += 1) {
        const tr = fxState.tracks[i];
        if (tr && tr.planetId === surface.planetId && tr.life > 0) {
          const fade = Math.min(1, tr.life / 3);
          _dummy.position.set(tr.x * SURFACE_TO_3D, tr.height + 0.1, tr.y * SURFACE_TO_3D);
          _dummy.rotation.set(0, -tr.heading + Math.PI / 2, 0);
          _dummy.scale.set(1.25, 1, 0.9 * fade);
          _dummy.updateMatrix();
          trackInst.setMatrixAt(i, _dummy.matrix);
        } else {
          _dummy.position.set(0, -9999, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          trackInst.setMatrixAt(i, _dummy.matrix);
        }
      }
      trackInst.instanceMatrix.needsUpdate = true;

      const rover = surface.rover;
      if (rover.extractingId) {
        const target = surface.nodes.find((n) => n.id === rover.extractingId);
        if (target) {
          _shipCenter.set(0.88, 1.04, 2.08);
          roverGroup.localToWorld(_shipCenter);
          const targetH = evaluateSurfaceHeight(surface, target.x, target.y);
          _vec.set(target.x * SURFACE_TO_3D, targetH + 2.4, target.y * SURFACE_TO_3D);
          _dir.subVectors(_vec, _shipCenter);
          const len = Math.max(0.1, _dir.length());
          extractionLaser.position.copy(_shipCenter);
          extractionLaser.quaternion.setFromUnitVectors(_up, _dir.normalize());
          extractionLaser.scale.set(1 + Math.sin(surface.time * 28) * 0.25, len, 1 + Math.cos(surface.time * 28) * 0.25);
          laserMat.color.setHex(target.isRelay || target.isNexus ? 0xfbbf24 : 0x38bdf8);
          extractionLaser.visible = true;
        } else {
          extractionLaser.visible = false;
        }
      } else {
        extractionLaser.visible = false;
      }
      void dt;
    },

    projectSpaceCallouts(camera, viewW, viewH, spaceState, econ, upgrades, fxCallouts) {
      const projected = [];
      const tmp = _vec;
      const padL = 16;
      const padR = Math.max(238, viewW * 0.19);
      const padT = 62;
      const padB = 34;

      const toScreen = (wx, wy, wz) => {
        tmp.set(wx, wy, wz).project(camera);
        if (tmp.z > 1 || tmp.z < -1) return null;
        const sx = (tmp.x * 0.5 + 0.5) * viewW;
        const sy = (-tmp.y * 0.5 + 0.5) * viewH;
        if (sx < padL || sx > viewW - padR || sy < padT || sy > viewH - padB) return null;
        // Avoid overlapping bottom-left route deck or bottom-right radar pod
        if (sx < 300 && sy > viewH - 225) return null;
        if (sx > viewW - 210 && sy > viewH - 240) return null;
        return { x: sx, y: sy };
      };

      const target = spaceState.planets.find((p) => p.id === spaceState.selectedId)
        ?? spaceState.anomalies.find((a) => a.id === spaceState.selectedId);
      if (target) {
        const sc = toScreen(target.x * SPACE_TO_3D, (target.radius ?? 30) * SPACE_TO_3D * 1.28 + 3.2, target.y * SPACE_TO_3D);
        if (sc) {
          const plan = evaluateRouteOptions(spaceState.ship, target, econ, upgrades, spaceState.planets);
          const modeLabel = spaceState.routeMode === ROUTE_MODE_DRIFT ? `DRIFT -${plan.driftFuel}F` : `BURN -${plan.burnFuel}F`;
          projected.push({
            x: sc.x,
            y: sc.y,
            title: target.name,
            sub: `${plan.distGm} Gm · ${modeLabel}`,
            color: target.isRelayTarget ? '#fbbf24' : '#7dd3fc',
            alpha: 0.94,
          });
        }
      }

      for (const c of fxCallouts) {
        const sc = toScreen(c.x * SPACE_TO_3D, c.zOffset * 0.45, c.y * SPACE_TO_3D);
        if (sc) {
          projected.push({
            x: sc.x,
            y: sc.y - (1 - c.life / c.maxLife) * 14,
            title: c.title,
            sub: c.subtitle,
            color: c.color,
            alpha: Math.min(1, (c.life / c.maxLife) * 1.6),
          });
        }
      }
      return declutterCallouts(projected, 72, viewH - 46);
    },

    projectSurfaceCallouts(camera, viewW, viewH, surface, fxCallouts) {
      const projected = [];
      const tmp = _vec;
      const padL = 16;
      const padR = Math.max(238, viewW * 0.19);
      const padT = 62;
      const padB = 34;

      const toScreen = (wx, wy, wz) => {
        tmp.set(wx, wy, wz).project(camera);
        if (tmp.z > 1 || tmp.z < -1) return null;
        const sx = (tmp.x * 0.5 + 0.5) * viewW;
        const sy = (-tmp.y * 0.5 + 0.5) * viewH;
        if (sx < padL || sx > viewW - padR || sy < padT || sy > viewH - padB) return null;
        if (sx < 300 && sy > viewH - 225) return null;
        if (sx > viewW - 210 && sy > viewH - 240) return null;
        return { x: sx, y: sy };
      };

      for (const node of surface.nodes) {
        if (node.collected || (!node.pinged && !node.isRelay && !node.isNexus)) continue;
        const nh = evaluateSurfaceHeight(surface, node.x, node.y);
        const sc = toScreen(node.x * SURFACE_TO_3D, nh + (node.isRelay || node.isNexus ? 7.2 : 3.4), node.y * SURFACE_TO_3D);
        if (sc) {
          const dist = Math.hypot(node.x - surface.rover.x, node.y - surface.rover.y);
          if (dist < 680 || node.isRelay || node.isNexus) {
            projected.push({
              x: sc.x,
              y: sc.y,
              title: node.name.toUpperCase(),
              sub: dist <= node.radius + 46 ? 'PRESS [E] TO EXCAVATE' : `${Math.round(dist)} m`,
              color: node.isRelay || node.isNexus ? '#fbbf24' : '#34d399',
              alpha: dist <= node.radius + 46 ? 1 : 0.82,
            });
          }
        }
      }

      for (const c of fxCallouts) {
        const ch = evaluateSurfaceHeight(surface, c.x, c.y);
        const sc = toScreen(c.x * SURFACE_TO_3D, ch + 5.6, c.y * SURFACE_TO_3D);
        if (sc) {
          projected.push({
            x: sc.x,
            y: sc.y - (1 - c.life / c.maxLife) * 16,
            title: c.title,
            sub: c.subtitle,
            color: c.color,
            alpha: Math.min(1, (c.life / c.maxLife) * 1.5),
          });
        }
      }
      return declutterCallouts(projected, 72, viewH - 46);
    },
  };
}
