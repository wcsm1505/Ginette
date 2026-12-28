// Marmonnement des personnages : une syllabe est une source (corde vocale) filtrée par deux formants,
// qui dépendent de la voyelle écrite, plus un souffle pour la consonne.
import { S } from "./store.ts";
import { runningOutput } from "./sound.ts";
import type { Syllable, Voice, Vowel } from "../core/voices.ts";

const FORMANTS: Record<Vowel, [first: number, second: number]> = {
  a: [760, 1300], e: [450, 1500], é: [430, 1950], i: [290, 2250], o: [450, 900], u: [290, 1800], ou: [320, 760],
};
export const VOICE_GAIN = 0.5;
let voiceOut: GainNode | null = null;

/** Prononce une syllabe pendant `length` secondes, si les voix sont activées. */
export function mumble(voice: Voice, syllable: Syllable, length: number): void {
  const o = S.settings.sound && S.settings.voices ? runningOutput() : null;
  if (!o) return;
  try {
    if (!voiceOut) {
      voiceOut = o.ctx.createGain();
      voiceOut.gain.value = VOICE_GAIN;
      voiceOut.connect(o.out);
    }
    speakAt(o.ctx, voiceOut, o.noise, o.ctx.currentTime + 0.01, voice, syllable, length);
  } catch { /* le son n'est jamais bloquant */ }
}

export function speakAt(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, t: number, v: Voice, { vowel, consonant, p }: Syllable, length: number): void {
  const pitch = v.f * p, [first, second] = FORMANTS[vowel], gain = ctx.createGain(), osc = ctx.createOscillator();
  const hiss = /[szfvjcx]/.test(consonant), stop = /[tkpqdbg]/.test(consonant);
  let at = t;
  if (hiss || stop) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), breath = ctx.createGain(), len = hiss ? 0.035 : 0.012;
    source.buffer = noise;
    filter.type = "bandpass";
    filter.Q.value = 0.9;
    filter.frequency.value = (hiss ? 4200 : 2200) * Math.min(1.2, v.s);
    breath.gain.setValueAtTime(0.0001, t);
    breath.gain.linearRampToValueAtTime(0.16 * (v.breath ?? 1), t + 0.004);
    breath.gain.exponentialRampToValueAtTime(0.0001, t + len);
    source.connect(filter).connect(breath).connect(dest);
    source.start(t, Math.random() * 0.8, len + 0.01);
    at += len * 0.6;
  }
  osc.type = v.type ?? "sawtooth";
  osc.frequency.setValueAtTime(pitch * (v.glide?.[0] ?? 1.04), at);
  osc.frequency.exponentialRampToValueAtTime(pitch * (v.glide?.[1] ?? 0.96), at + length);
  if (v.rough) {
    const wobble = ctx.createOscillator(), depth = ctx.createGain();
    wobble.frequency.value = v.rough;
    depth.gain.value = pitch * 0.12;
    wobble.connect(depth).connect(osc.frequency);
    wobble.start(at);
    wobble.stop(at + length + 0.05);
  }
  for (const [freq, q, level] of [[first * v.s, 5, 1], [second * v.s, 7, 0.55]]) {
    const band = ctx.createBiquadFilter(), amount = ctx.createGain();
    band.type = "bandpass";
    band.frequency.value = freq;
    band.Q.value = q;
    amount.gain.value = level;
    osc.connect(band).connect(amount).connect(gain);
  }
  const body = ctx.createBiquadFilter(), bodyGain = ctx.createGain(), peak = v.gain ?? 1;
  body.type = "lowpass";
  body.frequency.value = Math.max(420, pitch * 1.6);
  bodyGain.gain.value = 0.22;
  osc.connect(body).connect(bodyGain).connect(gain);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(peak, at + 0.012);
  gain.gain.setValueAtTime(peak, at + length * 0.55);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(dest);
  osc.start(at);
  osc.stop(at + length + 0.02);
}
