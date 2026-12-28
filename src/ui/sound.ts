// Effets sonores synthétisés (Web Audio) : aucun fichier audio à télécharger.
import { S } from "./store.ts";
import { post } from "./native.ts";
import type { Kind } from "../types.ts";

/** Sortie audio : contexte, compresseur commun, et une seconde de bruit blanc. */
export interface Output {
  ctx: AudioContext;
  out: AudioNode;
  noise: AudioBuffer;
}
let output: Output | null = null;

function open(): Output {
  const ctx = new AudioContext(), out = ctx.createDynamicsCompressor(), volume = ctx.createGain();
  volume.gain.value = 0.85;
  out.connect(volume).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return { ctx, out, noise };
}
function audio(): Output {
  output ??= open();
  if (output.ctx.state !== "running") void output.ctx.resume();
  return output;
}
/** Sortie déjà ouverte par un geste du joueur, sinon null. */
export const runningOutput = (): Output | null => (output?.ctx.state === "running" ? output : null);
// iOS n'autorise le son qu'après un geste de l'utilisateur.
for (const gesture of ["pointerdown", "touchend", "keydown"]) addEventListener(gesture, () => { if (S.settings.sound) audio(); }, { capture: true, passive: true });

export type SoundName = Kind | "move" | "capture" | "castle" | "promote" | "check" | "mate" | "start" | "win" | "lose" | "draw" | "tick";

/** Instrument : dessine un son à l'instant `t`, au niveau `level`. */
class Synth {
  private readonly o: Output;
  private readonly level: number;
  constructor(o: Output, level: number) { this.o = o; this.level = level; }

  private envelope(t: number, peak: number, attack: number, decay: number): GainNode {
    const g = this.o.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak * this.level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.o.out);
    return g;
  }
  tone(t: number, freq: number, length: number, peak = 0.2, type: OscillatorType = "sine", to = freq): void {
    const osc = this.o.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + length);
    osc.connect(this.envelope(t, peak, 0.004, length));
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
  noise(t: number, length: number, peak: number, freq: number, q = 1, type: BiquadFilterType = "bandpass", to = freq): void {
    const source = this.o.ctx.createBufferSource(), filter = this.o.ctx.createBiquadFilter();
    source.buffer = this.o.noise;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    if (to !== freq) filter.frequency.exponentialRampToValueAtTime(to, t + length);
    source.connect(filter).connect(this.envelope(t, peak, 0.002, length));
    source.start(t, Math.random() * 0.5, length + 0.05);
  }
  /** Bois sur bois : impact bruité court et trois modes de résonance amortis. */
  wood(t: number, freq = 210, v = 1): void {
    this.noise(t, 0.022, 0.5 * v, 2600, 0.8);
    this.tone(t, freq, 0.09, 0.5 * v);
    this.tone(t, freq * 2.76, 0.05, 0.2 * v);
    this.tone(t, freq * 5.4, 0.025, 0.09 * v);
  }
  chime(t: number, notes: number[], gap: number, length: number, v: number, type: OscillatorType = "sine"): void {
    notes.forEach((note, i) => {
      this.tone(t + i * gap, note, length, v, type);
      this.tone(t + i * gap, note * 2.01, length * 0.5, v * 0.25);
    });
  }
}

