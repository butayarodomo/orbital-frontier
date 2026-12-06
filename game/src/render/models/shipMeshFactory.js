// Multi-part procedural 3D spacecraft (USV Aurelion + visual upgrades) and deep-space anomalies.

import * as THREE from '../../../vendor/three.module.min.js';

export function createShipMaterialKit() {
  return {
    hullWhite: new THREE.MeshPhysicalMaterial({
      color: 0xeaf1f8,
      metalness: 0.08,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.15,
    }),
    chassisDark: new THREE.MeshStandardMaterial({
      color: 0x1b2638,
      metalness: 0.55,
      roughness: 0.48,
      envMapIntensity: 0.9,
    }),
    kaptonGold: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.88,
      roughness: 0.26,
      envMapIntensity: 1.35,
    }),
    canopyGlass: new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      metalness: 0.05,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.55,
      envMapIntensity: 1.5,
    }),
    cyanGlow: new THREE.MeshStandardMaterial({
      color: 0x112233,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.4,
      roughness: 0.3,
    }),
    amberGlow: new THREE.MeshStandardMaterial({
      color: 0x221606,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.3,
      roughness: 0.3,
    }),
  };
}

export function createAurelionShipMesh() {
  const mat = createShipMaterialKit();
  const root = new THREE.Group();
  root.name = 'USV_Aurelion';

  // Forward fuselage wedge extruded symmetrically along Z (+Z is nose)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 3.2);
  hullShape.lineTo(0.85, 0.9);
  hullShape.lineTo(1.25, -1.9);
  hullShape.lineTo(0.55, -2.55);
  hullShape.lineTo(-0.55, -2.55);
  hullShape.lineTo(-1.25, -1.9);
  hullShape.lineTo(-0.85, 0.9);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.58,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.14,
    bevelThickness: 0.16,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.28, 0);

  const mainHull = new THREE.Mesh(hullGeo, mat.hullWhite);
  mainHull.name = 'mainHull';
  root.add(mainHull);

  // Dark graphite keel core + spine bridge
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 3.4), mat.chassisDark);
  spine.position.set(0, 0.35, -0.35);
  root.add(spine);

  // Nose interferometer sensor probe
  const noseProbe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 1.35, 10), mat.chassisDark);
  noseProbe.rotation.x = Math.PI / 2;
  noseProbe.position.set(0, 0.05, 3.75);
  root.add(noseProbe);
  const probeTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat.cyanGlow);
  probeTip.position.set(0, 0.05, 4.45);
  root.add(probeTip);

  // Cockpit glass canopy dome
  const canopyGeo = new THREE.CapsuleGeometry(0.42, 0.95, 8, 14);
  canopyGeo.rotateX(Math.PI / 2);
  const cockpitGlass = new THREE.Mesh(canopyGeo, mat.canopyGlass);
  cockpitGlass.name = 'cockpitGlass';
  cockpitGlass.scale.set(1.05, 0.65, 1.0);
  cockpitGlass.position.set(0, 0.55, 1.15);
  root.add(cockpitGlass);

  // Gold Kapton thermal aft cowl
  const kaptonShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.95, 8), mat.kaptonGold);
  kaptonShroud.rotation.x = Math.PI / 2;
  kaptonShroud.position.set(0, 0.12, -1.95);
  root.add(kaptonShroud);

  // Swept wing assemblies
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.85, 0.2);
  wingShape.lineTo(3.45, -1.35);
  wingShape.lineTo(3.25, -2.05);
  wingShape.lineTo(0.95, -1.75);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });
  wingGeo.rotateX(Math.PI / 2);

  const rightWing = new THREE.Mesh(wingGeo, mat.hullWhite);
  rightWing.position.set(0, 0.08, 0);
  root.add(rightWing);

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  root.add(leftWing);

  // Wingtip sensor pylons & navigation strobes
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 1.05), mat.chassisDark);
    fin.position.set(side * 3.25, 0.18, -1.65);
    root.add(fin);

    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      side < 0 ? mat.amberGlow : mat.cyanGlow,
    );
    navLight.position.set(side * 3.34, 0.45, -1.65);
    root.add(navLight);

    // Leading-edge emissive trim stripe
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 0.08), mat.cyanGlow);
    trim.position.set(side * 2.05, 0.12, -0.78);
    trim.rotation.y = side * -0.56;
    root.add(trim);
  }

  // Twin outboard Mach-diamond ion thruster nacelles
  const plumes = [];
  for (const side of [-1, 1]) {
    const pod = new THREE.Group();
    pod.position.set(side * 1.48, 0.05, -2.15);

    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.85, 14), mat.chassisDark);
    casing.rotation.x = Math.PI / 2;
    pod.add(casing);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.45, 14), mat.kaptonGold);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = -1.05;
    pod.add(nozzle);

    const coreGlow = new THREE.Mesh(new THREE.CircleGeometry(0.24, 14), mat.cyanGlow);
    coreGlow.rotation.y = Math.PI;
    coreGlow.position.z = -1.28;
    pod.add(coreGlow);

    // 3D exhaust plume cone + inner bright shock cone
    const outerPlumeGeo = new THREE.ConeGeometry(0.28, 2.3, 12);
    outerPlumeGeo.rotateX(-Math.PI / 2);
    outerPlumeGeo.translate(0, 0, -2.35);
    const outerPlumeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerPlume = new THREE.Mesh(outerPlumeGeo, outerPlumeMat);
    pod.add(outerPlume);

    const innerPlumeGeo = new THREE.ConeGeometry(0.14, 1.35, 10);
    innerPlumeGeo.rotateX(-Math.PI / 2);
    innerPlumeGeo.translate(0, 0, -1.9);
    const innerPlume = new THREE.Mesh(
      innerPlumeGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    pod.add(innerPlume);

    plumes.push({ outerPlume, outerPlumeMat, innerPlume });
    root.add(pod);
  }

  // Dorsal spinning Interferometer radar dish
  const dishAssembly = new THREE.Group();
  dishAssembly.position.set(0, 0.68, -0.72);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.48, 8), mat.chassisDark);
  dishAssembly.add(mast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.12, 0.22, 16, 1, true), mat.hullWhite);
  dish.material = mat.hullWhite.clone();
  dish.material.side = THREE.DoubleSide;
  dish.rotation.x = 0.72;
  dish.position.set(0, 0.28, 0.08);
  dishAssembly.add(dish);
  const feed = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat.cyanGlow);
  feed.position.set(0, 0.46, 0.34);
  dishAssembly.add(feed);
  root.add(dishAssembly);

  // Upgrade visible attachments (Cryo Saddle Tanks, Gold Thermal Armor, Deep Scanner Array)
  const upgradeTanks = new THREE.Group();
  for (const side of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.95, 6, 10), mat.chassisDark);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(side * 1.12, 0.34, -0.45);
    upgradeTanks.add(tank);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10), mat.cyanGlow);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(side * 1.12, 0.34, -0.45);
    upgradeTanks.add(collar);
  }
  upgradeTanks.visible = false;
  root.add(upgradeTanks);

  const upgradeArmor = new THREE.Group();
  for (const side of [-1, 1]) {
    const shieldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 1.9), mat.kaptonGold);
    shieldPlate.position.set(side * 0.96, 0.12, 1.3);
    shieldPlate.rotation.y = side * -0.25;
    upgradeArmor.add(shieldPlate);
  }
  upgradeArmor.visible = false;
  root.add(upgradeArmor);

  const upgradeScanner = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.05, 8, 24),
    mat.amberGlow,
  );
  upgradeScanner.position.set(0, 0.92, -0.72);
  upgradeScanner.rotation.x = Math.PI / 2;
  upgradeScanner.visible = false;
  root.add(upgradeScanner);

  return {
    root,
    plumes,
    dishAssembly,
    updateState(ship, upgrades, time) {
      upgradeTanks.visible = (upgrades.fuelTank ?? 0) >= 1;
      upgradeArmor.visible = (upgrades.hull ?? 0) >= 1;
      upgradeScanner.visible = (upgrades.scanner ?? 0) >= 2;

      dishAssembly.rotation.y = time * 1.6;
      if (upgradeScanner.visible) upgradeScanner.rotation.z = -time * 1.2;

      const scaleZ = ship.thrusting ? (ship.overdrive ? 1.85 : 1.05) + Math.sin(time * 32) * 0.16 : 0.12;
      const scaleW = ship.overdrive ? 1.35 : 1.0;
      const colHex = ship.overdrive ? 0x7dd3fc : ship.rcsMode ? 0xf59e0b : 0x38bdf8;
      for (const p of plumes) {
        p.outerPlume.scale.set(scaleW, scaleW, scaleZ);
        p.innerPlume.scale.set(scaleW, scaleW, Math.max(0.15, scaleZ * 0.92));
        p.outerPlumeMat.color.setHex(colHex);
        p.outerPlumeMat.opacity = ship.thrusting ? (ship.overdrive ? 0.92 : 0.72) : 0.18;
      }

      if (ship.hitFlash > 0) {
        mat.hullWhite.emissive.setHex(0xf97316);
        mat.hullWhite.emissiveIntensity = ship.hitFlash * 2.2;
      } else {
        mat.hullWhite.emissive.setHex(0x000000);
        mat.hullWhite.emissiveIntensity = 0;
      }
    },
  };
}

