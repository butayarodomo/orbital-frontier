// High-DPI layered astronomical Canvas 2D renderer for Cygnus-Prime deep-space navigation.

import { PALETTE, SHIP_TUNING } from './config.js';
import { createSeededRng, fbm2D } from './random.js';
import { countRelayLocks } from './resourceEconomy.js';
import { STAR_DEF } from './starSystemData.js';

export function createSpaceRenderer() {
  const starLayers = [[], [], []];
  const rng = createSeededRng(4099);
  const starPalette = ['#f8fafc', '#bae6fd', '#fde68a', '#fed7aa', '#c7d2fe'];

  for (let layer = 0; layer < 3; layer += 1) {
    const count = layer === 0 ? 220 : layer === 1 ? 140 : 75;
    for (let i = 0; i < count; i += 1) {
      starLayers[layer].push({
        x: (rng() - 0.5) * 4400,
        y: (rng() - 0.5) * 3400,
        r: layer === 0 ? 0.9 : layer === 1 ? 1.4 : 2.1,
        color: starPalette[Math.floor(rng() * starPalette.length)],
        twinkleOffset: rng() * Math.PI * 2,
      });
    }
  }

  // Seamless non-tiling volumetric nebula canvas (periodic 2*PI wrapping removes every hard seam)
  const nebulaCanvas = document.createElement('canvas');
  nebulaCanvas.width = 768;
  nebulaCanvas.height = 768;
  const nCtx = nebulaCanvas.getContext('2d');
  const img = nCtx.createImageData(768, 768);
  for (let py = 0; py < 768; py += 2) {
    const ty = (py / 768) * Math.PI * 2;
    for (let px = 0; px < 768; px += 2) {
      const tx = (px / 768) * Math.PI * 2;
      const nx = Math.cos(tx) * 1.45 + Math.sin(ty) * 0.55 + 3.0;
      const ny = Math.sin(tx) * 1.45 + Math.cos(ty) * 0.55 + 3.0;
      const dust = fbm2D(nx, ny, 771, 4);
      const ribbon = fbm2D(nx * 1.6 + 2.1, ny * 1.6 - 1.4, 913, 3);
      const ridge = Math.max(0, 1 - Math.abs(ribbon - 0.5) * 4.8);
      const r = Math.min(255, Math.round(6 + dust * 20 + ridge * 32));
      const g = Math.min(255, Math.round(10 + dust * 28 + ridge * 44));
      const b = Math.min(255, Math.round(20 + dust * 52 + ridge * 74));
      for (let dy = 0; dy < 2; dy += 1) {
        for (let dx = 0; dx < 2; dx += 1) {
          const idx = ((py + dy) * 768 + (px + dx)) * 4;
          img.data[idx] = r;
          img.data[idx + 1] = g;
          img.data[idx + 2] = b;
          img.data[idx + 3] = 255;
        }
      }
    }
  }
  nCtx.putImageData(img, 0, 0);

  function drawStar(ctx, time) {
    // Coronal Harvest ring (safe recharge band) & danger boundary
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, STAR_DEF.coronaRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.20)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, STAR_DEF.dangerRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.28)';
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    const coronaGrad = ctx.createRadialGradient(0, 0, STAR_DEF.radius * 0.4, 0, 0, STAR_DEF.coronaRadius * 1.15);
    coronaGrad.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
    coronaGrad.addColorStop(0.28, 'rgba(253, 224, 71, 0.85)');
    coronaGrad.addColorStop(0.45, 'rgba(245, 158, 11, 0.34)');
    coronaGrad.addColorStop(0.75, 'rgba(234, 88, 12, 0.08)');
    coronaGrad.addColorStop(1, 'rgba(5, 8, 17, 0)');
    ctx.fillStyle = coronaGrad;
    ctx.beginPath();
    ctx.arc(0, 0, STAR_DEF.coronaRadius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Animated solar prominence arcs
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + time * 0.14;
      const pulse = 1 + Math.sin(time * 2.1 + i * 1.7) * 0.07;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * STAR_DEF.radius * 0.92, Math.sin(a) * STAR_DEF.radius * 0.92, 22 * pulse, a - 1.1, a + 1.1);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const coreGrad = ctx.createRadialGradient(-18, -18, 10, 0, 0, STAR_DEF.radius);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.55, '#fef08a');
    coreGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, STAR_DEF.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
    ctx.textAlign = 'center';
    ctx.fillText('CYGNUS-PRIME · F4V', 0, STAR_DEF.radius + 22);
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.fillText('CORONAL HARVEST ZONE', 0, STAR_DEF.coronaRadius - 12);
    ctx.restore();
  }

  function drawPlanet(ctx, p, isSelected, isOrbitTarget, locksCount, time) {
    const locked = p.requiresLocks > locksCount;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Back ring half
    if (p.colors.ring) {
      ctx.save();
      ctx.rotate(p.colors.ring.tilt);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.colors.ring.outer, p.colors.ring.outer * 0.32, 0, Math.PI, Math.PI * 2);
      ctx.lineWidth = p.colors.ring.outer - p.colors.ring.inner;
      ctx.strokeStyle = p.colors.ring.color;
      ctx.stroke();
      ctx.restore();
    }

    // Atmosphere halo
    const atmoGrad = ctx.createRadialGradient(0, 0, p.radius * 0.88, 0, 0, p.radius * 1.38);
    atmoGrad.addColorStop(0, p.colors.atmo);
    atmoGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // Lit planetary sphere oriented toward Cygnus-Prime (0, 0)
    const toStarAngle = Math.atan2(-p.y, -p.x);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.clip();

    const lx = Math.cos(toStarAngle) * p.radius * 0.42;
    const ly = Math.sin(toStarAngle) * p.radius * 0.42;
    const bodyGrad = ctx.createRadialGradient(lx, ly, p.radius * 0.15, -lx * 0.45, -ly * 0.45, p.radius * 1.35);
    bodyGrad.addColorStop(0, p.colors.highlight);
    bodyGrad.addColorStop(0.45, p.colors.base);
    bodyGrad.addColorStop(1, p.colors.shadow);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);

    // Surface visual bands / megastructure geometry per planet
    ctx.globalAlpha = 0.28;
    if (p.id === 'vesper-9') {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5;
      for (let b = -2; b <= 2; b += 1) {
        ctx.beginPath();
        ctx.moveTo(-p.radius, b * 13);
        ctx.bezierCurveTo(-18, b * 13 - 6, 18, b * 13 + 6, p.radius, b * 13);
        ctx.stroke();
      }
    } else if (p.id === 'helios-4') {
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(-10, -8, 12, 0, Math.PI * 2);
      ctx.arc(16, 11, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.id === 'aurelia') {
      ctx.fillStyle = '#a7f3d0';
      ctx.beginPath();
      ctx.arc(-12, 8, 9, 0, Math.PI * 2);
      ctx.arc(11, -12, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.id === 'nyx-17') {
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.radius * 0.6, -12);
      ctx.lineTo(-4, 2);
      ctx.lineTo(18, -14);
      ctx.moveTo(-14, 16);
      ctx.lineTo(14, 12);
      ctx.stroke();
    } else if (p.id === 'silent-archive') {
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = locked ? '#64748b' : '#fde68a';
      ctx.lineWidth = 2.2;
      ctx.save();
      ctx.rotate(time * 0.18);
      ctx.strokeRect(-p.radius * 0.52, -p.radius * 0.52, p.radius * 1.04, p.radius * 1.04);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = locked ? '#475569' : '#38bdf8';
      ctx.strokeRect(-p.radius * 0.45, -p.radius * 0.45, p.radius * 0.9, p.radius * 0.9);
      ctx.restore();
      ctx.fillStyle = locked ? '#475569' : '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Front ring half
    if (p.colors.ring) {
      ctx.save();
      ctx.rotate(p.colors.ring.tilt);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.colors.ring.outer, p.colors.ring.outer * 0.32, 0, 0, Math.PI);
      ctx.lineWidth = p.colors.ring.outer - p.colors.ring.inner;
      ctx.strokeStyle = p.colors.ring.color;
      ctx.stroke();
      ctx.restore();
    }

    // Orbiting moons
    for (const m of p.moons) {
      const mx = Math.cos(m.angle) * m.dist;
      const my = Math.sin(m.angle) * m.dist;
      ctx.beginPath();
      ctx.arc(0, 0, m.dist, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx, my, m.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Orbit capture or selection brackets
    if (isOrbitTarget || isSelected) {
      const r = p.radius + 14 + Math.sin(time * 4) * 2;
      ctx.strokeStyle = isOrbitTarget ? PALETTE.emeraldBio : PALETTE.cyanSignal;
      ctx.lineWidth = isOrbitTarget ? 2.2 : 1.5;
      for (let q = 0; q < 4; q += 1) {
        const a0 = q * (Math.PI / 2) + 0.25;
        ctx.beginPath();
        ctx.arc(0, 0, r, a0, a0 + 0.65);
        ctx.stroke();
      }
    }

    // World label pill
    const tagY = p.radius + (p.colors.ring ? 26 : 18);
    ctx.font = '700 12px "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = locked ? '#94a3b8' : PALETTE.inkPrimary;
    ctx.fillText(p.name, 0, tagY);

    ctx.font = '600 10px "JetBrains Mono", monospace';
    let sub = `${p.collectedSites}/${p.totalSites} SITES`;
    let subColor = p.visited ? PALETTE.emeraldBio : PALETTE.cyanSignal;
    if (locked) {
      sub = `PHASE LOCKED (${locksCount}/${p.requiresLocks})`;
      subColor = PALETTE.amberKapton;
    } else if (!p.scanned) {
      sub = 'UNSCANNED · [F] SCAN';
      subColor = PALETTE.amberWarm;
    }
    ctx.fillStyle = subColor;
    ctx.fillText(sub, 0, tagY + 14);
    ctx.restore();
  }

  function drawSpacecraft(ctx, ship, econ, time) {
    ctx.save();
    ctx.translate(ship.x, ship.y);

    // Safe fuel reach indicator ring (subtle dotted telemetry circle)
    const reachRadius = Math.max(90, Math.min(480, econ.fuel * 4.5));
    ctx.beginPath();
    ctx.arc(0, 0, reachRadius, 0, Math.PI * 2);
    ctx.strokeStyle = econ.fuel < 22 ? 'rgba(249, 115, 22, 0.22)' : 'rgba(56, 189, 248, 0.12)';
    ctx.setLineDash([5, 9]);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);

    // Velocity vector needle
    const spd = Math.hypot(ship.vx, ship.vy);
    if (spd > 15) {
      const va = Math.atan2(ship.vy, ship.vx);
      const len = Math.min(58, 18 + spd * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(va) * len, Math.sin(va) * len);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.rotate(ship.heading);

    // Animated ion thruster Mach-diamond plume
    if (ship.thrusting) {
      const flicker = 0.85 + Math.sin(time * 42) * 0.15;
      const plumeLen = (ship.overdrive ? 44 : ship.rcsMode ? 16 : 28) * flicker;
      const plumeColor = ship.overdrive ? 'rgba(251, 191, 36, 0.9)' : 'rgba(56, 189, 248, 0.9)';
      const grad = ctx.createLinearGradient(-14, 0, -14 - plumeLen, 0);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, plumeColor);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      for (const offset of [-5, 5]) {
        ctx.beginPath();
        ctx.moveTo(-13, offset - 3);
        ctx.lineTo(-13 - plumeLen, offset);
        ctx.lineTo(-13, offset + 3);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Solar / thermal radiator wings
    ctx.fillStyle = ship.hitFlash > 0 ? '#ef4444' : '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-10, -19);
    ctx.lineTo(2, -11);
    ctx.lineTo(2, 11);
    ctx.lineTo(-10, 19);
    ctx.lineTo(-14, 15);
    ctx.lineTo(-14, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kapton amber foil detail strips on wing roots
    ctx.fillStyle = PALETTE.amberKapton;
    ctx.fillRect(-10, -11, 6, 4);
    ctx.fillRect(-10, 7, 6, 4);

    // Primary hull fuselage
    ctx.fillStyle = ship.hitFlash > 0 ? '#fca5a5' : '#e2e8f0';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(8, -7);
    ctx.lineTo(-14, -7);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-14, 7);
    ctx.lineTo(8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Forward telemetry needles
    ctx.strokeStyle = PALETTE.cyanBright;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(15, -3);
    ctx.lineTo(26, -3);
    ctx.moveTo(15, 3);
    ctx.lineTo(26, 3);
    ctx.stroke();

    // Cyan viewport canopy
    ctx.fillStyle = PALETTE.cyanSignal;
    ctx.beginPath();
    ctx.ellipse(7, 0, 5.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Navigation strobes (port coral, starboard emerald)
    const strobe = Math.sin(time * 6) > 0.3 ? 1 : 0.35;
    ctx.globalAlpha = strobe;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(-11, -18, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(-11, 18, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Coronal shield ring when harvesting
    if (ship.solarCharging) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -0.9, 0.9);
      ctx.stroke();
    }

    ctx.restore();
  }

  function render(ctx, width, height, spaceState, econ, upgrades, fx, routeInfo) {
    ctx.save();
    ctx.fillStyle = PALETTE.spaceVoid;
    ctx.fillRect(0, 0, width, height);

    // Draw tiled seamless nebula backdrop with slight parallax
    const nebOffsetX = -(((spaceState.cameraX * 0.08) % 768) + 768) % 768;
    const nebOffsetY = -(((spaceState.cameraY * 0.08) % 768) + 768) % 768;
    ctx.globalAlpha = 0.74;
    for (let tx = -1; tx <= 3; tx += 1) {
      for (let ty = -1; ty <= 2; ty += 1) {
        ctx.drawImage(nebulaCanvas, nebOffsetX + tx * 768, nebOffsetY + ty * 768);
      }
    }
    ctx.globalAlpha = 1;

    // 3 parallax star layers
    const cx = width / 2;
    const cy = height / 2;
    for (let layer = 0; layer < 3; layer += 1) {
      const pFactor = layer === 0 ? 0.14 : layer === 1 ? 0.28 : 0.48;
      const list = starLayers[layer];
      for (let i = 0; i < list.length; i += 1) {
        const s = list[i];
        const sx = cx + ((s.x - spaceState.cameraX * pFactor) % 2400);
        const sy = cy + ((s.y - spaceState.cameraY * pFactor) % 1800);
        if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;
        const twinkle = 0.65 + Math.sin(spaceState.time * 2.4 + s.twinkleOffset) * 0.35;
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // World space transform
    ctx.save();
    ctx.translate(cx - spaceState.cameraX * spaceState.zoom, cy - spaceState.cameraY * spaceState.zoom);
    ctx.scale(spaceState.zoom, spaceState.zoom);

    // Astrometric orbital rings
    for (const p of spaceState.planets) {
      ctx.beginPath();
      ctx.arc(0, 0, p.orbitRadius, 0, Math.PI * 2);
      const isSel = spaceState.selectedId === p.id;
      ctx.strokeStyle = isSel ? 'rgba(56, 189, 248, 0.36)' : 'rgba(148, 163, 184, 0.13)';
      ctx.lineWidth = isSel ? 1.5 : 1;
      ctx.stroke();
    }

    // First Light Triangulation Beams from activated relay planets to The Silent Archive
    const locksCount = countRelayLocks(econ);
    const archive = spaceState.planets.find((p) => p.id === 'silent-archive');
    if (archive) {
      for (const relayId of ['helios-4', 'vesper-9', 'aurelia']) {
        if (!econ.relayLocks[relayId]) continue;
        const srcPlanet = spaceState.planets.find((p) => p.id === relayId);
        if (!srcPlanet) continue;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(srcPlanet.x, srcPlanet.y);
        ctx.lineTo(archive.x, archive.y);
        ctx.strokeStyle = locksCount >= 3 ? 'rgba(251, 191, 36, 0.72)' : 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = locksCount >= 3 ? 2.6 : 1.6;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -spaceState.time * 38;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Selected navigation trajectory arc + inline diagnostic pill
    if (routeInfo && routeInfo.target) {
      const target = routeInfo.target;
      const ship = spaceState.ship;
      const mx = ship.x + (target.x - ship.x) * 0.44;
      const my = ship.y + (target.y - ship.y) * 0.44 + 26;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(target.x, target.y);
      ctx.strokeStyle = routeInfo.withinFuel ? 'rgba(56, 189, 248, 0.65)' : 'rgba(249, 115, 22, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -spaceState.time * 28;
      ctx.stroke();
      ctx.setLineDash([]);

      if (routeInfo.dist > 250) {
        const label = `${target.name} · ${routeInfo.dist} Gm · -${routeInfo.fuelEst} FUEL`;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const w = ctx.measureText(label).width + 14;
        ctx.fillStyle = 'rgba(9, 16, 32, 0.9)';
        ctx.strokeStyle = routeInfo.withinFuel ? 'rgba(56, 189, 248, 0.65)' : 'rgba(249, 115, 22, 0.8)';
        ctx.lineWidth = 1;
        ctx.fillRect(mx - w / 2, my - 11, w, 20);
        ctx.strokeRect(mx - w / 2, my - 11, w, 20);
        ctx.fillStyle = routeInfo.withinFuel ? '#bae6fd' : '#fdba74';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my - 1);
      }
      ctx.restore();
    }

    // Asteroids
    for (let i = 0; i < spaceState.asteroids.length; i += 1) {
      const ast = spaceState.asteroids[i];
      ctx.save();
      ctx.translate(ast.x, ast.y);
      ctx.rotate(ast.rot);
      ctx.beginPath();
      for (let v = 0; v < ast.verts.length; v += 1) {
        const ang = (v / ast.verts.length) * Math.PI * 2;
        const rad = ast.radius * ast.verts[v];
        if (v === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fillStyle = ast.rich && !ast.mined ? '#475569' : '#334155';
      ctx.strokeStyle = ast.rich && !ast.mined ? '#34d399' : '#64748b';
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Deep space anomalies
    for (const a of spaceState.anomalies) {
      ctx.save();
      ctx.translate(a.x, a.y);
      const pulse = 1 + Math.sin(spaceState.time * 3.5) * 0.14;
      ctx.strokeStyle = a.salvaged ? 'rgba(148, 163, 184, 0.35)' : 'rgba(251, 191, 36, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, a.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = a.salvaged ? '#64748b' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = a.salvaged ? '#94a3b8' : '#fde68a';
      ctx.fillText(a.name, 0, a.radius + 16);
      ctx.restore();
    }

    drawStar(ctx, spaceState.time);

    // Planets
    for (const p of spaceState.planets) {
      drawPlanet(
        ctx,
        p,
        spaceState.selectedId === p.id,
        spaceState.ship.orbitCandidateId === p.id,
        locksCount,
        spaceState.time,
      );
    }

    // Active interferometric scan pulse ring
    if (spaceState.scanPulse) {
      const sp = spaceState.scanPulse;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0.1, 1 - sp.progress)})`;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.fillStyle = `rgba(56, 189, 248, ${(1 - sp.progress) * 0.08})`;
      ctx.fill();
      ctx.restore();
    }

    // Exhaust & world particles
    for (let i = 0; i < fx.particles.length; i += 1) {
      const pt = fx.particles[i];
      if (!pt.active) continue;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawSpacecraft(ctx, spaceState.ship, econ, spaceState.time);

    // In-frame orbit prompt right above the ship when in planetary capture ring
    if (spaceState.ship.orbitCandidateId) {
      const target = spaceState.planets.find((p) => p.id === spaceState.ship.orbitCandidateId);
      if (target) {
        const locked = target.requiresLocks > locksCount;
        const promptText = locked
          ? `ARCHIVE LOCKED · NEED ${target.requiresLocks - locksCount} MORE RELAY`
          : `[E] LAND ROVER ON ${target.name}`;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        const pw = ctx.measureText(promptText).width + 18;
        const px = spaceState.ship.x;
        const py = spaceState.ship.y - 38;
        ctx.fillStyle = 'rgba(7, 13, 25, 0.9)';
        ctx.strokeStyle = locked ? PALETTE.amberKapton : PALETTE.emeraldBio;
        ctx.lineWidth = 1.5;
        ctx.fillRect(px - pw / 2, py - 12, pw, 22);
        ctx.strokeRect(px - pw / 2, py - 12, pw, 22);
        ctx.fillStyle = locked ? '#fde68a' : '#6ee7b7';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(promptText, px, py - 1);
      }
    }

    // Floating diagnostic callouts with dark translucent pill backing
    for (let i = 0; i < fx.callouts.length; i += 1) {
      const c = fx.callouts[i];
      if (!c.active) continue;
      const alpha = Math.min(1, c.life / (c.maxLife * 0.4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const w1 = ctx.measureText(c.text).width;
      ctx.font = '500 10px "Inter", sans-serif';
      const w2 = c.subtext ? ctx.measureText(c.subtext).width : 0;
      const bw = Math.max(w1, w2) + 16;
      const bh = c.subtext ? 31 : 18;
      ctx.fillStyle = 'rgba(7, 12, 24, 0.82)';
      ctx.fillRect(c.x - bw / 2, c.y - 12, bw, bh);
      ctx.textAlign = 'center';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      if (c.subtext) {
        ctx.font = '500 10px "Inter", sans-serif';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(c.subtext, c.x, c.y + 13);
      }
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  return { render };
}
