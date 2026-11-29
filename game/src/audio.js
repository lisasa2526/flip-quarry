// Sound, made from nothing: every blip is a short WebAudio oscillator with its own little envelope,
// so the game ships no audio files at all. The context is created on the first gesture (browsers keep
// it asleep until then) and every call is safe to make while it is still starting up.
let ctx = null;

function context() {
  if (ctx) return ctx;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  try {
    ctx = new Audio();
  } catch {
    return null;
  }
  return ctx;
}

/** Wake the audio context; call it from the first key press or click. */
export function resume() {
  const audio = context();
  if (audio && audio.state === 'suspended') audio.resume();
}

/**
 * One blip: `from` and `to` are the start and end of a pitch sweep in hertz, `type` the waveform,
 * `dur` the length in seconds, `gain` the peak volume and `delay` when it starts.
 */
function blip(from, to, { type = 'square', dur = 0.12, gain = 0.07, delay = 0 } = {}) {
  const audio = context();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp);
  amp.connect(audio.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

/** A block gives way under the pick. */
export function playDig() {
  blip(320, 140, { type: 'square', dur: 0.09, gain: 0.05 });
}

/** A block is set down. */
export function playPlace() {
  blip(180, 300, { type: 'triangle', dur: 0.08, gain: 0.06 });
}

/** A gem comes free: two bright notes, the second higher. */
export function playGem() {
  blip(880, 880, { type: 'triangle', dur: 0.1, gain: 0.08 });
  blip(1320, 1320, { type: 'triangle', dur: 0.18, gain: 0.07, delay: 0.09 });
  blip(1760, 1760, { type: 'sine', dur: 0.24, gain: 0.04, delay: 0.18 });
}

/** Gravity turns over: a sweep that falls or rises with it. */
export function playFlip(direction = -1) {
  const from = direction < 0 ? 160 : 620;
  const to = direction < 0 ? 640 : 150;
  blip(from, to, { type: 'sawtooth', dur: 0.34, gain: 0.06 });
  blip(from * 1.5, to * 1.5, { type: 'sine', dur: 0.3, gain: 0.035, delay: 0.04 });
}

/** All six gems: a four-note run up and a chord on top. */
export function playWin() {
  [523, 659, 784, 1046].forEach((freq, i) => blip(freq, freq, { type: 'triangle', dur: 0.2, gain: 0.07, delay: i * 0.1 }));
  [784, 1046, 1318].forEach((freq, i) => blip(freq, freq, { type: 'sine', dur: 0.6, gain: 0.045, delay: 0.42 + i * 0.01 }));
}

/** Out of lives: a slow fall to a low, flat note. */
export function playLose() {
  blip(420, 150, { type: 'sawtooth', dur: 0.5, gain: 0.07 });
  blip(210, 90, { type: 'triangle', dur: 0.7, gain: 0.06, delay: 0.28 });
}
