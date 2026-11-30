// Synthesised sound only: no audio files, no network. Every effect is a
// short oscillator blip, created lazily on the first user gesture so the
// page never tries to play before the browser allows it.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, dur, type, vol, slide) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    hit() {
      blip(190, 0.09, 'square', 0.12, 90);
    },
    block() {
      blip(320, 0.06, 'triangle', 0.08, 220);
    },
    heavy() {
      blip(120, 0.14, 'sawtooth', 0.14, 55);
    },
    special() {
      blip(520, 0.22, 'sine', 0.12, 1400);
    },
    jump() {
      blip(300, 0.1, 'sine', 0.05, 620);
    },
    ko() {
      blip(90, 0.5, 'sawtooth', 0.16, 40);
      blip(660, 0.3, 'sine', 0.08, 220);
    },
    round() {
      blip(440, 0.12, 'sine', 0.1, 660);
      blip(660, 0.18, 'sine', 0.1, 880);
    },
    ui() {
      blip(700, 0.06, 'sine', 0.06, 900);
    },
  };
}
