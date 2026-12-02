// Synthesised sound: no audio files, only oscillators and filtered noise
// made in the browser. The engine hum follows speed, the boost whooshes,
// an overtake blips, contact thuds, the countdown counts, and rain hisses
// under the final lap. Everything starts on the first user gesture (the
// browser requires one) and every entry point is guarded, so a browser
// without WebAudio — or a headless screenshot run — stays silent and
// error-free instead of failing.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let rainGain = null;
  let started = false;

  function ensure() {
    if (started) return ctx !== null;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer;
      noise.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1800;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      noise.connect(rainFilter).connect(rainGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function blip(freqFrom, freqTo, seconds, type = 'square', gainValue = 0.12) {
    if (!ensure()) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
      gain.gain.setValueAtTime(gainValue, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch {
      // Sound is garnish: a failed blip never stops the race.
    }
  }

  return {
    /** Call on the first key or tap: browsers only start audio after a gesture. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** Per-frame: engine pitch with speed, rain hiss with the weather. */
    update(state) {
      if (!ctx || !engineOsc) return;
      try {
        const pct = state.player.speed / 12000;
        const racing = state.screen === 'race' || state.screen === 'countdown';
        engineOsc.frequency.value = 55 + pct * 165 + (state.boost > 0 ? 40 : 0);
        engineGain.gain.value = racing ? 0.028 + pct * 0.03 : 0.012;
        rainGain.gain.value = state.rain && racing ? 0.05 : 0;
      } catch {
        // Ignore: the next frame tries again.
      }
    },
    boost() {
      blip(220, 880, 0.45, 'sawtooth', 0.14);
    },
    overtake() {
      blip(660, 990, 0.16, 'square', 0.1);
    },
    contact() {
      blip(140, 55, 0.22, 'triangle', 0.2);
    },
    count(final) {
      blip(final ? 880 : 440, final ? 880 : 440, final ? 0.35 : 0.14, 'square', 0.12);
    },
    finish(won) {
      blip(won ? 523 : 330, won ? 784 : 220, 0.5, 'triangle', 0.14);
    },
  };
}

/** A silent stand-in with the same shape, for screenshot runs. */
export function silentAudio() {
  const noop = () => {};
  return { unlock: noop, update: noop, boost: noop, overtake: noop, contact: noop, count: noop, finish: noop };
}
