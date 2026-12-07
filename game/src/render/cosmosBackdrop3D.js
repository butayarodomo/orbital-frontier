// Layered 3D deep-space cosmos: seamless 1024x512 galactic nebula dome, soft radial star sprites & parallax dust.

import * as THREE from '../../vendor/three.module.min.js';
import { clamp, createSeededRng, fbm2D, ridgedFbm2D } from '../core/random.js';

function createStarSpriteTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 26);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.18, 'rgba(235, 248, 255, 0.85)');
  g.addColorStop(0.42, 'rgba(125, 211, 252, 0.22)');
  g.addColorStop(0.85, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNebulaBackdropTexture() {
  const w = 768;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const rng = createSeededRng(202612);

  for (let py = 0; py < h; py += 1) {
    const v = py / h;
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let px = 0; px < w; px += 1) {
      const u = px / w;
      const theta = u * Math.PI * 2;
      const nx = Math.cos(theta) * sinP * 2.4 + 4.2;
      const ny = cosP * 2.4 + 4.2;
      const nz = Math.sin(theta) * sinP * 2.4 + 4.2;

      const cloudA = fbm2D(nx + nz * 0.6, ny + nz * 0.4, 911, 4);
      const cloudB = ridgedFbm2D(nx * 1.3 - 1.5, ny * 1.2 + nz * 0.5, 443, 3);

      // Tilted galactic band following ecliptic diagonal
      const tiltBand = Math.exp(-Math.pow((cosP - 0.18 * Math.sin(theta + 0.7)) * 3.1, 2));
      const dustRift = clamp(fbm2D(nx * 2.6, ny * 2.6 + nz, 709, 3), 0, 1);
      const riftMask = clamp((dustRift - 0.36) * 2.1, 0.15, 1.0);

      const tealGlow = Math.pow(clamp(cloudA * 1.15, 0, 1), 2.1) * tiltBand * riftMask;
      const indigoGlow = Math.pow(clamp(cloudB, 0, 1), 2.0) * (0.35 + 0.65 * tiltBand);
      const amberDust = Math.pow(clamp(cloudA * cloudB * 1.4, 0, 1), 2.4) * tiltBand * 0.55;

      let r = 4 + indigoGlow * 28 + tealGlow * 14 + amberDust * 78;
      let g = 8 + indigoGlow * 38 + tealGlow * 66 + amberDust * 46;
      let b = 18 + indigoGlow * 86 + tealGlow * 98 + amberDust * 28;

      // Faint background pinpoint star-clusters baked into sky dome
      const pin = rng();
      if (pin > 0.9965) {
        const spark = 110 + (pin - 0.9965) * 24000;
        r += spark * 0.9;
        g += spark * 0.95;
        b += spark;
      }

      const idx = (py * w + px) * 4;
      img.data[idx] = clamp(Math.round(r), 0, 255);
      img.data[idx + 1] = clamp(Math.round(g), 0, 255);
      img.data[idx + 2] = clamp(Math.round(b), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCosmosBackdrop3D() {
  const group = new THREE.Group();
  group.name = 'Cosmos_Backdrop';

  const skyMat = new THREE.MeshBasicMaterial({
    map: createNebulaBackdropTexture(),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(950, 44, 28), skyMat);
  group.add(skyDome);

  const starSprite = createStarSpriteTexture();
  const rng = createSeededRng(8123);
  const tints = [
    new THREE.Color(0xf8fafc),
    new THREE.Color(0x93c5fd),
    new THREE.Color(0xfde68a),
    new THREE.Color(0xfecdd3),
    new THREE.Color(0x67e8f9),
  ];

  // 3 parallax star layers (far canopy, mid ecliptic stars, near cosmic dust)
  const makeStarLayer = (count, minR, maxR, yScale, size, opacity) => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = minR + rng() * (maxR - minR);
      const th = rng() * Math.PI * 2;
      const ph = (rng() - 0.5) * 2.2;
      pos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
      pos[i * 3 + 1] = Math.sin(ph) * r * yScale - 8;
      pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
      const c = tints[Math.floor(rng() * tints.length)];
      const bright = 0.65 + rng() * 0.65;
      col[i * 3] = c.r * bright;
      col[i * 3 + 1] = c.g * bright;
      col[i * 3 + 2] = c.b * bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size,
        map: starSprite,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        sizeAttenuation: true,
      }),
    );
  };

  const farStars = makeStarLayer(1400, 420, 820, 0.78, 2.2, 0.88);
  const midStars = makeStarLayer(650, 210, 420, 0.55, 1.55, 0.82);
  const dustLayer = makeStarLayer(320, 35, 230, 0.25, 0.85, 0.34);
  group.add(farStars, midStars, dustLayer);

  return {
    group,
    update(shipX, shipZ, time) {
      skyDome.rotation.y = time * 0.0025;
      farStars.rotation.y = time * 0.003;
      midStars.rotation.y = -time * 0.004;
      dustLayer.position.set(shipX * 0.15, 0, shipZ * 0.15);
    },
  };
}
