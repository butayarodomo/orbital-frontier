// Procedural Web Audio API soundscape & telemetry feedback synthesizer (zero external audio files).

export function createAudioSynth() {
  let ctx = null;
  let masterGain = null;
  let droneOsc = null;
  let droneGain = null;
  let muted = false;
  let volume = 0.65;
  let started = false;

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(ctx.destination);

      // Subtle deep-space ambient drone
      droneOsc = ctx.createOscillator();
      const droneSub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      droneGain = ctx.createGain();

      droneOsc.type = 'sine';
      droneOsc.frequency.value = 55;
      droneSub.type = 'triangle';
      droneSub.frequency.value = 82.41;

      filter.type = 'lowpass';
      filter.frequency.value = 180;
      droneGain.gain.value = 0.04;

      droneOsc.connect(filter);
      droneSub.connect(filter);
      filter.connect(droneGain);
      droneGain.connect(masterGain);

      droneOsc.start();
      droneSub.start();
      started = true;
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function unlock() {
    if (!ensureContext()) return;
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function setVolume(val) {
    volume = Math.max(0, Math.min(1, val));
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
    }
  }

  function setModeAmbience(mode) {
    if (!started || !droneOsc || !ctx) return;
    const targetFreq = mode === 'surface' ? 68 : 55;
    droneOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.5);
  }

  function tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14) {
    if (muted || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playScanPulse() {
    tone(720, 260, 0.42, 'sine', 0.12);
    setTimeout(() => tone(1080, 480, 0.28, 'triangle', 0.06), 70);
  }

  function playDiscovery() {
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => tone(n, n * 1.01, 0.35, 'triangle', 0.11), idx * 85);
    });
  }

  function playCollect() {
    tone(480, 740, 0.18, 'triangle', 0.11);
  }

  function playUpgrade() {
    tone(330, 660, 0.22, 'sawtooth', 0.07);
    setTimeout(() => tone(660, 990, 0.25, 'triangle', 0.1), 110);
  }

  function playHazard() {
    tone(180, 90, 0.24, 'sawtooth', 0.12);
  }

  function playUiClick() {
    tone(620, 460, 0.06, 'sine', 0.06);
  }

  function playVictory() {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    chord.forEach((f, idx) => {
      setTimeout(() => tone(f, f, 0.75, 'triangle', 0.1), idx * 120);
    });
  }

  return {
    unlock,
    setVolume,
    setMuted,
    isMuted: () => muted,
    getVolume: () => volume,
    setModeAmbience,
    playScanPulse,
    playDiscovery,
    playCollect,
    playUpgrade,
    playHazard,
    playUiClick,
    playVictory,
  };
}
