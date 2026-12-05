// Bounded particle pool and floating diagnostic world callout manager.

const MAX_PARTICLES = 280;
const MAX_CALLOUTS = 24;
const MAX_TRACKS = 180;

export function createEffectsSystem() {
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      color: '#38bdf8',
      kind: 'dot',
    });
  }
  let pCursor = 0;

  const callouts = [];
  for (let i = 0; i < MAX_CALLOUTS; i += 1) {
    callouts.push({
      active: false,
      x: 0,
      y: 0,
      vy: -22,
      text: '',
      subtext: '',
      color: '#38bdf8',
      life: 0,
      maxLife: 2.2,
    });
  }
  let cCursor = 0;

  const tracks = [];
  for (let i = 0; i < MAX_TRACKS; i += 1) {
    tracks.push({ active: false, x: 0, y: 0, angle: 0, alpha: 0, color: 'rgba(15,23,42,0.35)' });
  }
  let tCursor = 0;

  function spawnParticle(x, y, vx, vy, life, size, color, kind = 'dot') {
    const p = particles[pCursor];
    pCursor = (pCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.color = color;
    p.kind = kind;
  }

  function spawnCallout(x, y, text, color = '#38bdf8', subtext = '', maxLife = 2.4) {
    let adjustedY = y;
    for (let pass = 0; pass < 4; pass += 1) {
      let clash = false;
      for (let i = 0; i < MAX_CALLOUTS; i += 1) {
        const other = callouts[i];
        if (!other.active) continue;
        if (Math.abs(other.x - x) < 165 && Math.abs(other.y - adjustedY) < 34) {
          adjustedY -= 36;
          clash = true;
          break;
        }
      }
      if (!clash) break;
    }

    const c = callouts[cCursor];
    cCursor = (cCursor + 1) % MAX_CALLOUTS;
    c.active = true;
    c.x = x;
    c.y = adjustedY;
    c.vy = -16;
    c.text = text;
    c.subtext = subtext;
    c.color = color;
    c.life = maxLife;
    c.maxLife = maxLife;
  }

  function spawnTrack(x, y, angle, color) {
    const t = tracks[tCursor];
    tCursor = (tCursor + 1) % MAX_TRACKS;
    t.active = true;
    t.x = x;
    t.y = y;
    t.angle = angle;
    t.alpha = 0.65;
    t.color = color;
  }

  function clearTracks() {
    for (let i = 0; i < MAX_TRACKS; i += 1) tracks[i].active = false;
  }

  function clearAll() {
    for (let i = 0; i < MAX_PARTICLES; i += 1) particles[i].active = false;
    for (let i = 0; i < MAX_CALLOUTS; i += 1) callouts[i].active = false;
    clearTracks();
  }

  function step(dt) {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'ring') {
        p.size += 110 * dt;
      } else {
        p.vx *= 0.985;
        p.vy *= 0.985;
      }
    }
    for (let i = 0; i < MAX_CALLOUTS; i += 1) {
      const c = callouts[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      c.y += c.vy * dt;
      c.vy *= 0.95;
    }
    for (let i = 0; i < MAX_TRACKS; i += 1) {
      const t = tracks[i];
      if (!t.active) continue;
      t.alpha -= dt * 0.032;
      if (t.alpha <= 0.02) t.active = false;
    }
  }

  return {
    particles,
    callouts,
    tracks,
    spawnParticle,
    spawnCallout,
    spawnTrack,
    clearTracks,
    clearAll,
    step,
  };
}
