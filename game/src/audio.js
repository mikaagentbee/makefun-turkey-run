// All sound is synthesised with WebAudio — no audio files, no network.
// A gobble is a burst of short pitch-dropping blips; the rest are tiny
// oscillator envelopes. Mute toggles the master gain; audio starts on the
// first user gesture, as browsers require.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    try {
      const t0 = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function gobbleBlip(freq, delay) {
    if (!ensure() || muted) return;
    try {
      const t0 = context.currentTime + delay;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t0 + 0.07);
      gain.gain.setValueAtTime(0.16, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.1);
    } catch {
      // ignore
    }
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone(320, 0.16, 'sine', 0.22, 620);
    },
    flap() {
      tone(500, 0.1, 'triangle', 0.16, 760);
    },
    corn() {
      tone(880, 0.09, 'sine', 0.2, 1320);
    },
    dash() {
      tone(240, 0.18, 'sawtooth', 0.1, 90);
    },
    hit() {
      tone(160, 0.3, 'sawtooth', 0.28, 55);
      tone(70, 0.35, 'square', 0.18, 40);
    },
    spotted() {
      tone(1100, 0.12, 'square', 0.12, 900);
      tone(1100, 0.12, 'square', 0.12, 900);
    },
    gobble() {
      const base = 420 + Math.random() * 80;
      for (let i = 0; i < 5; i += 1) gobbleBlip(base - i * 28, i * 0.085);
    },
    hide() {
      tone(600, 0.25, 'sine', 0.12, 300);
    },
    stage() {
      tone(523, 0.12, 'triangle', 0.2);
      tone(659, 0.12, 'triangle', 0.2);
      tone(784, 0.2, 'triangle', 0.22);
    },
    win() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        setTimeout(() => tone(f, 0.28, 'triangle', 0.22), i * 130);
      });
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => {
        setTimeout(() => tone(f, 0.3, 'triangle', 0.2), i * 160);
      });
    },
  };
}
