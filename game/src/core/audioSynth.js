// Offline procedural Web Audio API sound synthesizer: space thruster rumble, telemetry chimes, scan sonar, & laser extraction.

export function createAudioSynth() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let volume = 0.65;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);

      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'sine', gainVal = 0.14, freqEnd = null, delay = 0) {
    const audio = ensureContext();
    if (!audio || !master) return;
    const t0 = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainVal, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playNoiseBurst(duration = 0.14, centerFreq = 680, gainVal = 0.06) {
    const audio = ensureContext();
    if (!audio || !master || !noiseBuffer) return;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerFreq;
    filter.Q.value = 1.6;
    const g = audio.createGain();
    const t0 = audio.currentTime;
    g.gain.setValueAtTime(gainVal, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + duration);
  }

  return {
    unlock() { ensureContext(); },
    setMuted(flag) {
      muted = Boolean(flag);
      if (master && ctx) {
        master.gain.setValueAtTime(muted ? 0 : volume, ctx.currentTime);
      }
    },
    isMuted() { return muted; },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, v));
      if (master && ctx && !muted) {
        master.gain.setValueAtTime(volume, ctx.currentTime);
      }
    },
    getVolume() { return volume; },
    playScan() {
      playTone(440, 0.42, 'sine', 0.14, 1080, 0);
      playTone(660, 0.34, 'triangle', 0.08, 1320, 0.07);
    },
    playDiscovery(isRelay = false) {
      if (isRelay) {
        [330, 440, 554.37, 659.25, 880].forEach((f, i) => playTone(f, 0.42, 'triangle', 0.14, f * 1.01, i * 0.07));
      } else {
        playTone(523.25, 0.24, 'triangle', 0.13, 523.25, 0);
        playTone(659.25, 0.3, 'sine', 0.13, 783.99, 0.09);
      }
    },
    playExtractTick() {
      playTone(210, 0.07, 'sawtooth', 0.045, 290, 0);
    },
    playLanding() {
      playNoiseBurst(0.28, 320, 0.09);
      playTone(140, 0.38, 'sawtooth', 0.09, 55, 0);
      playTone(392, 0.2, 'sine', 0.09, 523, 0.22);
    },
    playSlingshot() {
      playTone(280, 0.26, 'sine', 0.11, 760, 0);
    },
    playUpgrade() {
      playTone(392, 0.16, 'triangle', 0.12, 440, 0);
      playTone(523.25, 0.22, 'triangle', 0.14, 783.99, 0.08);
    },
    playHazardHit() {
      playNoiseBurst(0.2, 220, 0.11);
      playTone(135, 0.22, 'sawtooth', 0.1, 48, 0);
    },
    playUiClick() {
      playTone(720, 0.06, 'sine', 0.06, 860, 0);
    },
    playVictory() {
      [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => playTone(f, 0.52, 'triangle', 0.15, f * 1.015, i * 0.1));
    },
  };
}
