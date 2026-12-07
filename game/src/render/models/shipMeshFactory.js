// Multi-part procedural 3D spacecraft (USV Aurelion with hull panel textures & Fresnel plumes) and anomalies.

import * as THREE from '../../../vendor/three.module.min.js';
import { getAerospaceHullMaps } from '../hullTextures.js';

export function createShipMaterialKit() {
  const hullMaps = getAerospaceHullMaps();
  return {
    hullWhite: new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      map: hullMaps.map,
      bumpMap: hullMaps.bumpMap,
      bumpScale: 0.04,
      metalness: 0.14,
      roughness: 0.28,
      clearcoat: 0.82,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.2,
    }),
    chassisDark: new THREE.MeshStandardMaterial({
      color: 0x1b273b,
      bumpMap: hullMaps.bumpMap,
      bumpScale: 0.03,
      metalness: 0.62,
      roughness: 0.42,
      envMapIntensity: 0.95,
    }),
    kaptonGold: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      bumpMap: hullMaps.bumpMap,
      bumpScale: 0.04,
      metalness: 0.9,
      roughness: 0.24,
      envMapIntensity: 1.4,
    }),
    canopyGlass: new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      metalness: 0.08,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.68,
      envMapIntensity: 1.6,
    }),
    cyanGlow: new THREE.MeshStandardMaterial({
      color: 0x112233,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.5,
      roughness: 0.28,
    }),
    amberGlow: new THREE.MeshStandardMaterial({
      color: 0x221606,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.4,
      roughness: 0.28,
    }),
  };
}

function createSoftPlumeMaterial(hexColor) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: 0.75 },
      uTime: { value: 0 },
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
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float facing = abs(dot(normalize(vNormalView + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))));
        float softEdge = pow(max(0.0001, facing), 1.45);
        float along = smoothstep(0.0, 0.85, vUv.y);
        float mach = 0.78 + 0.22 * sin(vUv.y * 26.0 - uTime * 28.0);
        float alpha = softEdge * along * uOpacity * mach;
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), pow(max(0.0001, vUv.y), 2.8) * 0.7);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
  });
}

