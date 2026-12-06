// Tiny WebAudio synth: engine hum, scan pings, discovery chimes, alarms.
// Everything is generated in code; the game ships no audio files.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 42;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    setEngine(level) {
      if (!ctx || !engineGain) return;
      engineGain.gain.setTargetAtTime(Math.min(0.12, level * 0.12), ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(42 + level * 55, ctx.currentTime, 0.1);
    },
    scanPing(step) { tone(620 + step * 90, 0.16, 'sine', 0.12); },
    discovery() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.14), i * 95)); },
    pickup() { tone(880, 0.14, 'triangle', 0.12, 1320); },
    alarm() { tone(196, 0.3, 'square', 0.07, 147); },
    thud() { tone(74, 0.22, 'sine', 0.22, 40); },
    win() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.15), i * 130)); },
    lose() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(f, 0.55, 'sine', 0.15), i * 170)); },
  };
}
