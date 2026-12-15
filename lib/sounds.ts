/**
 * Sound effects, synthesized with the Web Audio API.
 *
 * There are no audio files and no dependencies. Every sound is warm and
 * moderate in volume: soft attacks, smooth decays, and nothing harsh or
 * startling. Every function is a safe no-op when audio is unavailable (server
 * rendering, old browsers) and never throws.
 */

type SoundName = "correct" | "wrong" | "sparkle" | "womp" | "star" | "jingle";

type AudioContextConstructor = typeof AudioContext;

/** Moderate overall volume; each note adds its own small peak below this. */
const MASTER_VOLUME = 0.25;

/** Major pentatonic scale, in semitones above the root. Never sounds sour. */
const PENTATONIC = [0, 2, 4, 7, 9];
/** C5. */
const ROOT_HZ = 523.25;
/** Two octaves of tune, then it starts again from the bottom. */
const MAX_TUNE_STEPS = PENTATONIC.length * 2;

let context: AudioContext | null = null;
let master: GainNode | null = null;

/** Shared context and master volume, created on first use. */
function getAudio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === "undefined") return null;
  try {
    if (!context) {
      const Ctor: AudioContextConstructor | undefined =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: AudioContextConstructor })
          .webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = MASTER_VOLUME;
      master.connect(context.destination);
    }
    // iOS starts suspended until a tap; resume() is harmless otherwise.
    if (context.state === "suspended") void context.resume().catch(() => {});
    return master ? { ctx: context, out: master } : null;
  } catch {
    return null;
  }
}

/**
 * Create and resume the audio context. Call it on any pointerdown, because
 * iOS only allows audio to start from inside a touch.
 */
export function unlockAudio(): void {
  getAudio();
}

/** Lets the end-to-end tests see which sounds fired. */
function logSound(name: SoundName): void {
  if (typeof window === "undefined") return;
  const log = (window as unknown as { __veraSoundLog?: string[] })
    .__veraSoundLog;
  if (Array.isArray(log)) log.push(name);
}

interface NoteOptions {
  /** Oscillator shape. */
  type?: OscillatorType;
  /** Seconds after "now" when the note starts. */
  delay?: number;
  /** Total length in seconds, including the fade. */
  duration: number;
  /** Peak level, before the master volume. */
  peak: number;
  /** Seconds to fade in, so there is never a click. */
  attack?: number;
  /** Pitch to glide to by the end of the note, in Hz. */
  glideTo?: number;
  /** Soft low-pass cutoff in Hz, for a warmer tone. */
  lowpass?: number;
}

/**
 * One soft note: attack, then an exponential decay. The oscillator is
 * stopped and disconnected when it ends, so nothing leaks.
 */
