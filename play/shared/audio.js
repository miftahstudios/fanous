/**
 * WebAudio synth. No samples, no instruments, no randomness.
 * The context is created only after the first tap or keypress.
 */

export function createAudio({ muted = false } = {}) {
  let ctx = null;
  let master = null;
  let mutedFlag = !!muted;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = mutedFlag ? 0 : 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
  }

  function setMuted(m) {
    mutedFlag = !!m;
    if (master && ctx) {
      master.gain.setTargetAtTime(mutedFlag ? 0 : 0.5, ctx.currentTime, 0.02);
    }
  }

  function voice({ freq = 440, endFreq = null, type = 'sine', attack = 0.005, hold = 0.02, decay = 0.16, gain = 0.2, pan = 0, delay = 0 }) {
    const c = ensure();
    if (!c || mutedFlag) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const env = c.createGain();
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 3200;
    filter.Q.value = 0.4;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + attack + hold + decay);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + attack);
    env.gain.linearRampToValueAtTime(gain * 0.85, t0 + attack + hold);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + decay);
    osc.connect(filter);
    filter.connect(env);
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      env.connect(panner);
      panner.connect(master);
    } else {
      env.connect(master);
    }
    osc.start(t0);
    osc.stop(t0 + attack + hold + decay + 0.05);
  }

  return {
    unlock,
    setMuted,
    isMuted: () => mutedFlag,
    hasContext: () => !!ctx,

    /** Soft pop. The game passes a small rising index across a run of dates. */
    date(index = 0) {
      const step = Math.max(0, Math.min(11, index % 12));
      const freq = 392 * 2 ** (step / 24);
      voice({ freq, type: 'triangle', attack: 0.004, hold: 0.01, decay: 0.09, gain: 0.13 });
      voice({ freq: freq * 2, type: 'sine', attack: 0.002, hold: 0, decay: 0.05, gain: 0.035 });
    },

    /** Warm chime for FLARE: a soft major triad. */
    flare() {
      const chord = [523.25, 659.25, 783.99];
      chord.forEach((f, i) => {
        voice({ freq: f, type: 'triangle', attack: 0.03, hold: 0.08, decay: 0.85, gain: 0.1, delay: i * 0.035 });
        voice({ freq: f * 2, type: 'sine', attack: 0.02, hold: 0.03, decay: 0.5, gain: 0.02, delay: i * 0.035 });
      });
    },

    /** Low sweep when a shadow is turned back. */
    turnback() {
      voice({ freq: 280, endFreq: 70, type: 'sawtooth', attack: 0.01, hold: 0.04, decay: 0.34, gain: 0.085 });
      voice({ freq: 560, endFreq: 160, type: 'sine', attack: 0.005, hold: 0.02, decay: 0.25, gain: 0.045 });
    },

    /** Gentle descending tone when a lantern dims. */
    dim() {
      voice({ freq: 330, endFreq: 110, type: 'sine', attack: 0.02, hold: 0.12, decay: 0.75, gain: 0.12 });
      voice({ freq: 220, endFreq: 82, type: 'triangle', attack: 0.03, hold: 0.1, decay: 0.9, gain: 0.05 });
    },

    gameover() {
      [392, 329.63, 261.63, 196].forEach((f, i) => {
        voice({ freq: f, type: 'sine', attack: 0.01, hold: 0.05, decay: 0.5, gain: 0.1, delay: i * 0.12 });
      });
    },

    bonus() {
      voice({ freq: 659.25, type: 'triangle', attack: 0.005, hold: 0.02, decay: 0.16, gain: 0.09 });
      voice({ freq: 987.77, type: 'sine', attack: 0.005, hold: 0.03, decay: 0.3, gain: 0.06, delay: 0.09 });
    },

    clear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        voice({ freq: f, type: 'triangle', attack: 0.01, hold: 0.06, decay: 0.5, gain: 0.07, delay: i * 0.09 });
      });
    },

    extra() {
      voice({ freq: 880, type: 'sine', attack: 0.005, hold: 0.04, decay: 0.3, gain: 0.08 });
      voice({ freq: 1318.5, type: 'sine', attack: 0.005, hold: 0.03, decay: 0.35, gain: 0.05, delay: 0.07 });
    },
  };
}
