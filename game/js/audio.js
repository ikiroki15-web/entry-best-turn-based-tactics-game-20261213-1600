// audio.js — every sound is synthesised with WebAudio: no files, no network.
// The context wakes on the first click or keypress, as browsers require.

let ctx = null;
let muted = false;

export function wakeAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 1200) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.06); },
  step() { noise(0.05, 0.03, 0, 500); },
  sword() { noise(0.16, 0.14, 0, 3200); tone(220, 0.12, "square", 0.05, 110); },
  bow() { tone(900, 0.14, "sawtooth", 0.04, 300); noise(0.08, 0.05, 0, 2400); },
  fire() { noise(0.45, 0.16, 0, 900); tone(140, 0.4, "sawtooth", 0.05, 60); },
  heal() { tone(523, 0.25, "sine", 0.08); tone(784, 0.35, "sine", 0.08, null, 0.12); },
  shield() { tone(196, 0.3, "triangle", 0.1); tone(294, 0.3, "triangle", 0.07, null, 0.08); },
  miss() { noise(0.12, 0.06, 0, 4000); },
  hurt() { tone(160, 0.15, "square", 0.07, 90); },
  death() { tone(320, 0.5, "triangle", 0.1, 70); noise(0.3, 0.06, 0.05, 700); },
  turn() { tone(440, 0.1, "triangle", 0.06); tone(587, 0.14, "triangle", 0.06, null, 0.09); },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, "triangle", 0.1, null, i * 0.16));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, "triangle", 0.1, null, i * 0.2));
  },
};