function note(
  { ctx, out }: { ctx: AudioContext; out: GainNode },
  freq: number,
  o: NoteOptions,
): void {
  const start = ctx.currentTime + (o.delay ?? 0);
  const attack = o.attack ?? 0.01;
  const end = start + o.duration;

  const osc = ctx.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(freq, start);
  if (o.glideTo) {
    osc.frequency.exponentialRampToValueAtTime(o.glideTo, end);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(o.peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  let filter: BiquadFilterNode | null = null;
  osc.connect(gain);
  if (o.lowpass) {
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = o.lowpass;
    gain.connect(filter);
    filter.connect(out);
  } else {
    gain.connect(out);
  }

  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    filter?.disconnect();
  };
  osc.start(start);
  osc.stop(end + 0.02);
}

/** A bell: a sine with a soft, quieter partial above it. */
function bell(
  audio: { ctx: AudioContext; out: GainNode },
  freq: number,
  delay: number,
  duration: number,
  peak: number,
): void {
  note(audio, freq, { delay, duration, peak });
  note(audio, freq * 2.01, {
    delay,
    duration: duration * 0.6,
    peak: peak * 0.3,
  });
}

/**
 * A bright, pleasant chime. `step` is how many blanks were already filled in
 * this word (0 for the first), so a finished word plays a small rising tune.
 */
export function playCorrect(step: number): void {
  logSound("correct");
  const audio = getAudio();
  if (!audio) return;
  try {
    const n = Math.max(0, Math.floor(step) || 0) % MAX_TUNE_STEPS;
    const octave = Math.floor(n / PENTATONIC.length);
    const semitones = PENTATONIC[n % PENTATONIC.length] + 12 * octave;
    bell(audio, ROOT_HZ * 2 ** (semitones / 12), 0, 0.35, 0.5);
  } catch {
    // Sound is a bonus. Never break the game.
  }
}

/** A soft, low, sympathetic "bonk". Not a buzzer. */
export function playWrong(): void {
  logSound("wrong");
  try {
    // Works on Android; iOS has no vibrate.
    if (typeof navigator !== "undefined") navigator.vibrate?.(60);
  } catch {
    // Ignore.
  }
  const audio = getAudio();
  if (!audio) return;
  try {
    note(audio, 220, {
      type: "triangle",
      duration: 0.2,
      peak: 0.6,
      attack: 0.008,
      glideTo: 140,
      lowpass: 700,
    });
  } catch {
    // Ignore.
  }
}

/** A magical twinkle for the hint bulb: a quick run of high, soft notes. */
export function playSparkle(): void {
  logSound("sparkle");
  const audio = getAudio();
  if (!audio) return;
  try {
    // Pentatonic run, two octaves above the chime root.
    const run = [0, 2, 4, 7, 9, 12];
    run.forEach((semitones, i) => {
      const freq = ROOT_HZ * 2 * 2 ** (semitones / 12);
      // Notes overlap a little so it shimmers; the last one rings out.
      const last = i === run.length - 1;
      bell(audio, freq, i * 0.075, last ? 0.3 : 0.18, 0.28);
    });
  } catch {
    // Ignore.
  }
}

/** A gentle, slightly comic "womp womp" for game over. Sad but kind. */
export function playWomp(): void {
  logSound("womp");
  const audio = getAudio();
  if (!audio) return;
  try {
    const warm = { type: "triangle" as const, lowpass: 900, attack: 0.03 };
    note(audio, 330, { ...warm, duration: 0.3, peak: 0.55 });
    note(audio, 294, { ...warm, delay: 0.34, duration: 0.3, peak: 0.55 });
    // The last note bends down, like a sigh.
    note(audio, 262, {
      ...warm,
      delay: 0.68,
      duration: 0.5,
      peak: 0.55,
      glideTo: 200,
    });
  } catch {
    // Ignore.
  }
}

/**
 * A satisfying pop and ding for a star landing on the trophy screen.
 * Stars 0, 1, 2 are each a little higher.
 */
export function playStar(index: number): void {
  logSound("star");
  const audio = getAudio();
  if (!audio) return;
  try {
    const i = Math.min(2, Math.max(0, Math.floor(index) || 0));
    // C6, E6, G6: a happy major triad.
    const freq = ROOT_HZ * 2 * 2 ** ([0, 4, 7][i] / 12);
    // The pop: a quick upward blip.
    note(audio, freq * 0.5, {
      duration: 0.09,
      peak: 0.4,
      attack: 0.004,
      glideTo: freq,
    });
    // The ding.
    bell(audio, freq, 0.05, 0.45, 0.4);
  } catch {
    // Ignore.
  }
}

/** A short happy jingle for a finished word: a quick rising run, then a chord. */
export function playJingle(): void {
  logSound("jingle");
  const audio = getAudio();
  if (!audio) return;
  try {
    // C, E, G, then top C.
    [0, 4, 7, 12].forEach((semitones, i) => {
      bell(audio, ROOT_HZ * 2 ** (semitones / 12), i * 0.1, 0.22, 0.32);
    });
    // The finish: a bright C major chord that rings out softly.
    [0, 4, 7, 12].forEach((semitones) => {
      bell(audio, ROOT_HZ * 2 * 2 ** (semitones / 12), 0.42, 0.7, 0.22);
    });
  } catch {
    // Ignore.
  }
}

let noiseBuffer: AudioBuffer | null = null;

/** Half a second of white noise, made once and reused. */
function getNoise(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    const length = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

/** A very short filtered noise burst: the plastic "tick" of a key. */
function noiseTick(
  { ctx, out }: { ctx: AudioContext; out: GainNode },
  delay: number,
  centerHz: number,
  q: number,
  duration: number,
  peak: number,
): void {
  const start = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = centerHz;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.001);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  src.start(start, Math.random() * 0.4);
  src.stop(start + duration + 0.02);
}

/**
 * A vintage keyboard "clack" for menu buttons (home, restart, next, close,
 * difficulty). It sounds like a 2000s beige office keyboard: a bright
 * plastic tick as the key goes down, a hollow low thock as it bottoms out,
 * and a faint rattle as it springs back.
 */
export function playClick(): void {
  const audio = getAudio();
  if (!audio) return;
  try {
    // Key goes down: bright plastic tick.
    noiseTick(audio, 0, 3200, 1.2, 0.018, 1.4);
    // Bottom-out: hollow, boxy body of the keyboard case.
    note(audio, 190, {
      type: "triangle",
      duration: 0.045,
      peak: 0.9,
      attack: 0.001,
      glideTo: 120,
      lowpass: 1200,
    });
    noiseTick(audio, 0.004, 900, 2, 0.035, 1.1);
    // Spring back: a quieter, higher rattle.
    noiseTick(audio, 0.055, 4200, 1.5, 0.014, 0.5);
  } catch {
    // Ignore.
  }
}
