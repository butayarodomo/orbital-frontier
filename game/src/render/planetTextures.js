// Deterministic high-detail procedural equirectangular planet textures (albedo, bump, roughness, emissive) + ring maps.

import * as THREE from '../../vendor/three.module.min.js';
import { clamp, fbm2D, ridgedFbm2D } from '../core/random.js';

function makeCanvasTex(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function generatePlanetMaps(planetDef) {
  const w = 384;
  const h = 192;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(w, h);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(w, h);

  const emiCanvas = document.createElement('canvas');
  emiCanvas.width = w;
  emiCanvas.height = h;
  const eCtx = emiCanvas.getContext('2d');
  const eImg = eCtx.createImageData(w, h);

  const id = planetDef.id;
  const seed = id === 'helios-4' ? 401 : id === 'vesper-9' ? 809 : id === 'aurelia' ? 1201 : id === 'nyx-17' ? 1709 : 2503;

  for (let py = 0; py < h; py += 1) {
    const v = py / h;
    const phi = v * Math.PI;
    const lat = Math.cos(phi);
    const ringRadius = Math.sin(phi);

    for (let px = 0; px < w; px += 1) {
      const u = px / w;
      const theta = u * Math.PI * 2;
      // Wrap in 3D cylinder-sphere domain so longitude u=0..1 is completely seamless
      const nx = Math.cos(theta) * ringRadius * 2.6 + 5.0;
      const ny = lat * 2.6 + 5.0;
      const nz = Math.sin(theta) * ringRadius * 2.6 + 5.0;

      const f1 = fbm2D(nx + nz * 0.65, ny + nz * 0.45, seed, 4);
      const r1 = ridgedFbm2D(nx * 1.4, ny * 1.4 + nz * 0.5, seed + 47, 3);
      const latBand = Math.sin(lat * 8 + f1 * 3.5) * 0.5 + 0.5;

      let r = 80;
      let g = 80;
      let b = 90;
      let bump = 128;
      let er = 0;
      let eg = 0;
      let eb = 0;

      if (id === 'helios-4') {
        const canyon = r1 * 0.6 + latBand * 0.4;
        const dune = f1;
        r = 148 + canyon * 92 - (1 - dune) * 28;
        g = 72 + canyon * 66 + dune * 22;
        b = 34 + canyon * 34;
        bump = clamp(canyon * 220, 10, 250);
      } else if (id === 'vesper-9') {
        const isContinent = f1 > 0.49;
        const crack = Math.abs(r1 - 0.5);
        if (crack < 0.045) {
          r = 22;
          g = 94;
          b = 148;
          er = 20;
          eg = 155;
          eb = 235;
          bump = 40;
        } else if (isContinent || Math.abs(lat) > 0.72) {
          r = 185 + r1 * 62;
          g = 220 + r1 * 32;
          b = 248;
          bump = 175 + r1 * 70;
        } else {
          r = 28 + f1 * 62;
          g = 86 + f1 * 88;
          b = 152 + f1 * 64;
          bump = 85;
        }
      } else if (id === 'aurelia') {
        const island = f1 > 0.47;
        const vein = Math.abs(r1 - 0.52) < 0.04;
        if (vein && island) {
          r = 45;
          g = 225;
          b = 180;
          er = 32;
          eg = 215;
          eb = 168;
          bump = 200;
        } else if (island) {
          r = 16 + r1 * 48;
          g = 110 + r1 * 82;
          b = 94 + f1 * 46;
          bump = 165 + r1 * 65;
        } else {
          r = 8 + latBand * 16;
          g = 52 + f1 * 58;
          b = 76 + f1 * 62;
          bump = 75;
        }
      } else if (id === 'nyx-17') {
        const crack = Math.abs(fbm2D(nx * 2.1, ny * 2.1 + nz * 0.9, seed + 131, 3) - 0.5);
        if (crack < 0.055) {
          const hot = 1 - crack / 0.055;
          r = 245;
          g = 110 + hot * 120;
          b = 22 + hot * 45;
          er = 255;
          eg = Math.round(95 + hot * 135);
          eb = 18;
          bump = 35;
        } else {
          r = 38 + r1 * 42;
          g = 26 + r1 * 28;
          b = 34 + f1 * 28;
          bump = 140 + r1 * 110;
        }
      } else {
        // Silent Archive metallic titanium hull texture
        const plateX = ((px % 32) < 2) ? 1 : 0;
        const plateY = ((py % 24) < 2) ? 1 : 0;
        const conduit = ((px + 12) % 48) < 2 && (py % 16) < 12;
        if (conduit) {
          r = 245;
          g = 190;
          b = 65;
          er = 235;
          eg = 175;
          eb = 42;
          bump = 180;
        } else if (plateX || plateY) {
          r = 18;
          g = 28;
          b = 44;
          bump = 70;
        } else {
          r = 46 + f1 * 26;
          g = 60 + f1 * 32;
          b = 84 + f1 * 38;
          bump = 140;
        }
      }

      const idx = (py * w + px) * 4;
      aImg.data[idx] = clamp(Math.round(r), 0, 255);
      aImg.data[idx + 1] = clamp(Math.round(g), 0, 255);
      aImg.data[idx + 2] = clamp(Math.round(b), 0, 255);
      aImg.data[idx + 3] = 255;

      const bv = clamp(Math.round(bump), 0, 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      eImg.data[idx] = er;
      eImg.data[idx + 1] = eg;
      eImg.data[idx + 2] = eb;
      eImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  return {
    map: makeCanvasTex(albedoCanvas, true),
    bumpMap: makeCanvasTex(bumpCanvas, false),
    emissiveMap: makeCanvasTex(emiCanvas, true),
  };
}

export function generateRingBandTexture(colorHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(colorHex);
  const rr = Math.round(col.r * 255);
  const gg = Math.round(col.g * 255);
  const bb = Math.round(col.b * 255);

  const img = ctx.createImageData(256, 16);
  for (let x = 0; x < 256; x += 1) {
    const t = x / 255;
    // Cassini-style ring gaps + concentric fine icy bands
    const edgeFade = Math.sin(t * Math.PI);
    const cassini = Math.abs(t - 0.56) < 0.055 ? 0.14 : 1.0;
    const fine = 0.68 + 0.32 * Math.sin(t * 78) * Math.cos(t * 29);
    const alpha = Math.round(clamp(edgeFade * cassini * fine * 215, 0, 255));
    for (let y = 0; y < 16; y += 1) {
      const idx = (y * 256 + x) * 4;
      img.data[idx] = rr;
      img.data[idx + 1] = gg;
      img.data[idx + 2] = bb;
      img.data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
