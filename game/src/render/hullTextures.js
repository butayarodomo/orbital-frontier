// Procedural aerospace ceramic hull panel maps & per-biome planetary terrain micro-bump textures.

import * as THREE from '../../vendor/three.module.min.js';
import { clamp, fbm2D, ridgedFbm2D } from '../core/random.js';

function makeRepeatingTex(canvas, isColor = true, repX = 2, repY = 2) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let cachedHullKit = null;

export function getAerospaceHullMaps() {
  if (cachedHullKit) return cachedHullKit;

  const s = 256;
  const alb = document.createElement('canvas');
  alb.width = s;
  alb.height = s;
  const aCtx = alb.getContext('2d');

  const bmp = document.createElement('canvas');
  bmp.width = s;
  bmp.height = s;
  const bCtx = bmp.getContext('2d');

  // Ceramic base with subtle brushed metal micro-variation
  aCtx.fillStyle = '#e8eff7';
  aCtx.fillRect(0, 0, s, s);
  bCtx.fillStyle = '#b4b4b4';
  bCtx.fillRect(0, 0, s, s);

  const imgA = aCtx.getImageData(0, 0, s, s);
  const imgB = bCtx.getImageData(0, 0, s, s);
  for (let y = 0; y < s; y += 1) {
    for (let x = 0; x < s; x += 1) {
      const grain = fbm2D(x * 0.09, y * 0.09, 505, 3);
      const panelShift = ((Math.floor(x / 64) + Math.floor(y / 64)) % 2 === 0) ? 10 : -8;
      const seam = (x % 64 < 2) || (y % 64 < 2) || (x % 128 === 32 && y % 64 < 34);
      const rivet = ((x % 64 === 6 || x % 64 === 58) && (y % 64 === 6 || y % 64 === 58));
      const idx = (y * s + x) * 4;

      if (seam) {
        imgA.data[idx] = 112;
        imgA.data[idx + 1] = 128;
        imgA.data[idx + 2] = 148;
        imgB.data[idx] = 55;
        imgB.data[idx + 1] = 55;
        imgB.data[idx + 2] = 55;
      } else {
        const base = clamp(Math.round(224 + panelShift + (grain - 0.5) * 26 + (rivet ? 18 : 0)), 150, 250);
        imgA.data[idx] = base;
        imgA.data[idx + 1] = clamp(base + 4, 0, 255);
        imgA.data[idx + 2] = clamp(base + 10, 0, 255);
        const bv = rivet ? 235 : clamp(Math.round(168 + panelShift * 1.4 + (grain - 0.5) * 34), 80, 240);
        imgB.data[idx] = bv;
        imgB.data[idx + 1] = bv;
        imgB.data[idx + 2] = bv;
      }
      imgA.data[idx + 3] = 255;
      imgB.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(imgA, 0, 0);
  bCtx.putImageData(imgB, 0, 0);

  // Subtle aerospace cyan/amber registration accent bands
  aCtx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  aCtx.fillRect(0, 124, s, 6);
  aCtx.fillStyle = 'rgba(245, 158, 11, 0.25)';
  aCtx.fillRect(0, 246, s, 5);

  cachedHullKit = {
    map: makeRepeatingTex(alb, true, 1, 1),
    bumpMap: makeRepeatingTex(bmp, false, 1, 1),
  };
  return cachedHullKit;
}

export function createBiomeTerrainMaps(planetId, seed) {
  const s = 256;
  const alb = document.createElement('canvas');
  alb.width = s;
  alb.height = s;
  const aCtx = alb.getContext('2d');
  const aImg = aCtx.createImageData(s, s);

  const bmp = document.createElement('canvas');
  bmp.width = s;
  bmp.height = s;
  const bCtx = bmp.getContext('2d');
  const bImg = bCtx.createImageData(s, s);

  for (let y = 0; y < s; y += 1) {
    for (let x = 0; x < s; x += 1) {
      const tx = (x / s) * Math.PI * 2;
      const ty = (y / s) * Math.PI * 2;
      const u = Math.cos(tx) * 2.4 + 4.5;
      const v = Math.sin(ty) * 2.4 + 4.5;
      const f = fbm2D(u, v, seed + 17, 4);
      const r = ridgedFbm2D(u * 1.8, v * 1.8, seed + 83, 3);

      let lum = 215;
      let bump = 128;

      if (planetId === 'helios-4') {
        const ripple = Math.sin(x * 0.22 + f * 5.0) * 0.5 + 0.5;
        lum = 192 + ripple * 42 + (f - 0.5) * 32;
        bump = 105 + ripple * 110 + (r - 0.5) * 40;
      } else if (planetId === 'vesper-9') {
        const crack = Math.abs(r - 0.52) < 0.045;
        lum = crack ? 172 : 210 + r * 42;
        bump = crack ? 42 : 140 + r * 95;
      } else if (planetId === 'aurelia') {
        const cell = fbm2D(u * 3.1, v * 3.1, seed + 41, 3);
        lum = 185 + cell * 62;
        bump = 95 + cell * 130;
      } else if (planetId === 'nyx-17') {
        const fissure = Math.abs(r - 0.48) < 0.05;
        lum = fissure ? 245 : 175 + f * 55;
        bump = fissure ? 36 : 145 + r * 100;
      } else {
        const grid = (x % 32) < 2 || (y % 32) < 2;
        const micro = (x % 16 === 8 && y % 16 === 8);
        lum = grid ? 132 : micro ? 245 : 226 + (f - 0.5) * 18;
        bump = grid ? 52 : micro ? 225 : 182;
      }

      const lv = clamp(Math.round(lum), 0, 255);
      const bv = clamp(Math.round(bump), 0, 255);
      const idx = (y * s + x) * 4;
      aImg.data[idx] = lv;
      aImg.data[idx + 1] = lv;
      aImg.data[idx + 2] = lv;
      aImg.data[idx + 3] = 255;

      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  return {
    map: makeRepeatingTex(alb, true, 20, 14),
    bumpMap: makeRepeatingTex(bmp, false, 20, 14),
  };
}
