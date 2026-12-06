// Multi-part articulated 6-wheel M.A.R.V. Pathfinder rover + LZ-ALPHA Orbital Lander 3D factories.

import * as THREE from '../../../vendor/three.module.min.js';
import { createShipMaterialKit } from './shipMeshFactory.js';

export function createRoverMesh3D() {
  const mat = createShipMaterialKit();
  const wheelRubber = new THREE.MeshStandardMaterial({
    color: 0x161b24,
    roughness: 0.9,
    metalness: 0.15,
  });
  const wheelRim = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.82,
    roughness: 0.3,
  });

  const root = new THREE.Group();
  root.name = 'MARV_Pathfinder';

  // Sculpted chassis deck (+Z forward)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.56, 3.05), mat.hullWhite);
  deck.position.y = 0.88;
  deck.castShadow = true;
  root.add(deck);

  // Dark titanium lower undercarriage frame
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 2.75), mat.chassisDark);
  spine.position.y = 0.52;
  spine.castShadow = true;
  root.add(spine);

  // Pressurized sloped cab dome front + sensor bar
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.55, 1.15), mat.hullWhite);
  cab.position.set(0, 1.32, 0.58);
  cab.castShadow = true;
  root.add(cab);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 0.35), mat.canopyGlass);
  visor.position.set(0, 1.35, 1.12);
  visor.rotation.x = -0.32;
  root.add(visor);

  // Rear Kapton RTG reactor fin array
  const rtgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.85, 8), mat.kaptonGold);
  rtgCore.rotation.z = Math.PI / 2;
  rtgCore.position.set(0, 1.24, -1.1);
  rtgCore.castShadow = true;
  root.add(rtgCore);

  // Volumetric dual forward LED headlight cones gently angled parallel to horizon
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xbfe8ff,
    transparent: true,
    opacity: 0.11,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const side of [-1, 1]) {
    const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mat.cyanGlow);
    headlamp.position.set(side * 0.65, 1.0, 1.54);
    root.add(headlamp);

    const beamGeo = new THREE.ConeGeometry(1.45, 7.2, 14, 1, true);
    beamGeo.translate(0, -3.6, 0);
    beamGeo.rotateX(-Math.PI * 0.48);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * 0.65, 1.02, 1.56);
    root.add(beam);
  }

  // Dorsal rotating spectrograph dish
  const dishAssembly = new THREE.Group();
  dishAssembly.position.set(-0.35, 1.58, -0.18);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.48, 8), mat.chassisDark);
  mast.position.y = 0.24;
  dishAssembly.add(mast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.1, 0.18, 14, 1, true), mat.hullWhite);
  dish.material = mat.hullWhite.clone();
  dish.material.side = THREE.DoubleSide;
  dish.rotation.x = 0.72;
  dish.position.set(0, 0.52, 0.06);
  dishAssembly.add(dish);
  const feed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat.amberGlow);
  feed.position.set(0, 0.68, 0.25);
  dishAssembly.add(feed);
  root.add(dishAssembly);

  // Articulated Plasma Extraction Drill Arm (right bow)
  const drillArm = new THREE.Group();
  drillArm.position.set(0.82, 1.02, 0.95);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.05), mat.kaptonGold);
  boom.position.set(0, 0, 0.5);
  drillArm.add(boom);
  const drillEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.35, 10), mat.cyanGlow);
  drillEmitter.rotation.x = Math.PI / 2;
  drillEmitter.position.set(0, 0, 1.08);
  drillArm.add(drillEmitter);
  root.add(drillArm);

  // 6 Articulated Wheels on Rocker-Bogie struts
  const wheels = [];
  const wheelZ = [1.18, 0.0, -1.18];
  for (const side of [-1, 1]) {
    const rockerBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.5), mat.chassisDark);
    rockerBar.position.set(side * 1.15, 0.54, 0);
    root.add(rockerBar);

    for (let wi = 0; wi < 3; wi += 1) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(side * 1.38, 0.44, wheelZ[wi]);

      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.38, 14), wheelRubber);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      spinGroup.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 8), wheelRim);
      hub.rotation.z = Math.PI / 2;
      spinGroup.add(hub);

      // Visible spokes/treads so wheel spin is unmistakable
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.65), wheelRim);
      spinGroup.add(bar);

      steerPivot.add(spinGroup);
      root.add(steerPivot);
      wheels.push({ steerPivot, spinGroup, isFront: wi === 0 });
    }
  }

  return {
    root,
    dishAssembly,
    drillArm,
    drillEmitter,
    updateState(rover) {
      dishAssembly.rotation.y = rover.dishAngle;
      for (const w of wheels) {
        if (w.isFront) w.steerPivot.rotation.y = rover.steerAngle;
        w.spinGroup.rotation.x = rover.wheelSpin;
      }
      if (rover.extractingId) {
        drillArm.rotation.x = -0.18 + Math.sin(rover.dishAngle * 7) * 0.08;
      } else {
        drillArm.rotation.x = 0.06;
      }
      if (rover.hitFlash > 0) {
        mat.hullWhite.emissive.setHex(0xf97316);
        mat.hullWhite.emissiveIntensity = rover.hitFlash * 2.2;
      } else {
        mat.hullWhite.emissive.setHex(0x000000);
        mat.hullWhite.emissiveIntensity = 0;
      }
    },
  };
}

export function createLanderMesh3D() {
  const mat = createShipMaterialKit();
  const group = new THREE.Group();
  group.name = 'LZ_Alpha_Lander';

  // Apron octagonal landing pad ring
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.25, 16), mat.chassisDark);
  pad.position.y = 0.12;
  pad.receiveShadow = true;
  group.add(pad);

  const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.08, 8, 32), mat.cyanGlow);
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.26;
  group.add(beaconRing);

  // Main ascent capsule body
  const baseStage = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 1.35, 8), mat.kaptonGold);
  baseStage.position.y = 1.65;
  baseStage.castShadow = true;
  group.add(baseStage);

  const upperPod = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.55, 1.55, 10), mat.hullWhite);
  upperPod.position.y = 3.05;
  upperPod.castShadow = true;
  group.add(upperPod);

  const cupola = new THREE.Mesh(new THREE.SphereGeometry(1.02, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat.canopyGlass);
  cupola.position.y = 3.78;
  group.add(cupola);

  // 4 hydraulic landing struts + footpads
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.3, 8), mat.chassisDark);
    leg.position.set(Math.cos(a) * 2.15, 1.05, Math.sin(a) * 2.15);
    leg.rotation.z = Math.cos(a) * 0.48;
    leg.rotation.x = -Math.sin(a) * 0.48;
    leg.castShadow = true;
    group.add(leg);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.2, 8), mat.chassisDark);
    foot.position.set(Math.cos(a) * 2.75, 0.3, Math.sin(a) * 2.75);
    group.add(foot);
  }

  // Tall beacon mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 8), mat.chassisDark);
  mast.position.set(0, 4.95, 0);
  group.add(mast);
  const lightOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat.amberGlow);
  lightOrb.position.set(0, 5.75, 0);
  group.add(lightOrb);

  return group;
}
