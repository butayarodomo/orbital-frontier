// Circular polar aerospace radar: live Cygnus-Prime Star Chart (space) & Planetary Survey Radar (surface).

import { MODE_SURFACE, SPACE_RADIUS, SURFACE_HEIGHT, SURFACE_WIDTH } from '../config.js';
import { STAR_DEF } from '../world/starSystemData.js';

export function renderTacticalRadar(canvas, snap) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = canvas.width;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = size * 0.46;

  ctx.clearRect(0, 0, size, size);

  // Polar circular field backdrop
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, R);
  grad.addColorStop(0, '#0a192f');
  grad.addColorStop(1, '#040914');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle range rings & crosshairs
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1;
  for (const frac of [0.33, 0.66, 0.98]) {
    ctx.beginPath();
    ctx.arc(cx, cy, R * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - R, cy);
  ctx.lineTo(cx + R, cy);
  ctx.moveTo(cx, cy - R);
  ctx.lineTo(cx, cy + R);
  ctx.stroke();

  const { mode, econ, upgrades, spaceState, surface } = snap;

  if (mode === MODE_SURFACE && surface) {
    const scale = (R * 0.9) / (Math.max(SURFACE_WIDTH, SURFACE_HEIGHT) * 0.55);
    const ox = SURFACE_WIDTH * 0.5;
    const oy = SURFACE_HEIGHT * 0.5;
    const toRadar = (wx, wy) => ({
      x: cx + (wx - ox) * scale,
      y: cy + (wy - oy) * scale,
    });

    // Hazards
    for (const haz of surface.hazards) {
      const p = toRadar(haz.x, haz.y);
      ctx.fillStyle = haz.kind === 'lava-pool' || haz.kind === 'laser-sweep' ? 'rgba(249, 115, 22, 0.38)' : 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(3, haz.radius * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    //LZ Lander beacon
    const lz = toRadar(surface.lander.x, surface.lander.y);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lz.x - 3.5, lz.y - 3.5, 7, 7);

    // Remaining survey nodes
    for (const node of surface.nodes) {
      if (node.collected) continue;
      const p = toRadar(node.x, node.y);
      ctx.fillStyle = node.isRelay || node.isNexus ? '#fbbf24' : node.pinged ? '#38bdf8' : 'rgba(148, 163, 184, 0.45)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, node.isRelay || node.isNexus ? 4 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scan wave
    if (surface.rover.scanWave) {
      const rp = toRadar(surface.rover.scanWave.x, surface.rover.scanWave.y);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, surface.rover.scanWave.radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rover chevron
    const rv = toRadar(surface.rover.x, surface.rover.y);
    ctx.save();
    ctx.translate(rv.x, rv.y);
    ctx.rotate(surface.rover.heading);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (spaceState) {
    const scale = (R * 0.94) / SPACE_RADIUS;
    const toRadar = (wx, wy) => ({
      x: cx + wx * scale,
      y: cy + wy * scale,
    });

    // Coronal siphon ring
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, STAR_DEF.coronaRadius * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Sun core
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Planet orbits + planet dots
    for (const p of spaceState.planets) {
      ctx.strokeStyle = p.isRelayTarget ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.arc(cx, cy, p.orbitRadius * scale, 0, Math.PI * 2);
      ctx.stroke();

      const pp = toRadar(p.x, p.y);
      ctx.fillStyle = econ.relayLocks[p.id] ? '#fbbf24' : p.id === spaceState.selectedId ? '#7dd3fc' : p.colors.atmoHex;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, p.id === 'silent-archive' ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (p.id === spaceState.selectedId) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 6.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Deep-space anomalies
    for (const a of spaceState.anomalies) {
      if (a.salvaged) continue;
      const ap = toRadar(a.x, a.y);
      ctx.fillStyle = '#a78bfa';
      ctx.fillRect(ap.x - 2, ap.y - 2, 4, 4);
    }

    // Ship fuel reach circle + route line
    const sp = toRadar(spaceState.ship.x, spaceState.ship.y);
    const reachR = Math.min(R * 1.4, Math.max(90, econ.fuel * 28 * (1 + (upgrades.thruster ?? 0) * 0.16)) * scale);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, reachR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const sel = spaceState.planets.find((p) => p.id === spaceState.selectedId)
      ?? spaceState.anomalies.find((a) => a.id === spaceState.selectedId);
    if (sel) {
      const tp = toRadar(sel.x, sel.y);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(tp.x, tp.y);
      ctx.stroke();
    }

    // Ship heading arrow
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(spaceState.ship.heading);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Outer instrument bezel
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
}
