// All sound is synthesised with WebAudio: short oscillator and noise bursts, no
// audio files. The context is created on the first user gesture (browsers block
// audio before one); screenshots and headless runs simply never start it.

let context = null;
let muted = false;
let noiseBuffer = null;

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    const length = Math.floor(context.sampleRate * 0.25);
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  } catch {
    context = null;
  }
  return context;
}

/** Call from any user gesture so later sounds are allowed to play. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

function noise(dur, gain, lowpass) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx || !noiseBuffer) return;
  try {
    const start = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

/** A shard is collected: a bright rising blip. */
export function playCollect() {
  tone(740, 0.09, 'sine', 0.16, 0, 1180);
}

/** A mine grazes past the pod: a quick shimmer that says "that paid off". */
export function playGraze() {
  tone(1240, 0.07, 'sine', 0.1, 0, 1660);
  tone(1860, 0.06, 'sine', 0.06, 0.03, 2480);
}

/** A mine hits the pod: a low thud and a burst of noise. */
export function playHit() {
  tone(140, 0.28, 'square', 0.2, 0, 46);
  noise(0.22, 0.28, 900);
}

/** A wave is cleared: a short rising arpeggio. */
export function playWaveClear() {
  tone(523, 0.1, 'triangle', 0.14);
  tone(659, 0.1, 'triangle', 0.14, 0.09);
  tone(784, 0.16, 'triangle', 0.16, 0.18);
}

/** The run ends: three descending notes. */
export function playGameOver() {
  tone(392, 0.16, 'triangle', 0.16);
  tone(311, 0.16, 'triangle', 0.16, 0.15);
  tone(233, 0.32, 'triangle', 0.16, 0.3);
}

/** The run starts: one confident blip. */
export function playStart() {
  tone(440, 0.08, 'triangle', 0.14, 0, 660);
}
