// Sound from nothing but oscillators and filtered noise: a piston engine
// that follows the throttle, wind that follows the airspeed, a chime for a
// ring flown clean, a thud for the touchdown and a beeper for the stall.
// No audio files, nothing fetched; the context wakes on the first key press.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let beepTimer = 0;

  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();

      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer;
      noise.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 640;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(windFilter).connect(windGain).connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
    }
  }

  function update(plane, dt) {
    if (!ctx) return;
    const power = plane.engineDead ? 0 : plane.throttle;
    engineOsc.frequency.value = 52 + power * 68 + plane.speed * 0.22;
    engineGain.gain.value = 0.015 + power * 0.05;
    windGain.gain.value = Math.min(0.11, plane.speed * plane.speed * 0.000012);
    if (plane.stalled) {
      beepTimer -= dt;
      if (beepTimer <= 0) { beep(1180, 0.09, 0.05); beepTimer = 0.24; }
    }
  }

  function beep(freq, seconds, volume) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    wake,
    update,
    ringChime() { beep(880, 0.16, 0.07); setTimeout(() => beep(1318, 0.22, 0.07), 90); },
    thud() { beep(72, 0.18, 0.16); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.24, 0.07), i * 110)); },
  };
}
