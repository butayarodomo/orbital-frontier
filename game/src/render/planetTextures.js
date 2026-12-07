// Deterministic 512x256 equirectangular planet textures (albedo, bump, roughness, emissive, cloud deck) + Cassini ring maps.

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
  const w = 512;
  const h = 256;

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

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(w, h);

  const emiCanvas = document.createElement('canvas');
  emiCanvas.width = w;
  emiCanvas.height = h;
  const eCtx = emiCanvas.getContext('2d');
  const eImg = eCtx.createImageData(w, h);

  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = w;
  cloudCanvas.height = h;
  const cCtx = cloudCanvas.getContext('2d');
  const cImg = cCtx.createImageData(w, h);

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
      const nx = Math.cos(theta) * ringRadius * 2.9 + 5.0;
      const ny = lat * 2.9 + 5.0;
      const nz = Math.sin(theta) * ringRadius * 2.9 + 5.0;

      const f1 = fbm2D(nx + nz * 0.65, ny + nz * 0.45, seed, 4);
      const r1 = ridgedFbm2D(nx * 1.45, ny * 1.45 + nz * 0.55, seed + 47, 3);
      const latBand = Math.sin(lat * 11 + f1 * 4.2) * 0.5 + 0.5;
      const swirl = fbm2D(nx * 1.8 + latBand * 1.4, ny * 2.8 + nz * 0.9, seed + 223, 3);

      let r = 80;
      let g = 80;
      let b = 90;
      let bump = 128;
      let rough = 180;
      let er = 0;
      let eg = 0;
      let eb = 0;
      let cloudAlpha = 0;
      let cloudTint = [255, 255, 255];

      if (id === 'helios-4') {
        const canyon = r1 * 0.55 + latBand * 0.45;
        const dune = f1;
        r = 158 + canyon * 90 - (1 - dune) * 26;
        g = 74 + canyon * 66 + dune * 24;
        b = 30 + canyon * 34;
        bump = clamp(canyon * 235, 10, 250);
        rough = 228;
        cloudAlpha = clamp((swirl - 0.56) * 210, 0, 115);
        cloudTint = [245, 195, 138];
      } else if (id === 'vesper-9') {
        const isIceSheet = f1 > 0.46 || Math.abs(lat) > 0.68;
        const crack = Math.abs(r1 - 0.5);
        if (crack < 0.042) {
          r = 26;
          g = 112;
          b = 178;
          er = 22;
          eg = 175;
          eb = 250;
          bump = 32;
          rough = 48;
        } else if (isIceSheet) {
          r = 188 + r1 * 64;
          g = 224 + r1 * 30;
          b = 252;
          bump = 178 + r1 * 72;
          rough = 120;
        } else {
          r = 24 + latBand * 38 + f1 * 38;
          g = 88 + latBand * 52 + f1 * 64;
          b = 158 + latBand * 44 + f1 * 50;
          bump = 76;
          rough = 56;
        }
        cloudAlpha = clamp((swirl * 0.65 + latBand * 0.45 - 0.52) * 320, 0, 175);
        cloudTint = [225, 244, 255];
      } else if (id === 'aurelia') {
        const island = f1 > 0.46;
        const vein = Math.abs(r1 - 0.52) < 0.042;
        if (vein && island) {
          r = 52;
          g = 235;
          b = 190;
          er = 36;
          eg = 225;
          eb = 176;
          bump = 210;
          rough = 135;
        } else if (island) {
          r = 14 + r1 * 48;
          g = 116 + r1 * 88;
          b = 96 + f1 * 46;
          bump = 170 + r1 * 68;
          rough = 185;
        } else {
          r = 8 + latBand * 16;
          g = 56 + f1 * 62;
          b = 86 + f1 * 64;
          bump = 65;
          rough = 52;
        }
        cloudAlpha = clamp((swirl - 0.52) * 260, 0, 140);
        cloudTint = [168, 250, 224];
      } else if (id === 'nyx-17') {
        const crack = Math.abs(fbm2D(nx * 2.1, ny * 2.1 + nz * 0.9, seed + 131, 3) - 0.5);
        if (crack < 0.058) {
          const hot = 1 - crack / 0.058;
          r = 250;
          g = 116 + hot * 124;
          b = 24 + hot * 48;
          er = 255;
          eg = Math.round(98 + hot * 140);
          eb = 20;
          bump = 30;
          rough = 64;
        } else {
          r = 40 + r1 * 46;
          g = 26 + r1 * 30;
          b = 34 + f1 * 28;
          bump = 145 + r1 * 105;
          rough = 220;
        }
      } else {
        const plateX = ((px % 32) < 2) ? 1 : 0;
        const plateY = ((py % 24) < 2) ? 1 : 0;
        const conduit = ((px + 12) % 48) < 2 && (py % 16) < 12;
        if (conduit) {
          r = 248;
          g = 196;
          b = 68;
          er = 240;
          eg = 182;
          eb = 46;
          bump = 185;
          rough = 75;
        } else if (plateX || plateY) {
          r = 18;
          g = 28;
          b = 44;
          bump = 65;
          rough = 165;
        } else {
          r = 52 + f1 * 28;
          g = 68 + f1 * 34;
          b = 94 + f1 * 40;
          bump = 145;
          rough = 95;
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

      const rv = clamp(Math.round(rough), 0, 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      eImg.data[idx] = er;
      eImg.data[idx + 1] = eg;
      eImg.data[idx + 2] = eb;
      eImg.data[idx + 3] = 255;

      cImg.data[idx] = cloudTint[0];
      cImg.data[idx + 1] = cloudTint[1];
      cImg.data[idx + 2] = cloudTint[2];
      cImg.data[idx + 3] = Math.round(cloudAlpha);
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);
  cCtx.putImageData(cImg, 0, 0);

  return {
    map: makeCanvasTex(albedoCanvas, true),
    bumpMap: makeCanvasTex(bumpCanvas, false),
    roughnessMap: makeCanvasTex(roughCanvas, false),
    emissiveMap: makeCanvasTex(emiCanvas, true),
    cloudMap: makeCanvasTex(cloudCanvas, true),
  };
}

export function generateRingBandTexture(colorHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 16;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(colorHex);
  const warm = new THREE.Color(0xfde68a);
  const mixCol = new THREE.Color();

  const img = ctx.createImageData(512, 16);
  for (let x = 0; x < 512; x += 1) {
    const t = x / 511;
    const edgeFade = Math.sin(t * Math.PI);
    const cassini = Math.abs(t - 0.56) < 0.048 ? 0.1 : 1.0;
    const encke = Math.abs(t - 0.81) < 0.018 ? 0.22 : 1.0;
    const fine = 0.62 + 0.38 * Math.sin(t * 112) * Math.cos(t * 37);
    const alpha = Math.round(clamp(edgeFade * cassini * encke * fine * 232, 0, 255));

    mixCol.copy(col).lerp(warm, 0.22 * (0.5 + 0.5 * Math.sin(t * 24)));
    const rr = Math.round(mixCol.r * 255);
    const gg = Math.round(mixCol.g * 255);
    const bb = Math.round(mixCol.b * 255);

    for (let y = 0; y < 16; y += 1) {
      const idx = (y * 512 + x) * 4;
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
