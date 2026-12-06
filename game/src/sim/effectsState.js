// Pooled deterministic effects state for world callouts, surface tread tracks, and kinetic sparks.

export function createEffectsSystem() {
  const tracks = [];
  const sparks = [];
  const callouts = [];

  return {
    tracks,
    sparks,
    callouts,

    clearAll() {
      tracks.length = 0;
      sparks.length = 0;
      callouts.length = 0;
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

    spawnSpark(x, y, z, color) {
      const a = Math.random() * Math.PI * 2;
      const sp = 28 + Math.random() * 88;
      sparks.push({
        x,
        y,
        z,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: 14 + Math.random() * 34,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
      });
      if (sparks.length > 220) sparks.shift();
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
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vz -= 42 * dt;
        s.vx *= 0.94;
        s.vy *= 0.94;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i -= 1) {
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
    },
  };
}
