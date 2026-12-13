// Station sounds, synthesised only: short WebAudio oscillator blips for a
// step, a slide, a power cell, the airlock opening, radiation, a flip and
// the win fanfare. No audio files, no network.

export function createStationAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function blip(frequency, duration, type, gainValue, slideTo) {
    if (muted) return;
    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === 'suspended') {
      audio.resume().catch(() => {});
    }
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  }

  return {
    step() {
      blip(220, 0.07, 'triangle', 0.08);
    },
    slide() {
      blip(160, 0.22, 'sine', 0.09, 420);
    },
    cell() {
      blip(660, 0.12, 'square', 0.06, 990);
    },
    door() {
      blip(180, 0.35, 'sawtooth', 0.07, 520);
    },
    radiation() {
      blip(110, 0.16, 'sawtooth', 0.07, 80);
    },
    flip() {
      blip(520, 0.14, 'sine', 0.08, 240);
    },
    blocked() {
      blip(90, 0.08, 'square', 0.05);
    },
    win() {
      blip(440, 0.14, 'triangle', 0.09);
      setTimeout(() => blip(554, 0.14, 'triangle', 0.09), 130);
      setTimeout(() => blip(659, 0.22, 'triangle', 0.09), 260);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
  };
}
