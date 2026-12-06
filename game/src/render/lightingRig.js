// Procedural PMREM environment cube + cinematic multi-key Three.js lighting rigs.

import * as THREE from '../../vendor/three.module.min.js';

export function buildProceduralEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060a14);

  // Studio-grade sci-fi reflection cards: warm stellar key, cool sky fill, subtle gold bounce
  const addLightCard = (color, intensity, pos, scale) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    mesh.scale.set(scale[0], scale[1], 1);
    envScene.add(mesh);
  };

  addLightCard(0xfff1d6, 3.2, [10, 6, 8], [10, 8]);
  addLightCard(0x38bdf8, 2.0, [-11, 5, -7], [12, 8]);
  addLightCard(0xf59e0b, 1.5, [0, 12, 0], [9, 9]);
  addLightCard(0x1e3a5f, 1.4, [0, -10, 0], [16, 16]);
  addLightCard(0xe2e8f0, 1.6, [-4, 4, 12], [6, 5]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
  return rt;
}

export function configureSpaceLights(scene) {
  const hemi = new THREE.HemisphereLight(0x8ecae6, 0x0b1324, 0.65);
  scene.add(hemi);

  // Cygnus-Prime omnidirectional core starlight
  const starLight = new THREE.PointLight(0xffe7b8, 4.2, 650, 0.08);
  starLight.position.set(0, 8, 0);
  scene.add(starLight);

  // Subtle cyan rim fill from deep outer nebula so night hemispheres stay legible
  const nebulaRim = new THREE.DirectionalLight(0x52b6f5, 0.95);
  nebulaRim.position.set(-140, 110, 120);
  scene.add(nebulaRim);

  const shipFollowLight = new THREE.PointLight(0x7dd3fc, 1.1, 45, 1.2);
  shipFollowLight.position.set(0, 12, 0);
  scene.add(shipFollowLight);

  return { hemi, starLight, nebulaRim, shipFollowLight };
}

export function configureSurfaceLights(scene) {
  const hemi = new THREE.HemisphereLight(0x9fd8ff, 0x1a1418, 0.72);
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight(0xfff0d4, 2.65);
  sunKey.position.set(-110, 95, -75);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(2048, 2048);
  sunKey.shadow.camera.near = 10;
  sunKey.shadow.camera.far = 360;
  const span = 82;
  sunKey.shadow.camera.left = -span;
  sunKey.shadow.camera.right = span;
  sunKey.shadow.camera.top = span;
  sunKey.shadow.camera.bottom = -span;
  sunKey.shadow.bias = -0.0005;
  scene.add(sunKey);
  scene.add(sunKey.target);

  const rimFill = new THREE.DirectionalLight(0x38bdf8, 0.8);
  rimFill.position.set(95, 55, 85);
  scene.add(rimFill);

  return { hemi, sunKey, rimFill };
}
