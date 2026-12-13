// audio-synth.js — WebAudio-synthesised sound for Emberfall Tactics v2:
// sword swishes, bow shots, fireballs, heals, a Guard clank, phase horns
// and victory/defeat stings. No audio files; oscillators + filtered noise.

let ctx = null, enabled = true;
export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (!enabled) return;
  try {
    const a = ac(), t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
  } catch { /* audio is garnish, never a crash */ }
}

function noise(dur, filterFreq, gain = 0.14, delay = 0) {
  if (!enabled) return;
  try {
    const a = ac(), t = a.currentTime + delay;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = filterFreq;
    const g = a.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(a.destination); src.start(t);
  } catch { /* ignore */ }
}

export const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.06),
  move: () => noise(0.16, 700, 0.05),
  sword: () => { noise(0.14, 2600, 0.16); tone(190, 0.12, "square", 0.05, 90); },
  bow: () => { noise(0.1, 1800, 0.1); tone(880, 0.16, "sine", 0.05, 440); },
  fire: () => { noise(0.45, 420, 0.2); tone(120, 0.4, "sawtooth", 0.06, 55); },
  heal: () => { tone(523, 0.22, "sine", 0.08); tone(784, 0.3, "sine", 0.08, null, 0.12); },
  guard: () => { tone(220, 0.18, "square", 0.07, 160); noise(0.1, 1200, 0.08); },
  miss: () => noise(0.12, 3200, 0.07),
  hurt: () => tone(140, 0.16, "square", 0.09, 80),
  death: () => { tone(320, 0.5, "triangle", 0.1, 60); noise(0.4, 300, 0.1); },
  crit: () => { tone(1180, 0.2, "square", 0.08, 1560); noise(0.2, 3000, 0.14); },
  horn: (enemy) => {
    const base = enemy ? 196 : 262;
    tone(base, 0.5, "sawtooth", 0.05);
    tone(base * 1.5, 0.5, "sawtooth", 0.04, null, 0.05);
  },
  victory: () => [392, 523, 659, 784].forEach((f, i) =>
    tone(f, 0.42, "triangle", 0.1, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) =>
    tone(f, 0.5, "triangle", 0.1, null, i * 0.2)),
};