export function createAnomalyMesh3D(anomalyDef) {
  const mat = createShipMaterialKit();
  const group = new THREE.Group();
  group.name = `Anomaly_${anomalyDef.id}`;

  if (anomalyDef.id === 'pioneer-beacon') {
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.4, 8), mat.kaptonGold);
    group.add(bus);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.55, 16, 1, true), mat.hullWhite);
    dish.position.y = 1.05;
    dish.rotation.x = Math.PI;
    group.add(dish);
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x0f2d5e,
      metalness: 0.65,
      roughness: 0.25,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.3,
    });
    for (let i = 0; i < 4; i += 1) {
      const arm = new THREE.Group();
      arm.rotation.y = (i * Math.PI) / 2;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.95), solarMat);
      wing.position.x = 2.25;
      arm.add(wing);
      group.add(arm);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat.amberGlow);
    beacon.position.y = 1.55;
    group.add(beacon);
  } else if (anomalyDef.id === 'slingshot-buoy') {
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.24, 12, 32), mat.chassisDark);
    group.add(outerRing);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 10, 28), mat.cyanGlow);
    group.add(innerRing);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.45), mat.kaptonGold);
      fin.position.set(Math.cos(a) * 2.55, Math.sin(a) * 2.55, 0);
      fin.rotation.z = a;
      group.add(fin);
    }
  } else {
    // USV Hyperion-III Derelict Cruiser Wreck
    const fwd = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 2.8), mat.chassisDark);
    fwd.position.set(-0.35, 0.2, 1.3);
    fwd.rotation.set(0.18, 0.15, -0.22);
    group.add(fwd);

    const aft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 2.2), mat.hullWhite);
    aft.position.set(0.4, -0.15, -1.6);
    aft.rotation.set(-0.15, -0.25, 0.3);
    group.add(aft);

    const truss = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 6), mat.kaptonGold);
    truss.rotation.x = Math.PI / 2;
    group.add(truss);

    const distress = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mat.amberGlow);
    distress.position.set(0, 0.85, 0.2);
    group.add(distress);
  }

  return group;
}
