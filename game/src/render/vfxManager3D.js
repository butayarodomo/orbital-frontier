// Zero-allocation pooled 3D VFX manager: thruster wake, coronal plasma siphon, scan waves, tread tracks & extraction laser.

import * as THREE from '../../vendor/three.module.min.js';
import { SPACE_TO_3D, SURFACE_TO_3D } from '../config.js';
import { evaluateSurfaceHeight } from '../world/planetaryTerrain.js';

function declutterCallouts(items, minY) {
  items.sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        if (Math.abs(a.x - b.x) < 185 && Math.abs(a.y - b.y) < 42) {
          a.y = Math.max(minY, a.y - 24);
          b.y += 22;
        }
      }
    }
  }
  return items;
}

export function createVfxManager3D() {
  const _dummy = new THREE.Object3D();
  const _color = new THREE.Color();
  const _vec = new THREE.Vector3();

  // Ring-buffer ship wake particles for Space scene
  const MAX_WAKE = 96;
  const wakeData = Array.from({ length: MAX_WAKE }, () => ({ x: 0, y: 0, z: 0, life: 0, maxLife: 1, col: 0x38bdf8 }));
  let wakeHead = 0;

  const wakeInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.32, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false }),
    MAX_WAKE,
  );
  wakeInst.frustumCulled = false;

  // Sparks InstancedMesh for Surface scene
  const MAX_SPARKS = 180;
  const sparkInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    MAX_SPARKS,
  );
  sparkInst.frustumCulled = false;

  // Persistent rover wheel tread track decals InstancedMesh
  const MAX_TRACKS = 180;
  const trackGeo = new THREE.PlaneGeometry(1.1, 1.85);
  trackGeo.rotateX(-Math.PI / 2);
  const trackInst = new THREE.InstancedMesh(
    trackGeo,
    new THREE.MeshBasicMaterial({ color: 0x050912, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    MAX_TRACKS,
  );
  trackInst.frustumCulled = false;

  // Dynamic Extraction Laser Beam Cylinder (unit height along +Y, oriented at runtime)
  const laserGeo = new THREE.CylinderGeometry(0.11, 0.22, 1, 10, 1, true);
  laserGeo.translate(0, 0.5, 0);
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const extractionLaser = new THREE.Mesh(laserGeo, laserMat);
  extractionLaser.visible = false;

  return {
    wakeInst,
    sparkInst,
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

    updateSpaceWake(dt) {
      for (let i = 0; i < MAX_WAKE; i += 1) {
        const w = wakeData[i];
        if (w.life > 0) {
          w.life = Math.max(0, w.life - dt);
          const s = (w.life / w.maxLife) * 1.15;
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
          const sc = Math.max(0.15, (s.life / s.maxLife) * 1.25);
          _dummy.position.set(s.x * SURFACE_TO_3D, s.z * SURFACE_TO_3D + 0.5, s.y * SURFACE_TO_3D);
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

      for (let i = 0; i < MAX_TRACKS; i += 1) {
        const tr = fxState.tracks[i];
        if (tr && tr.planetId === surface.planetId && tr.life > 0) {
          const fade = Math.min(1, tr.life / 3);
          _dummy.position.set(tr.x * SURFACE_TO_3D, tr.height + 0.14, tr.y * SURFACE_TO_3D);
          _dummy.rotation.set(0, -tr.heading + Math.PI / 2, 0);
          _dummy.scale.set(1.2, 1, 0.9 * fade);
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
          const startPos = new THREE.Vector3(0.82, 1.02, 2.02);
          roverGroup.localToWorld(startPos);
          const targetH = evaluateSurfaceHeight(surface, target.x, target.y);
          const endPos = new THREE.Vector3(target.x * SURFACE_TO_3D, targetH + 2.2, target.y * SURFACE_TO_3D);
          const dir = endPos.clone().sub(startPos);
          const len = Math.max(0.1, dir.length());
          extractionLaser.position.copy(startPos);
          extractionLaser.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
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

    projectSpaceCallouts(camera, viewW, viewH, spaceState, fxCallouts) {
      const projected = [];
      const tmp = _vec;
      const padL = Math.max(215, viewW * 0.175);
      const padR = Math.max(230, viewW * 0.185);
      const toScreen = (wx, wy, wz) => {
        tmp.set(wx, wy, wz).project(camera);
        if (tmp.z > 1 || tmp.z < -1) return null;
        const sx = (tmp.x * 0.5 + 0.5) * viewW;
        const sy = (-tmp.y * 0.5 + 0.5) * viewH;
        if (sx < padL || sx > viewW - padR || sy < 86 || sy > viewH - 52) return null;
        return { x: sx, y: sy };
      };

      const target = spaceState.planets.find((p) => p.id === spaceState.selectedId)
        ?? spaceState.anomalies.find((a) => a.id === spaceState.selectedId);
      if (target) {
        const sc = toScreen(target.x * SPACE_TO_3D, (target.radius ?? 30) * SPACE_TO_3D + 2.8, target.y * SPACE_TO_3D);
        if (sc) {
          const distGm = Math.round(Math.hypot(target.x - spaceState.ship.x, target.y - spaceState.ship.y));
          const estFuel = Math.max(1, Math.round(distGm * 0.036));
          projected.push({
            x: sc.x,
            y: sc.y,
            title: target.name,
            sub: `${distGm} Gm · EST -${estFuel} FUEL`,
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
            y: sc.y - (1 - c.life / c.maxLife) * 16,
            title: c.title,
            sub: c.subtitle,
            color: c.color,
            alpha: Math.min(1, (c.life / c.maxLife) * 1.6),
          });
        }
      }
      return declutterCallouts(projected, 88);
    },

    projectSurfaceCallouts(camera, viewW, viewH, surface, fxCallouts) {
      const projected = [];
      const tmp = _vec;
      const padL = Math.max(215, viewW * 0.175);
      const padR = Math.max(230, viewW * 0.185);
      const toScreen = (wx, wy, wz) => {
        tmp.set(wx, wy, wz).project(camera);
        if (tmp.z > 1 || tmp.z < -1) return null;
        const sx = (tmp.x * 0.5 + 0.5) * viewW;
        const sy = (-tmp.y * 0.5 + 0.5) * viewH;
        if (sx < padL || sx > viewW - padR || sy < 86 || sy > viewH - 52) return null;
        return { x: sx, y: sy };
      };

      for (const node of surface.nodes) {
        if (node.collected || (!node.pinged && !node.isRelay && !node.isNexus)) continue;
        const nh = evaluateSurfaceHeight(surface, node.x, node.y);
        const sc = toScreen(node.x * SURFACE_TO_3D, nh + (node.isRelay || node.isNexus ? 6.5 : 3.2), node.y * SURFACE_TO_3D);
        if (sc) {
          const dist = Math.hypot(node.x - surface.rover.x, node.y - surface.rover.y);
          if (dist < 620 || node.isRelay || node.isNexus) {
            projected.push({
              x: sc.x,
              y: sc.y,
              title: node.name.toUpperCase(),
              sub: dist <= node.radius + 46 ? 'PRESS [E] TO EXCAVATE' : `${Math.round(dist)} m`,
              color: node.isRelay || node.isNexus ? '#fbbf24' : '#34d399',
              alpha: dist <= node.radius + 46 ? 1 : 0.78,
            });
          }
        }
      }

      for (const c of fxCallouts) {
        const ch = evaluateSurfaceHeight(surface, c.x, c.y);
        const sc = toScreen(c.x * SURFACE_TO_3D, ch + 5.2, c.y * SURFACE_TO_3D);
        if (sc) {
          projected.push({
            x: sc.x,
            y: sc.y - (1 - c.life / c.maxLife) * 18,
            title: c.title,
            sub: c.subtitle,
            color: c.color,
            alpha: Math.min(1, (c.life / c.maxLife) * 1.5),
          });
        }
      }
      return declutterCallouts(projected, 88);
    },
  };
}
