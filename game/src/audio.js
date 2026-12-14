// Tiny synthesized sound kit: every effect is an oscillator or filtered
// noise burst, so the game ships no audio files and loads nothing.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain, filterFreq, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08, 880); },
  move() { noise(0.12, 0.05, 700); tone(220, 0.1, 'sine', 0.04, 180); },
  sword() { noise(0.14, 0.16, 3200); tone(1200, 0.12, 'sawtooth', 0.05, 300); },
  bow() { tone(900, 0.16, 'triangle', 0.1, 240); noise(0.08, 0.06, 2400); },
  fire() { noise(0.45, 0.22, 900); tone(140, 0.4, 'sawtooth', 0.1, 60); },
  heal() { tone(523, 0.18, 'sine', 0.09); tone(659, 0.18, 'sine', 0.09, null, 0.1); tone(784, 0.26, 'sine', 0.1, null, 0.2); },
  hurt() { tone(180, 0.16, 'square', 0.09, 90); },
  death() { tone(320, 0.5, 'triangle', 0.12, 55); noise(0.3, 0.08, 500); },
  banner() { tone(392, 0.16, 'triangle', 0.1); tone(587, 0.24, 'triangle', 0.1, null, 0.12); },
  enemyBanner() { tone(233, 0.2, 'triangle', 0.11); tone(175, 0.3, 'triangle', 0.11, null, 0.14); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.18)); },
  denied() { tone(160, 0.12, 'square', 0.06, 120); },
};
