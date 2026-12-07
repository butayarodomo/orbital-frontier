// Articulated 6-wheel rocker-bogie M.A.R.V. Pathfinder rover + detailed LZ-ALPHA Lander with soft-Fresnel headlights.

import * as THREE from '../../../vendor/three.module.min.js';
import { createShipMaterialKit } from './shipMeshFactory.js';

function createSoftHeadlightBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xcffafe) },
      uIntensity: { value: 0.22 },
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
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edge = abs(dot(normalize(vNormalView + vec3(1e-5)), normalize(vViewDir + vec3(1e-5))));
        float softCone = pow(max(0.0001, edge), 1.85);
        // vUv.y == 1 at emitter tip, 0 at far cone mouth
        float distFade = pow(max(0.0001, vUv.y), 1.65) * smoothstep(0.0, 0.22, vUv.y);
        float alpha = softCone * distFade * uIntensity;
        gl_FragColor = vec4(uColor * alpha * 1.4, clamp(alpha, 0.0, 0.42));
      }
    `,
  });
}

function createGroundPoolTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(186, 230, 253, 0.45)');
  g.addColorStop(0.5, 'rgba(125, 211, 252, 0.16)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoverMesh3D() {
  const mat = createShipMaterialKit();
  const wheelRubber = new THREE.MeshStandardMaterial({
    color: 0x161c26,
    roughness: 0.92,
    metalness: 0.14,
  });
  const wheelRim = new THREE.MeshStandardMaterial({
    color: 0xb0bed0,
    metalness: 0.86,
    roughness: 0.26,
  });
  const canisterOffMat = new THREE.MeshStandardMaterial({
    color: 0x1f2b3d,
    metalness: 0.5,
    roughness: 0.3,
  });
  const canisterOnMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x34d399,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });

  const root = new THREE.Group();
  root.name = 'MARV_Pathfinder';
  root.scale.setScalar(1.16);

  // Tapered armored chassis tub (+Z forward)
  const tubShape = new THREE.Shape();
  tubShape.moveTo(-1.02, 1.55);
  tubShape.lineTo(1.02, 1.55);
  tubShape.lineTo(1.18, 0.85);
  tubShape.lineTo(1.18, -1.45);
  tubShape.lineTo(0.88, -1.72);
  tubShape.lineTo(-0.88, -1.72);
  tubShape.lineTo(-1.18, -1.45);
  tubShape.lineTo(-1.18, 0.85);
  tubShape.closePath();

  const deckGeo = new THREE.ExtrudeGeometry(tubShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.09,
    bevelThickness: 0.08,
  });
  deckGeo.rotateX(Math.PI / 2);
  deckGeo.translate(0, 1.1, 0);
  const deck = new THREE.Mesh(deckGeo, mat.hullWhite);
  deck.castShadow = true;
  root.add(deck);

  // Dark titanium lower spine + front skid bumper
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.34, 2.88), mat.chassisDark);
  spine.position.set(0, 0.54, -0.05);
  spine.castShadow = true;
  root.add(spine);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 0.28), mat.chassisDark);
  bumper.position.set(0, 0.72, 1.68);
  root.add(bumper);

  // Pressurized sloped cab + roll-cage frame bars
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 1.18), mat.hullWhite);
  cab.position.set(0, 1.38, 0.52);
  cab.castShadow = true;
  root.add(cab);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 0.36), mat.canopyGlass);
  visor.position.set(0, 1.4, 1.08);
  visor.rotation.x = -0.32;
  root.add(visor);

  for (const side of [-1, 1]) {
    const cageBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.25, 8), mat.chassisDark);
    cageBar.rotation.x = Math.PI / 2;
    cageBar.position.set(side * 0.84, 1.66, 0.42);
    root.add(cageBar);
  }

  // Rear Kapton RTG reactor core + cooling fins
  const rtgCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.92, 8), mat.kaptonGold);
  rtgCore.rotation.z = Math.PI / 2;
  rtgCore.position.set(0, 1.32, -1.18);
  rtgCore.castShadow = true;
  root.add(rtgCore);
  for (let f = -1; f <= 1; f += 1) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 0.72), mat.chassisDark);
    fin.position.set(f * 0.26, 1.38, -1.24);
    root.add(fin);
  }

  // 3 visible Sample Core Canisters on left flank that glow as cargo fills
  const canisters = [];
  for (let c = 0; c < 3; c += 1) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.44, 10), canisterOffMat);
    tube.position.set(-1.12, 1.22, 0.2 - c * 0.38);
    root.add(tube);
    canisters.push(tube);
  }

  // Stereo Mast-Cam optical tower
  const camNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 8), mat.chassisDark);
  camNeck.position.set(0.45, 1.82, 0.75);
  root.add(camNeck);
  const camHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.22), mat.hullWhite);
  camHead.position.set(0.45, 2.2, 0.78);
  root.add(camHead);
  for (const eye of [-0.11, 0.11]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 10), mat.cyanGlow);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.45 + eye, 2.2, 0.9);
    root.add(lens);
  }

  // Soft Fresnel-faded LED headlight beams + warm ground light pool
  const beamMat = createSoftHeadlightBeamMaterial();
  for (const side of [-1, 1]) {
    const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mat.cyanGlow);
    headlamp.position.set(side * 0.66, 0.98, 1.62);
    root.add(headlamp);

    const beamGeo = new THREE.ConeGeometry(1.55, 6.2, 18, 1, true);
    beamGeo.translate(0, -3.1, 0);
    beamGeo.rotateX(-Math.PI * 0.46);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * 0.66, 0.98, 1.64);
    root.add(beam);
  }

  const groundPool = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 5.2),
    new THREE.MeshBasicMaterial({
      map: createGroundPoolTexture(),
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  groundPool.rotation.x = -Math.PI / 2;
  groundPool.position.set(0, 0.16, 4.35);
  root.add(groundPool);

  // Dorsal rotating spectrograph high-gain dish
  const dishAssembly = new THREE.Group();
  dishAssembly.position.set(-0.36, 1.62, -0.25);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.48, 8), mat.chassisDark);
  mast.position.y = 0.24;
  dishAssembly.add(mast);
  const dishMat = mat.hullWhite.clone();
  dishMat.side = THREE.DoubleSide;
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.1, 0.18, 16, 1, true), dishMat);
  dish.rotation.x = 0.72;
  dish.position.set(0, 0.52, 0.06);
  dishAssembly.add(dish);
  const feed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat.amberGlow);
  feed.position.set(0, 0.68, 0.25);
  dishAssembly.add(feed);
  root.add(dishAssembly);

  // Articulated 2-segment Plasma Extraction Drill Arm
  const drillArm = new THREE.Group();
  drillArm.position.set(0.88, 1.04, 0.96);
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.08), mat.kaptonGold);
  boom.position.set(0, 0, 0.52);
  drillArm.add(boom);
  const drillEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 0.38, 10), mat.cyanGlow);
  drillEmitter.rotation.x = Math.PI / 2;
  drillEmitter.position.set(0, 0, 1.12);
  drillArm.add(drillEmitter);
  root.add(drillArm);

  // 6 Articulated Wheels on Rocker-Bogie Suspension Struts + Wheel Mudguards
  const wheels = [];
  const wheelZ = [1.22, 0.0, -1.22];
  for (const side of [-1, 1]) {
    const rockerMain = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 2.58), mat.chassisDark);
    rockerMain.position.set(side * 1.18, 0.56, 0);
    root.add(rockerMain);

    for (let wi = 0; wi < 3; wi += 1) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 6), mat.kaptonGold);
      strut.rotation.z = side * 0.45;
      strut.position.set(side * 1.24, 0.56, wheelZ[wi]);
      root.add(strut);

      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.72), mat.chassisDark);
      guard.position.set(side * 1.42, 0.96, wheelZ[wi]);
      root.add(guard);

      const steerPivot = new THREE.Group();
      steerPivot.position.set(side * 1.42, 0.46, wheelZ[wi]);

      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.42, 16), wheelRubber);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      spinGroup.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.44, 10), wheelRim);
      hub.rotation.z = Math.PI / 2;
      spinGroup.add(hub);

      const barA = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.11, 0.72), wheelRim);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.11), wheelRim);
      spinGroup.add(barA, barB);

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
    updateState(rover, cargoRatio = 0) {
      dishAssembly.rotation.y = rover.dishAngle;
      for (const w of wheels) {
        if (w.isFront) w.steerPivot.rotation.y = rover.steerAngle;
        w.spinGroup.rotation.x = rover.wheelSpin;
      }
      const litCount = Math.round(Math.max(0, Math.min(1, cargoRatio)) * canisters.length);
      for (let i = 0; i < canisters.length; i += 1) {
        canisters[i].material = i < litCount ? canisterOnMat : canisterOffMat;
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

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4.2, 0.25, 16), mat.chassisDark);
  pad.position.y = 0.12;
  pad.receiveShadow = true;
  group.add(pad);

  const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.08, 8, 32), mat.cyanGlow);
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.26;
  group.add(beaconRing);

  const baseStage = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.1, 1.38, 8), mat.kaptonGold);
  baseStage.position.y = 1.68;
  baseStage.castShadow = true;
  group.add(baseStage);

  const engineBell = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 0.65, 12), mat.chassisDark);
  engineBell.position.y = 0.72;
  group.add(engineBell);

  const upperPod = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.58, 1.6, 10), mat.hullWhite);
  upperPod.position.y = 3.12;
  upperPod.castShadow = true;
  group.add(upperPod);

  const cupola = new THREE.Mesh(new THREE.SphereGeometry(1.08, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat.canopyGlass);
  cupola.position.y = 3.88;
  group.add(cupola);

  // Twin deployed solar collector wings
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x0f2d5e,
    metalness: 0.68,
    roughness: 0.24,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.28,
  });
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.95), solarMat);
    wing.position.set(side * 2.55, 2.95, 0);
    wing.rotation.z = side * -0.18;
    wing.castShadow = true;
    group.add(wing);
  }

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.35, 8), mat.chassisDark);
    leg.position.set(Math.cos(a) * 2.18, 1.05, Math.sin(a) * 2.18);
    leg.rotation.z = Math.cos(a) * 0.48;
    leg.rotation.x = -Math.sin(a) * 0.48;
    leg.castShadow = true;
    group.add(leg);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 0.22, 8), mat.chassisDark);
    foot.position.set(Math.cos(a) * 2.78, 0.3, Math.sin(a) * 2.78);
    group.add(foot);
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.65, 8), mat.chassisDark);
  mast.position.set(0, 5.0, 0);
  group.add(mast);
  const lightOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat.amberGlow);
  lightOrb.position.set(0, 5.82, 0);
  group.add(lightOrb);

  return group;
}
