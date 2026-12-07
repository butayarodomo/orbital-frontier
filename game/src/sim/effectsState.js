// Deterministic pooled effects state: callouts, tread tracks, wheel dust, sparks, echo rings & discovery banner.

import { createSeededRng } from '../core/random.js';

export function createEffectsSystem() {
  const tracks = [];
  const sparks = [];
  const dust = [];
  const callouts = [];
  const echoRings = [];
  let banner = null;
  let rng = createSeededRng(7331);

  return {
    tracks,
    sparks,
    dust,
    callouts,
    echoRings,
    get banner() {
      return banner;
    },

    clearAll() {
      tracks.length = 0;
      sparks.length = 0;
      dust.length = 0;
      callouts.length = 0;
      echoRings.length = 0;
      banner = null;
      rng = createSeededRng(7331);
    },

    addTrack(x, y, height, heading, planetId) {
      tracks.push({
        x,
        y,
        height,
        heading,
        planetId,
        life: 16,
        maxLife: 16,
      });
      if (tracks.length > 180) tracks.shift();
    },

    spawnWheelDust(x, y, heightMeters, heading, planetId) {
      const side = rng() > 0.5 ? 1 : -1;
      const backX = -Math.cos(heading);
      const backY = -Math.sin(heading);
      const perpX = -backY * side * 9;
      const perpY = backX * side * 9;
      const color =
        planetId === 'vesper-9'
          ? '#bfe8ff'
          : planetId === 'aurelia'
            ? '#34d399'
            : planetId === 'nyx-17'
              ? '#fb923c'
              : planetId === 'silent-archive'
                ? '#94a3b8'
                : '#e7a96f';
      dust.push({
        x: x + backX * 14 + perpX,
        y: y + backY * 14 + perpY,
        z: heightMeters + 0.35 + rng() * 0.35,
        vx: backX * (16 + rng() * 24) + (rng() - 0.5) * 14,
        vy: backY * (16 + rng() * 24) + (rng() - 0.5) * 14,
        vz: 1.6 + rng() * 2.4,
        life: 0.55 + rng() * 0.35,
        maxLife: 0.9,
        color,
      });
      if (dust.length > 120) dust.shift();
    },

    spawnSpark(x, y, zMeters, color) {
      const a = rng() * Math.PI * 2;
      const sp = 24 + rng() * 76;
      sparks.push({
        x,
        y,
        z: zMeters,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: 3.5 + rng() * 6.5,
        life: 0.45 + rng() * 0.35,
        maxLife: 0.8,
        color,
      });
      if (sparks.length > 220) sparks.shift();
    },

    spawnEchoRing(x, y, radius, color = '#38bdf8') {
      echoRings.push({
        x,
        y,
        baseRadius: radius,
        radius,
        color,
        life: 1.35,
        maxLife: 1.35,
      });
      if (echoRings.length > 10) echoRings.shift();
    },

    triggerDiscoveryBanner(entry, rewardOverride = null, duration = 4.5) {
      if (!entry) return;
      const isRelay = entry.category === 'FIRST LIGHT RELAY' || entry.category === 'ARCHIVE';
      const isBio = entry.category === 'BIO';
      banner = {
        category: entry.category,
        title: entry.title,
        summary: entry.summary,
        perkLabel: entry.perkLabel || '',
        rewardText: rewardOverride || entry.rewardText || '',
        color: isRelay ? '#fbbf24' : isBio ? '#34d399' : '#38bdf8',
        life: duration,
        maxLife: duration,
      };
    },

    spawnCallout(x, y, title, color, subtitle = '', duration = 2.0, zOffset = 10) {
      for (const existing of callouts) {
        if (Math.hypot(existing.x - x, existing.y - y) < 180) {
          existing.y -= 52;
        }
      }
      callouts.push({
        x,
        y,
        zOffset,
        title,
        subtitle,
        color,
        life: duration,
        maxLife: duration,
      });
      if (callouts.length > 8) callouts.shift();
    },

    step(dt) {
      for (let i = tracks.length - 1; i >= 0; i -= 1) {
        tracks[i].life -= dt;
        if (tracks[i].life <= 0) tracks.splice(i, 1);
      }
      for (let i = dust.length - 1; i >= 0; i -= 1) {
        const d = dust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.vz -= 2.8 * dt;
        d.vx *= 0.94;
        d.vy *= 0.94;
        d.life -= dt;
        if (d.life <= 0) dust.splice(i, 1);
      }
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vz -= 12.5 * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = echoRings.length - 1; i >= 0; i -= 1) {
        const er = echoRings[i];
        er.life -= dt;
        er.radius = er.baseRadius * (1 + (1 - er.life / er.maxLife) * 1.45);
        if (er.life <= 0) echoRings.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i -= 1) {
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
      if (banner) {
        banner.life -= dt;
        if (banner.life <= 0) banner = null;
      }
    },
  };
}
