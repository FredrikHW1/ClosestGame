/* Tiny 8-bit sound engine – everything is synthesised, no audio files. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = (() => {
  try {
    return localStorage.getItem('closest:muted') === '1';
  } catch {
    return false;
  }
})();
const listeners = new Set<() => void>();

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** browsers only allow audio after a user gesture */
export function unlockAudio() {
  audio();
}

export function isMuted() {
  return muted;
}
export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem('closest:muted', m ? '1' : '0');
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}
export function onMuteChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

interface ToneOpts {
  type?: OscillatorType;
  vol?: number;
  slideTo?: number;
  delay?: number;
}

function tone(freq: number, dur: number, { type = 'square', vol = 0.12, slideTo, delay = 0 }: ToneOpts = {}) {
  const a = audio();
  if (!a || !master) return;
  const t = a.currentTime + delay / 1000;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur / 1000);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur / 1000);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur / 1000 + 0.02);
}

function noise(dur: number, { vol = 0.1, delay = 0, freq = 1200 } = {}) {
  const a = audio();
  if (!a || !master) return;
  const t = a.currentTime + delay / 1000;
  const len = Math.max(1, Math.floor((a.sampleRate * dur) / 1000));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur / 1000);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export const sfx = {
  click: () => tone(660, 40, { vol: 0.06 }),
  blip: () => tone(880, 70, { vol: 0.07, slideTo: 1320 }),
  join: () => {
    tone(NOTE(72), 70, { vol: 0.08 });
    tone(NOTE(79), 110, { vol: 0.08, delay: 70 });
  },
  leave: () => tone(NOTE(67), 140, { vol: 0.06, slideTo: NOTE(55) }),
  otherLocked: () => tone(NOTE(84), 50, { vol: 0.045, type: 'triangle' }),
  lock: () => {
    tone(NOTE(76), 60, { vol: 0.1 });
    tone(NOTE(83), 60, { vol: 0.1, delay: 60 });
    tone(NOTE(88), 140, { vol: 0.1, delay: 120 });
  },
  tick: () => tone(NOTE(81), 40, { vol: 0.06, type: 'triangle' }),
  tickUrgent: () => tone(NOTE(86), 70, { vol: 0.1 }),
  timeUp: () => tone(NOTE(60), 400, { vol: 0.12, type: 'sawtooth', slideTo: NOTE(48) }),
  roundIntro: () => {
    [64, 67, 71, 76].forEach((n, i) => tone(NOTE(n), 90, { vol: 0.08, delay: i * 85 }));
  },
  drop: (i: number) => tone(NOTE(72 + (i % 12)), 45, { vol: 0.05, type: 'triangle' }),
  drumroll: (ms: number) => {
    for (let t = 0; t < ms; t += 55) noise(45, { vol: 0.05 + (t / ms) * 0.08, delay: t, freq: 300 });
  },
  reveal: () => {
    noise(260, { vol: 0.3, freq: 180 });
    tone(NOTE(48), 300, { vol: 0.16, type: 'square', slideTo: NOTE(36) });
    tone(NOTE(79), 160, { vol: 0.1, delay: 80 });
    tone(NOTE(84), 260, { vol: 0.1, delay: 200 });
  },
  coin: (delay = 0) => {
    tone(NOTE(83), 70, { vol: 0.07, delay });
    tone(NOTE(88), 180, { vol: 0.07, delay: delay + 70 });
  },
  bonus: () => {
    [72, 76, 79, 84, 88].forEach((n, i) => tone(NOTE(n), 90, { vol: 0.09, delay: i * 70, type: 'triangle' }));
    tone(NOTE(96), 300, { vol: 0.07, delay: 360 });
  },
  rankUp: () => tone(NOTE(76), 120, { vol: 0.07, slideTo: NOTE(88) }),
  fanfare: () => {
    const seq = [72, 72, 72, 76, 79, 76, 79, 84];
    const dur = [100, 100, 100, 250, 150, 120, 120, 600];
    let t = 0;
    seq.forEach((n, i) => {
      tone(NOTE(n), dur[i], { vol: 0.1, delay: t });
      tone(NOTE(n - 12), dur[i], { vol: 0.05, delay: t, type: 'triangle' });
      t += dur[i] + 20;
    });
  },
  error: () => tone(NOTE(50), 180, { vol: 0.09, type: 'sawtooth' }),
};
