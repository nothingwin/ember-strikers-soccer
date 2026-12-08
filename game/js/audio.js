// Synthesised sound: every effect is built with WebAudio, no audio files.
// The context starts on the first user gesture; muted state lives on the match.
let ctx = null;
let master = null;
let crowdGain = null;
let swellUntil = 0; // crowd swells (cheer/gasp) own the gain until this time

export function ensureAudio(muted) {
  if (ctx) { if (master) master.gain.value = muted ? 0 : 0.5; return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startCrowdBed();
  } catch { ctx = null; }
}

// Low crowd bed: looped filtered noise, quiet under everything.
function startCrowdBed() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.05;
  src.connect(filter); filter.connect(crowdGain); crowdGain.connect(master);
  src.start();
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, freq) {
  if (!ctx || !master) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
}

// Named effects used by the game loop. Each one is a short synth gesture.
export function sfxWhistle(long) {
  if (!ctx) return;
  tone(2350, long ? 0.9 : 0.28, 'square', 0.12);
  setTimeout(() => tone(2350, long ? 0.9 : 0.28, 'square', 0.12), long ? 0 : 140);
  if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.12), 1000);
}

export function sfxKick(power) {
  tone(150, 0.12, 'sine', 0.25 + power * 0.2, 60);
  noiseBurst(0.06, 0.15, 900);
}

export function sfxPost() {
  tone(1180, 0.35, 'triangle', 0.2, 700);
  tone(1760, 0.2, 'sine', 0.1);
}

export function sfxCheer() {
  if (!ctx || !crowdGain) return;
  const t0 = ctx.currentTime;
  swellUntil = t0 + 2.2;
  crowdGain.gain.cancelScheduledValues(t0);
  crowdGain.gain.setValueAtTime(0.05, t0);
  crowdGain.gain.linearRampToValueAtTime(0.5, t0 + 0.15);
  crowdGain.gain.exponentialRampToValueAtTime(0.05, t0 + 2.2);
  noiseBurst(1.4, 0.25, 1400);
}

// The sharp intake of breath when a shot whistles just past the post.
export function sfxGasp() {
  if (!ctx || !crowdGain) return;
  const t0 = ctx.currentTime;
  swellUntil = t0 + 0.9;
  crowdGain.gain.cancelScheduledValues(t0);
  crowdGain.gain.setValueAtTime(0.05, t0);
  crowdGain.gain.linearRampToValueAtTime(0.3, t0 + 0.08);
  crowdGain.gain.exponentialRampToValueAtTime(0.05, t0 + 0.9);
  noiseBurst(0.5, 0.16, 900);
}

// The crowd bed breathes with the game: louder when the ball is near a
// goal or the crowd is excited. Swells (cheer/gasp) take precedence.
export function setCrowdIntensity(x) {
  if (!ctx || !crowdGain) return;
  if (ctx.currentTime < swellUntil) return;
  crowdGain.gain.setTargetAtTime(0.05 + x * 0.09, ctx.currentTime, 0.4);
}

export function sfxSave() {
  noiseBurst(0.25, 0.2, 500);
  tone(220, 0.18, 'sine', 0.18, 90);
}

export function sfxPass() {
  tone(320, 0.07, 'sine', 0.12, 180);
}

export function sfxClick() {
  tone(660, 0.05, 'square', 0.08);
}
