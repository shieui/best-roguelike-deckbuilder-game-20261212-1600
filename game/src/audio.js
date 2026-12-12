// audio.js — every sound is synthesized with WebAudio: no files, no network.
// A soft harbour bell for victories, paper-and-flame noises for cards.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

// One enveloped oscillator note; `slideTo` bends the pitch for whooshes.
function tone({ freq = 440, slideTo = null, type = 'sine', dur = 0.15, gain = 0.12, delay = 0 }) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Filtered noise burst: hits, blocks, splashes.
function noise({ dur = 0.12, gain = 0.1, delay = 0, cutoff = 1200 }) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { noise({ dur: 0.07, gain: 0.04, cutoff: 2600 }); },
  playCard() { tone({ freq: 520, slideTo: 880, type: 'triangle', dur: 0.12, gain: 0.08 }); },
  hit() { noise({ dur: 0.14, gain: 0.16, cutoff: 900 }); tone({ freq: 160, slideTo: 70, type: 'square', dur: 0.12, gain: 0.07 }); },
  hurt() { tone({ freq: 220, slideTo: 110, type: 'sawtooth', dur: 0.2, gain: 0.09 }); noise({ dur: 0.18, gain: 0.1, cutoff: 700 }); },
  block() { tone({ freq: 340, type: 'triangle', dur: 0.1, gain: 0.09 }); tone({ freq: 510, type: 'triangle', dur: 0.12, gain: 0.06, delay: 0.04 }); },
  buff() { tone({ freq: 660, slideTo: 990, type: 'sine', dur: 0.18, gain: 0.08 }); },
  coin() { tone({ freq: 1180, type: 'square', dur: 0.07, gain: 0.05 }); tone({ freq: 1560, type: 'square', dur: 0.12, gain: 0.05, delay: 0.06 }); },
  click() { tone({ freq: 700, type: 'triangle', dur: 0.05, gain: 0.05 }); },
  error() { tone({ freq: 180, type: 'square', dur: 0.14, gain: 0.06 }); },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.35, gain: 0.1, delay: i * 0.13 }));
    tone({ freq: 262, type: 'sine', dur: 0.9, gain: 0.08, delay: 0.5 });
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.4, gain: 0.09, delay: i * 0.18 }));
  },
  bell() {
    tone({ freq: 880, type: 'sine', dur: 1.1, gain: 0.1 });
    tone({ freq: 1318, type: 'sine', dur: 0.8, gain: 0.05 });
    tone({ freq: 440, type: 'sine', dur: 1.4, gain: 0.07 });
  },
};
