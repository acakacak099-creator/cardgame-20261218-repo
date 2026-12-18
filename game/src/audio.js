// Synthesised sound for Tideborne: no audio files, everything is WebAudio oscillators.
// A soft harbour pad loops under plucked notes; hits, plays and wins get their own voices.

let ctx = null;
let muted = false;
let padNodes = null;

export function audioMuted() { return muted; }

export function toggleMute() {
  muted = !muted;
  if (ctx) ctx.resume();
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay = 0) {
  const ac = ensureCtx();
  if (!ac || muted) return;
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

function noiseBurst(dur, gain, filterFreq, delay = 0) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

// Pentatonic plucks so random card plays still sound musical.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
export const sfx = {
  play() { tone(SCALE[Math.floor(Math.random() * SCALE.length)], 0.28, "triangle", 0.16); noiseBurst(0.08, 0.05, 2400); },
  draw() { noiseBurst(0.12, 0.04, 3200); },
  select() { tone(660, 0.09, "sine", 0.07); },
  attack() { tone(180, 0.22, "sawtooth", 0.10, 70); noiseBurst(0.18, 0.14, 900); },
  hurt() { tone(140, 0.3, "square", 0.08, 60); },
  heal() { tone(523, 0.35, "sine", 0.1); tone(784, 0.4, "sine", 0.08, null, 0.09); },
  spell() { tone(880, 0.4, "sine", 0.1, 1320); tone(1175, 0.35, "triangle", 0.07, null, 0.07); },
  freeze() { tone(1568, 0.35, "sine", 0.07, 1046); noiseBurst(0.2, 0.03, 6000); },
  death() { tone(330, 0.5, "triangle", 0.12, 82); noiseBurst(0.3, 0.08, 600); },
  turn() { tone(392, 0.2, "triangle", 0.09); tone(523, 0.25, "triangle", 0.09, null, 0.1); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, "triangle", 0.14, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, "triangle", 0.12, null, i * 0.16)); },
  error() { tone(196, 0.16, "square", 0.05); },
};

export function startPad() {
  const ac = ensureCtx();
  if (!ac || padNodes) return;
  const amp = ac.createGain();
  amp.gain.value = 0.0;
  amp.gain.linearRampToValueAtTime(muted ? 0 : 0.035, ac.currentTime + 2);
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 520;
  const oscs = [130.81, 196.0, 261.63, 329.63].map((f, i) => {
    const o = ac.createOscillator();
    o.type = i % 2 ? "sine" : "triangle";
    o.frequency.value = f;
    o.detune.value = i * 4 - 6;
    o.connect(filter);
    o.start();
    return o;
  });
  // Slow swell, like breathing surf.
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.08;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
  filter.connect(amp).connect(ac.destination);
  padNodes = { amp, oscs, lfo };
}

export function refreshPad() {
  if (padNodes && ctx) padNodes.amp.gain.linearRampToValueAtTime(muted ? 0 : 0.035, ctx.currentTime + 0.4);
}
