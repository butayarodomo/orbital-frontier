// High-DPI layered planetary surface Canvas 2D renderer with distinct biome terrain caches, shadows, hazards, and rover.

import { PALETTE, SURFACE_HEIGHT, SURFACE_WIDTH } from './config.js';
import { fbm2D } from './random.js';

const BIOME_PALETTES = {
  'helios-4': {
    bg: '#4b2313',
    hi: '#c26939',
    mid: '#8f4421',
    lo: '#5d2814',
    accent: '#fbbf24',
    ambient: 'rgba(251, 146, 60, 0.14)',
  },
  'vesper-9': {
    bg: '#0c233a',
    hi: '#93c5fd',
    mid: '#2b5f8c',
    lo: '#133454',
    accent: '#7dd3fc',
    ambient: 'rgba(56, 189, 248, 0.14)',
  },
  aurelia: {
    bg: '#062624',
    hi: '#34d399',
    mid: '#115e59',
    lo: '#093433',
    accent: '#5eead4',
    ambient: 'rgba(52, 211, 153, 0.15)',
  },
  'nyx-17': {
    bg: '#140b0e',
    hi: '#453138',
    mid: '#291a20',
    lo: '#160c10',
    accent: '#fb923c',
    ambient: 'rgba(249, 115, 22, 0.16)',
  },
  'silent-archive': {
    bg: '#090e1a',
    hi: '#334155',
    mid: '#1e293b',
    lo: '#0f172a',
    accent: '#fde68a',
    ambient: 'rgba(251, 191, 36, 0.12)',
  },
};

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createSurfaceRenderer() {
  const terrainCache = new Map();

  function buildTerrainCanvas(surface) {
    if (terrainCache.has(surface.planetId)) return terrainCache.get(surface.planetId);

    const cw = 1200;
    const ch = 850;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const tCtx = canvas.getContext('2d');
    const pal = BIOME_PALETTES[surface.planetId] ?? BIOME_PALETTES['helios-4'];
    const cLo = hexToRgb(pal.lo);
    const cMid = hexToRgb(pal.mid);
    const cHi = hexToRgb(pal.hi);

    const img = tCtx.createImageData(cw, ch);
    for (let y = 0; y < ch; y += 1) {
      for (let x = 0; x < cw; x += 1) {
        const nx = x / 135;
        const ny = y / 135;
        let v = fbm2D(nx, ny, surface.seed, 4);

        if (surface.planetId === 'helios-4') {
          const ripple = Math.sin(nx * 6.2 + ny * 2.4 + v * 4.8) * 0.16;
          v = Math.max(0, Math.min(1, v + ripple));
        } else if (surface.planetId === 'vesper-9') {
          const crack = Math.abs(fbm2D(nx * 1.45, ny * 1.45, surface.seed + 51, 3) - 0.5);
          v = crack < 0.048 ? 0.06 : Math.min(1, v * 1.15);
        } else if (surface.planetId === 'aurelia') {
          v = Math.round(v * 7) / 7;
        } else if (surface.planetId === 'nyx-17') {
          const seam = Math.abs(fbm2D(nx * 1.9, ny * 1.9, surface.seed + 99, 3) - 0.5);
          if (seam < 0.028) {
            const idx = (y * cw + x) * 4;
            img.data[idx] = 249;
            img.data[idx + 1] = 115;
            img.data[idx + 2] = 22;
            img.data[idx + 3] = 255;
            continue;
          }
        }

        const t = Math.max(0, Math.min(1, v));
        const r = t < 0.5 ? cLo[0] + (cMid[0] - cLo[0]) * (t * 2) : cMid[0] + (cHi[0] - cMid[0]) * ((t - 0.5) * 2);
        const g = t < 0.5 ? cLo[1] + (cMid[1] - cLo[1]) * (t * 2) : cMid[1] + (cHi[1] - cMid[1]) * ((t - 0.5) * 2);
        const b = t < 0.5 ? cLo[2] + (cMid[2] - cLo[2]) * (t * 2) : cMid[2] + (cHi[2] - cMid[2]) * ((t - 0.5) * 2);
        const idx = (y * cw + x) * 4;
        img.data[idx] = Math.round(r);
        img.data[idx + 1] = Math.round(g);
        img.data[idx + 2] = Math.round(b);
        img.data[idx + 3] = 255;
      }
    }
    tCtx.putImageData(img, 0, 0);

    // Subtle crisp architectural & geological surface markings
    if (surface.planetId === 'helios-4') {
      tCtx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
      tCtx.lineWidth = 2;
      tCtx.beginPath();
      tCtx.arc(1010, 360, 120, 0.2, Math.PI * 1.7);
      tCtx.stroke();
      tCtx.beginPath();
      tCtx.arc(1010, 360, 88, 0.6, Math.PI * 1.9);
      tCtx.stroke();
    } else if (surface.planetId === 'vesper-9') {
      tCtx.strokeStyle = 'rgba(224, 242, 254, 0.18)';
      tCtx.lineWidth = 1.5;
      for (let i = 0; i < 16; i += 1) {
        const y0 = 60 + i * 52;
        tCtx.beginPath();
        tCtx.moveTo(0, y0);
        tCtx.lineTo(cw, y0 - 80);
        tCtx.stroke();
      }
    } else if (surface.planetId === 'silent-archive') {
      tCtx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      tCtx.lineWidth = 1;
      for (let gx = 0; gx < cw; gx += 60) {
        tCtx.beginPath();
        tCtx.moveTo(gx, 0);
        tCtx.lineTo(gx, ch);
        tCtx.stroke();
      }
      for (let gy = 0; gy < ch; gy += 60) {
        tCtx.beginPath();
        tCtx.moveTo(0, gy);
        tCtx.lineTo(cw, gy);
        tCtx.stroke();
      }
      tCtx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      tCtx.lineWidth = 4;
      tCtx.beginPath();
      tCtx.moveTo(210, ch * 0.56);
      tCtx.lineTo(540, ch * 0.5);
      tCtx.lineTo(1020, ch * 0.5);
      tCtx.stroke();
    }

    terrainCache.set(surface.planetId, canvas);
    return canvas;
  }

  function drawLander(ctx, lander, isNear, time) {
    ctx.save();
    ctx.translate(lander.x, lander.y);

    // Landing zone beacon ring
    ctx.strokeStyle = isNear ? PALETTE.emeraldBio : 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cast shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(8, 10, 32, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 landing struts
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3.5;
    for (const [lx, ly] of [[-24, -22], [24, -22], [-24, 22], [24, 22]]) {
      ctx.beginPath();
      ctx.moveTo(lx * 0.4, ly * 0.4);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Kapton foil octagonal descent stage
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ascent capsule top
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();

    const pulse = 0.5 + Math.sin(time * 5) * 0.5;
    ctx.fillStyle = `rgba(56, 189, 248, ${0.4 + pulse * 0.6})`;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = isNear ? '#6ee7b7' : '#bae6fd';
    ctx.fillText('LZ-ALPHA LANDER', 0, -34);
    if (isNear) {
      ctx.fillStyle = '#34d399';
      ctx.fillText('[E] BOARD -> ORBIT', 0, 44);
    }
    ctx.restore();
  }

  function drawObstacles(ctx, obstacles) {
    for (const obs of obstacles) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.rotate(obs.angle);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(6, 7, obs.r * 1.04, obs.r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      if (obs.kind === 'glacier') {
        ctx.fillStyle = '#60a5fa';
        ctx.strokeStyle = '#e0f2fe';
      } else if (obs.kind === 'coral') {
        ctx.fillStyle = '#0f766e';
        ctx.strokeStyle = '#5eead4';
      } else if (obs.kind === 'basalt') {
        ctx.fillStyle = '#291a20';
        ctx.strokeStyle = '#7c2d12';
      } else if (obs.kind === 'pylon') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.fillRect(-obs.r * 0.75, -obs.r * 0.75, obs.r * 1.5, obs.r * 1.5);
        ctx.strokeRect(-obs.r * 0.75, -obs.r * 0.75, obs.r * 1.5, obs.r * 1.5);
        ctx.restore();
        continue;
      } else {
        ctx.fillStyle = '#7c3219';
        ctx.strokeStyle = '#d97706';
      }
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const sides = 6;
      for (let i = 0; i < sides; i += 1) {
        const a = (i / sides) * Math.PI * 2;
        const rad = obs.r * (i % 2 === 0 ? 1 : 0.84);
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawHazards(ctx, hazards, time) {
    for (const h of hazards) {
      ctx.save();
      if (h.kind === 'dust-devil') {
        ctx.translate(h.x, h.y);
        ctx.rotate(time * 3.8);
        for (let ring = 1; ring <= 3; ring += 1) {
          ctx.beginPath();
          ctx.arc(0, 0, h.radius * (ring / 3), 0, Math.PI * 1.65);
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.55 - ring * 0.12})`;
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      } else if (h.kind === 'cryo-vent' || h.kind === 'spore-pod' || h.kind === 'magma-pool') {
        ctx.translate(h.x, h.y);
        const colorBase =
          h.kind === 'cryo-vent' ? '56, 189, 248' : h.kind === 'spore-pod' ? '52, 211, 153' : '249, 115, 22';
        ctx.fillStyle = `rgba(${colorBase}, ${h.activeNow ? 0.34 : 0.12})`;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${colorBase}, ${h.activeNow ? 0.9 : 0.4})`;
        ctx.lineWidth = h.activeNow ? 2.6 : 1.3;
        ctx.stroke();
        if (h.activeNow) {
          const pulseR = ((time * 48) % h.radius);
          ctx.beginPath();
          ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (h.kind === 'laser-sweep') {
        const x2 = h.x + Math.cos(h.angle) * h.length;
        const y2 = h.y + Math.sin(h.angle) * h.length;
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(h.x, h.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.92)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawNodes(ctx, nodes, nearNodeId, time) {
    for (const node of nodes) {
      const keepVisible = node.isRelay || node.isNexus || node.kind === 'ruin' || node.kind === 'bio';
      if (node.collected && !keepVisible) continue;
      const isNear = !node.collected && node.id === nearNodeId;
      ctx.save();
      ctx.translate(node.x, node.y);

      const pulse = 1 + Math.sin(time * 3.2) * 0.1;
      let primary = PALETTE.emeraldBio;
      if (node.isRelay || node.isNexus) primary = node.collected ? '#fde68a' : PALETTE.amberWarm;
      else if (node.kind === 'crystal') primary = PALETTE.cyanSignal;
      else if (node.kind === 'fuel') primary = '#fbbf24';
      else if (node.kind === 'ruin' || node.kind === 'bio') primary = '#a7f3d0';

      // Glow aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, node.radius * (node.collected ? 2.5 : 1.9) * pulse);
      aura.addColorStop(0, node.collected ? 'rgba(251, 191, 36, 0.55)' : isNear ? 'rgba(255,255,255,0.45)' : 'rgba(56,189,248,0.26)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, node.radius * (node.collected ? 2.5 : 1.9) * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Distinctive POI shape
      if (node.isRelay || node.isNexus) {
        if (node.collected) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, node.radius * 1.45, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.strokeStyle = primary;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, node.radius * 0.95, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = node.collected ? '#1e293b' : '#0f172a';
        ctx.beginPath();
        ctx.moveTo(0, -node.radius * 0.78);
        ctx.lineTo(node.radius * 0.68, 0);
        ctx.lineTo(0, node.radius * 0.78);
        ctx.lineTo(-node.radius * 0.68, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = node.collected ? '#7dd3fc' : '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, node.isNexus ? 12 : 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Faceted crystalline / mineral cluster
        ctx.fillStyle = primary;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.4;
        for (const [ox, oy, sc] of [[-7, 4, 0.72], [7, 5, 0.65], [0, -2, 1]]) {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.scale(sc, sc);
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(10, -3);
          ctx.lineTo(6, 11);
          ctx.lineTo(-6, 11);
          ctx.lineTo(-10, -3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Extraction progress ring
      if (node.extractProgress > 0 && !node.collected) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, node.radius + 10, -Math.PI / 2, -Math.PI / 2 + node.extractProgress * Math.PI * 2);
        ctx.stroke();
      }

      // World label / prompt
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = node.collected ? '#fde68a' : isNear ? '#fde68a' : '#e2e8f0';
      ctx.fillText(node.name.toUpperCase(), 0, -node.radius - 12);
      if (node.collected && (node.isRelay || node.isNexus)) {
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(node.isNexus ? 'BEACON AWAKENED' : 'RELAY SYNCHRONIZED', 0, node.radius + 18);
      } else if (isNear) {
        const prompt = node.isNexus
          ? '[HOLD E] RESTORE FIRST LIGHT'
          : node.isRelay
            ? '[HOLD E] LOCK RELAY SIGNAL'
            : `[HOLD E] EXCAVATE (+${node.minerals} MIN · +${node.data} DATA)`;
        ctx.fillStyle = '#6ee7b7';
        ctx.fillText(prompt, 0, node.radius + 18);
      }
      ctx.restore();
    }
  }

  function drawRover(ctx, rover, nodes, time) {
    ctx.save();
    ctx.translate(rover.x, rover.y);

    // Volumetric dual halogen headlight cones
    ctx.save();
    ctx.rotate(rover.heading);
    const beamGrad = ctx.createLinearGradient(12, 0, 195, 0);
    beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
    beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(14, -7);
    ctx.lineTo(195, -54);
    ctx.lineTo(195, 54);
    ctx.lineTo(14, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Cast ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(4, 5, 19, 14, rover.heading, 0, Math.PI * 2);
    ctx.fill();

    // Rotate chassis
    ctx.save();
    ctx.rotate(rover.heading);

    // 6 articulated rugged wheels
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    for (const wx of [-12, 0, 12]) {
      for (const wy of [-13, 10]) {
        ctx.fillRect(wx - 4, wy, 8, 3.5);
        ctx.strokeRect(wx - 4, wy, 8, 3.5);
      }
    }

    // Rover body
    ctx.fillStyle = rover.hitFlash > 0 ? '#fca5a5' : '#e2e8f0';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-15, -9, 30, 18);
    ctx.strokeRect(-15, -9, 30, 18);

    // Kapton amber solar battery pack
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-13, -6, 11, 12);

    // Headlight emitter bar
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(14, -6, 2, 4);
    ctx.fillRect(14, 2, 2, 4);

    // Rotating spectrograph dish on roof
    ctx.save();
    ctx.translate(2, 0);
    ctx.rotate(rover.dishAngle);
    ctx.strokeStyle = PALETTE.cyanSignal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 6, -0.9, 0.9);
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyanBright;
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Active mining / calibration laser beam
    if (rover.extractingNodeId) {
      const target = nodes.find((n) => n.id === rover.extractingNodeId);
      if (target) {
        const pulse = 2.5 + Math.sin(time * 36) * 1.4;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = pulse;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(target.x - rover.x, target.y - rover.y);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function render(ctx, width, height, surface, fx) {
    const pal = BIOME_PALETTES[surface.planetId] ?? BIOME_PALETTES['helios-4'];
    const terrainCanvas = buildTerrainCanvas(surface);
    const rover = surface.rover;

    ctx.save();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);

    const camX = Math.max(width * 0.4, Math.min(SURFACE_WIDTH - width * 0.4, rover.x));
    const camY = Math.max(height * 0.4, Math.min(SURFACE_HEIGHT - height * 0.4, rover.y));

    ctx.save();
    ctx.translate(width / 2 - camX, height / 2 - camY);

    // Draw pre-baked procedural terrain across full world dimensions
    ctx.drawImage(terrainCanvas, 0, 0, SURFACE_WIDTH, SURFACE_HEIGHT);

    // Surface survey perimeter grid boundary
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, SURFACE_WIDTH - 40, SURFACE_HEIGHT - 40);

    // Lingering tire tread marks
    for (let i = 0; i < fx.tracks.length; i += 1) {
      const t = fx.tracks[i];
      if (!t.active) continue;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.angle);
      ctx.globalAlpha = t.alpha;
      ctx.fillStyle = t.color;
      ctx.fillRect(-3, -11, 5, 2.5);
      ctx.fillRect(-3, 8.5, 5, 2.5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    drawHazards(ctx, surface.hazards, surface.time);
    drawObstacles(ctx, surface.obstacles);
    drawLander(ctx, surface.lander, rover.nearLander, surface.time);
    drawNodes(ctx, surface.nodes, rover.nearNodeId, surface.time);

    // Rover scan wave ring
    if (rover.scanWave) {
      const sw = rover.scanWave;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0.1, 1 - sw.progress)})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Extraction particles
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

    drawRover(ctx, rover, surface.nodes, surface.time);

    // Compass bearing pips around rover toward uncollected POIs
    for (const node of surface.nodes) {
      if (node.collected) continue;
      const dx = node.x - rover.x;
      const dy = node.y - rover.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 140) {
        const a = Math.atan2(dy, dx);
        const px = rover.x + Math.cos(a) * 52;
        const py = rover.y + Math.sin(a) * 52;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a);
        ctx.fillStyle = node.isRelay || node.isNexus ? PALETTE.amberWarm : PALETTE.cyanSignal;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Floating surface diagnostic callouts with subtle dark backing pill for readability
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
      const bh = c.subtext ? 32 : 18;
      ctx.fillStyle = 'rgba(7, 12, 24, 0.82)';
      ctx.fillRect(c.x - bw / 2, c.y - 12, bw, bh);
      ctx.textAlign = 'center';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      if (c.subtext) {
        ctx.font = '500 10px "Inter", sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(c.subtext, c.x, c.y + 13);
      }
      ctx.restore();
    }

    ctx.restore();

    // Subtle biome atmospheric snow / dust / spores / embers drifting in viewport space
    const moteColor =
      surface.planetId === 'vesper-9'
        ? 'rgba(224, 242, 254, 0.55)'
        : surface.planetId === 'helios-4'
          ? 'rgba(253, 186, 116, 0.45)'
          : surface.planetId === 'aurelia'
            ? 'rgba(110, 231, 183, 0.55)'
            : surface.planetId === 'nyx-17'
              ? 'rgba(251, 146, 60, 0.65)'
              : 'rgba(253, 224, 71, 0.48)';
    ctx.fillStyle = moteColor;
    for (let m = 0; m < 42; m += 1) {
      const mx = ((m * 197 + surface.time * (surface.planetId === 'helios-4' ? 95 : 32) * (1 + (m % 3) * 0.35)) % width);
      const my = ((m * 131 + surface.time * (surface.planetId === 'nyx-17' ? -45 : 22)) % height + height) % height;
      ctx.beginPath();
      ctx.arc(mx, my, 1.3 + (m % 3) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Atmospheric tint vignette matching planet biome
    const vig = ctx.createRadialGradient(width / 2, height / 2, height * 0.28, width / 2, height / 2, width * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, pal.ambient);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  return { render };
}