export function createAurelionShipMesh() {
  const mat = createShipMaterialKit();
  const root = new THREE.Group();
  root.name = 'USV_Aurelion';
  root.scale.setScalar(1.38);

  // Tapered forward fuselage wedge (+Z is nose)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 3.35);
  hullShape.lineTo(0.82, 1.05);
  hullShape.lineTo(1.28, -1.85);
  hullShape.lineTo(0.58, -2.55);
  hullShape.lineTo(-0.58, -2.55);
  hullShape.lineTo(-1.28, -1.85);
  hullShape.lineTo(-0.82, 1.05);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.54,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.16,
    bevelThickness: 0.18,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.28, 0);

  const mainHull = new THREE.Mesh(hullGeo, mat.hullWhite);
  mainHull.name = 'mainHull';
  root.add(mainHull);

  // Dark titanium spine bridge + twin forward intake cowls
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 3.45), mat.chassisDark);
  spine.position.set(0, 0.36, -0.32);
  root.add(spine);

  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 1.55), mat.chassisDark);
    intake.position.set(side * 0.92, 0.16, 0.35);
    root.add(intake);
    const intakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.08), mat.cyanGlow);
    intakeGlow.position.set(side * 0.92, 0.16, 1.14);
    root.add(intakeGlow);
  }

  // Nose interferometer sensor probe
  const noseProbe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 1.4, 12), mat.chassisDark);
  noseProbe.rotation.x = Math.PI / 2;
  noseProbe.position.set(0, 0.06, 3.88);
  root.add(noseProbe);
  const probeTip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat.cyanGlow);
  probeTip.position.set(0, 0.06, 4.62);
  root.add(probeTip);

  // Cockpit glass canopy + structural frame rib
  const canopyGeo = new THREE.CapsuleGeometry(0.42, 0.98, 8, 14);
  canopyGeo.rotateX(Math.PI / 2);
  const cockpitGlass = new THREE.Mesh(canopyGeo, mat.canopyGlass);
  cockpitGlass.name = 'cockpitGlass';
  cockpitGlass.scale.set(1.06, 0.66, 1.0);
  cockpitGlass.position.set(0, 0.56, 1.18);
  root.add(cockpitGlass);

  const canopyBow = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 6, 16, Math.PI), mat.chassisDark);
  canopyBow.position.set(0, 0.56, 1.32);
  root.add(canopyBow);

  // Gold Kapton thermal aft cowl
  const kaptonShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.88, 0.95, 8), mat.kaptonGold);
  kaptonShroud.rotation.x = Math.PI / 2;
  kaptonShroud.position.set(0, 0.12, -1.95);
  root.add(kaptonShroud);

  // Swept delta wings with thermal trim
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.85, 0.25);
  wingShape.lineTo(3.55, -1.38);
  wingShape.lineTo(3.32, -2.12);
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

  // Wingtip sensor pylons, nav strobes & lateral RCS thruster puffs
  const rcsPuffs = [];
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 1.12), mat.chassisDark);
    fin.position.set(side * 3.32, 0.2, -1.68);
    root.add(fin);

    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      side < 0 ? mat.amberGlow : mat.cyanGlow,
    );
    navLight.position.set(side * 3.4, 0.5, -1.68);
    root.add(navLight);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.08, 0.09), mat.cyanGlow);
    trim.position.set(side * 2.1, 0.13, -0.78);
    trim.rotation.y = side * -0.56;
    root.add(trim);

    const rcsMat = createSoftPlumeMaterial(0xfbbf24);
    const rcsGeo = new THREE.ConeGeometry(0.14, 0.9, 10, 1, true);
    rcsGeo.rotateZ(side * (Math.PI / 2));
    rcsGeo.translate(side * 0.45, 0, 0);
    const rcsMesh = new THREE.Mesh(rcsGeo, rcsMat);
    rcsMesh.position.set(side * 1.1, 0.14, 1.45);
    rcsMesh.visible = false;
    root.add(rcsMesh);
    rcsPuffs.push({ side, mesh: rcsMesh, mat: rcsMat });
  }

  // Twin outboard ion thruster nacelles + upgrade outboard boosters
  const plumes = [];
  const makeNacelle = (xPos, yPos, zPos, scale = 1.0) => {
    const pod = new THREE.Group();
    pod.position.set(xPos, yPos, zPos);
    pod.scale.setScalar(scale);

    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 1.85, 14), mat.chassisDark);
    casing.rotation.x = Math.PI / 2;
    pod.add(casing);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.48, 14), mat.kaptonGold);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = -1.05;
    pod.add(nozzle);

    const coreGlow = new THREE.Mesh(new THREE.CircleGeometry(0.24, 14), mat.cyanGlow);
    coreGlow.rotation.y = Math.PI;
    coreGlow.position.z = -1.3;
    pod.add(coreGlow);

    const outerGeo = new THREE.ConeGeometry(0.34, 2.8, 14, 1, true);
    outerGeo.rotateX(-Math.PI / 2);
    outerGeo.translate(0, 0, -2.6);
    const outerMat = createSoftPlumeMaterial(0x38bdf8);
    const outerPlume = new THREE.Mesh(outerGeo, outerMat);
    pod.add(outerPlume);

    const innerGeo = new THREE.ConeGeometry(0.15, 1.6, 10, 1, true);
    innerGeo.rotateX(-Math.PI / 2);
    innerGeo.translate(0, 0, -2.05);
    const innerMat = createSoftPlumeMaterial(0xffffff);
    const innerPlume = new THREE.Mesh(innerGeo, innerMat);
    pod.add(innerPlume);

    plumes.push({ outerPlume, outerMat, innerPlume, innerMat, isBooster: scale < 0.9 });
    return pod;
  };

  root.add(makeNacelle(-1.48, 0.05, -2.15, 1.0));
  root.add(makeNacelle(1.48, 0.05, -2.15, 1.0));

  const upgradeBoosters = new THREE.Group();
  upgradeBoosters.add(makeNacelle(-2.35, 0.02, -2.05, 0.72));
  upgradeBoosters.add(makeNacelle(2.35, 0.02, -2.05, 0.72));
  upgradeBoosters.visible = false;
  root.add(upgradeBoosters);

  // Dorsal spinning Interferometer radar dish
  const dishAssembly = new THREE.Group();
  dishAssembly.position.set(0, 0.68, -0.72);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.48, 8), mat.chassisDark);
  dishAssembly.add(mast);
  const dishMat = mat.hullWhite.clone();
  dishMat.side = THREE.DoubleSide;
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.12, 0.22, 16, 1, true), dishMat);
  dish.rotation.x = 0.72;
  dish.position.set(0, 0.28, 0.08);
  dishAssembly.add(dish);
  const feed = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat.cyanGlow);
  feed.position.set(0, 0.46, 0.34);
  dishAssembly.add(feed);
  root.add(dishAssembly);

  // Visible hardware upgrades
  const upgradeTanks = new THREE.Group();
  for (const side of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.98, 6, 10), mat.chassisDark);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(side * 1.12, 0.36, -0.45);
    upgradeTanks.add(tank);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.2, 10), mat.cyanGlow);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(side * 1.12, 0.36, -0.45);
    upgradeTanks.add(collar);
  }
  upgradeTanks.visible = false;
  root.add(upgradeTanks);

  const upgradeArmor = new THREE.Group();
  for (const side of [-1, 1]) {
    const shieldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 1.95), mat.kaptonGold);
    shieldPlate.position.set(side * 0.96, 0.14, 1.32);
    shieldPlate.rotation.y = side * -0.25;
    upgradeArmor.add(shieldPlate);
  }
  upgradeArmor.visible = false;
  root.add(upgradeArmor);

  const upgradeScanner = new THREE.Group();
  const haloA = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 8, 28), mat.amberGlow);
  haloA.rotation.x = Math.PI / 2;
  const haloB = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 8, 24), mat.cyanGlow);
  haloB.rotation.x = Math.PI * 0.35;
  upgradeScanner.add(haloA, haloB);
  upgradeScanner.position.set(0, 0.94, -0.72);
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
      upgradeBoosters.visible = (upgrades.thruster ?? 0) >= 2;

      dishAssembly.rotation.y = time * 1.6;
      if (upgradeScanner.visible) {
        upgradeScanner.children[0].rotation.z = -time * 1.2;
        upgradeScanner.children[1].rotation.y = time * 1.8;
      }

      const scaleZ = ship.thrusting ? (ship.overdrive ? 1.85 : 1.08) + Math.sin(time * 32) * 0.12 : 0.14;
      const scaleW = ship.overdrive ? 1.32 : 1.0;
      const colHex = ship.overdrive ? 0x93c5fd : ship.rcsMode ? 0xf59e0b : 0x38bdf8;
      for (const p of plumes) {
        if (p.isBooster && !upgradeBoosters.visible) continue;
        p.outerPlume.scale.set(scaleW, scaleW, scaleZ);
        p.innerPlume.scale.set(scaleW, scaleW, Math.max(0.18, scaleZ * 0.92));
        p.outerMat.uniforms.uColor.value.setHex(colHex);
        p.outerMat.uniforms.uOpacity.value = ship.thrusting ? (ship.overdrive ? 0.94 : 0.76) : 0.22;
        p.outerMat.uniforms.uTime.value = time;
        p.innerMat.uniforms.uOpacity.value = ship.thrusting ? 0.92 : 0.25;
        p.innerMat.uniforms.uTime.value = time;
      }

      for (const rcs of rcsPuffs) {
        const firing = ship.thrusting && ship.turningDir !== 0 && Math.sign(rcs.side) === -Math.sign(ship.turningDir);
        rcs.mesh.visible = firing;
        if (firing) rcs.mat.uniforms.uTime.value = time;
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
      metalness: 0.68,
      roughness: 0.24,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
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
