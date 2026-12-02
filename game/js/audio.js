// Perihelion sound: tiny WebAudio synth, no audio assets.
// Every effect is an oscillator blip shaped by an envelope.
const Sound = (() => {
  let ctx = null;
  let muted = false;

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freqFrom, freqTo, dur, type, gain) {
    if (muted) return;
    try {
      const a = ac(), t = a.currentTime;
      const osc = a.createOscillator(), g = a.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(a.destination);
      osc.start(t); osc.stop(t + dur);
    } catch { /* audio unavailable: play silent */ }
  }

  return {
    unlock() { try { ac(); } catch { /* ignore */ } },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    shoot() { blip(880, 320, 0.07, 'square', 0.05); },
    overcharge() { blip(220, 990, 0.12, 'sawtooth', 0.06); },
    boom(big) { blip(big ? 200 : 300, 40, big ? 0.35 : 0.2, 'triangle', 0.16); },
    split() { blip(520, 180, 0.14, 'square', 0.09); },
    coreHit() { blip(160, 30, 0.5, 'sawtooth', 0.22); },
    pulse() { blip(90, 420, 0.3, 'sine', 0.12); },
    waveClear() { blip(523, 1046, 0.28, 'triangle', 0.12); },
    gameOver() { blip(392, 49, 1.1, 'triangle', 0.16); },
  };
})();