type Sound = [level: number, play: (s: Synth, t: number) => void];
const good: Sound = [4, (s, t) => s.tone(t, 880, 0.14, 0.09)];
const tick: Sound = [4, (s, t) => s.tone(t, 1200, 0.03, 0.06)];
/** Chaque son et son niveau, réglé sur sa crête mesurée. */
const SOUNDS: Record<SoundName, Sound> = {
  move: [2.2, (s, t) => s.wood(t, 215)],
  capture: [1.5, (s, t) => { s.wood(t, 170, 1.1); s.wood(t + 0.045, 290, 0.75); s.noise(t, 0.07, 0.3, 900, 0.7); }],
  castle: [0.75, (s, t) => { s.wood(t, 215); s.wood(t + 0.13, 180); }],
  promote: [1.8, (s, t) => { s.wood(t, 215); s.chime(t + 0.06, [523, 659, 784, 1047], 0.07, 0.28, 0.13, "triangle"); }],
  check: [1.8, (s, t) => { s.wood(t, 230); s.tone(t + 0.03, 880, 0.16, 0.16, "triangle"); s.tone(t + 0.13, 1175, 0.22, 0.16, "triangle"); }],
  mate: [1.3, (s, t) => { s.wood(t, 150, 1.2); s.tone(t + 0.02, 98, 0.9, 0.4); s.chime(t + 0.08, [392, 523, 659, 784], 0.09, 0.7, 0.14, "triangle"); }],
  start: [0.8, (s, t) => { s.wood(t, 180, 0.7); s.wood(t + 0.09, 215, 0.8); s.wood(t + 0.18, 260, 0.9); }],
  win: [1.3, (s, t) => s.chime(t, [523, 659, 784, 1047, 1319], 0.11, 0.6, 0.15, "triangle")],
  lose: [1.4, (s, t) => s.chime(t, [392, 349, 311, 262], 0.16, 0.55, 0.14, "triangle")],
  draw: [1.6, (s, t) => s.chime(t, [440, 440, 494], 0.16, 0.4, 0.12, "triangle")],
  brilliant: [1.6, (s, t) => { s.chime(t, [1047, 1319, 1568, 2093, 2637], 0.055, 0.55, 0.11); s.noise(t, 0.5, 0.05, 6000, 0.6, "highpass", 9000); }],
  great: [1.7, (s, t) => s.chime(t, [784, 1175, 1568], 0.06, 0.35, 0.12)],
  best: [2, (s, t) => s.chime(t, [784, 1047], 0.07, 0.24, 0.1)],
  excellent: good,
  good,
  book: [3.2, (s, t) => { s.noise(t, 0.16, 0.22, 3200, 0.7, "bandpass", 1400); s.noise(t + 0.1, 0.08, 0.16, 2000, 0.9); }],
  forced: tick,
  inaccuracy: [2, (s, t) => { s.tone(t, 520, 0.12, 0.12, "triangle"); s.tone(t + 0.1, 466, 0.18, 0.12, "triangle"); }],
  mistake: [1.7, (s, t) => { s.tone(t, 415, 0.16, 0.16, "triangle"); s.tone(t + 0.13, 311, 0.28, 0.16, "triangle"); }],
  miss: [1.9, (s, t) => { s.tone(t, 587, 0.12, 0.13, "triangle", 440); s.tone(t + 0.12, 392, 0.26, 0.13, "triangle", 294); }],
  blunder: [1, (s, t) => { s.tone(t, 330, 0.22, 0.13, "sawtooth", 233); s.tone(t + 0.2, 233, 0.5, 0.13, "sawtooth", 110); s.tone(t + 0.2, 87, 0.5, 0.35); }],
  tick,
};

/** Vibrations de l'application iPhone : intensité ou type système. */
const HAPTIC: Partial<Record<SoundName, string>> = {
  move: "light", capture: "medium", castle: "medium", promote: "medium", check: "medium", mate: "heavy", tick: "select",
  win: "success", lose: "error", brilliant: "success", great: "success", mistake: "warning", miss: "warning", blunder: "error",
};

/** Joue un son après `delay` secondes, avec sa vibration. */
export function sound(name: SoundName, delay = 0): void {
  if (HAPTIC[name] && S.settings.haptics) post({ haptic: HAPTIC[name], delay });
  if (!S.settings.sound) return;
  try {
    const o = audio(), [level, play] = SOUNDS[name];
    play(new Synth(o, level), o.ctx.currentTime + 0.005 + delay);
  } catch { /* le son n'est jamais bloquant */ }
}

/** Son du coup lui-même, sans jugement, d'après sa notation. */
export function moveSound(san: string): void {
  if (san.endsWith("#")) sound("mate");
  else if (san.endsWith("+")) sound("check");
  else if (san.includes("=")) sound("promote");
  else if (san.startsWith("O-O")) sound("castle");
  else sound(san.includes("x") ? "capture" : "move");
}
