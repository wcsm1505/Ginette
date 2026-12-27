// Effets sonores synthétisés (Web Audio) : aucun fichier audio à télécharger.
import { S } from "./store.js";
import { post } from "./native.js";
let ctx = null, out = null, noiseBuf = null;
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.85; out.connect(g).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== "running") ctx.resume();
  return ctx;
}
// iOS n'autorise le son qu'après un geste de l'utilisateur.
for (const ev of ["pointerdown", "touchend", "keydown"]) addEventListener(ev, () => S.settings.sound && audio(), { capture: true, passive: true });

// Niveaux relatifs, réglés sur la crête mesurée de chaque son.
const LEVEL = { move: 2.2, capture: 1.5, castle: 0.75, promote: 1.8, check: 1.8, mate: 1.3, start: 0.8, win: 1.3, lose: 1.4, draw: 1.6, brilliant: 1.6, great: 1.7, best: 2, good: 4, excellent: 4, book: 3.2, inaccuracy: 2, mistake: 1.7, miss: 1.9, tick: 4, forced: 4 };
let level = 1;
function env(t, peak, attack, decay) { peak *= level; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); g.connect(out); return g; }
function tone(t, f, dur, peak = 0.2, type = "sine", to = f) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur); o.connect(env(t, peak, 0.004, dur)); o.start(t); o.stop(t + dur + 0.05); }
function noise(t, dur, peak, freq, q = 1, type = "bandpass", to = freq) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur); s.connect(f).connect(env(t, peak, 0.002, dur)); s.start(t, Math.random() * 0.5, dur + 0.05); }
// Bois sur bois : impact bruité court + trois modes de résonance amortis.
function wood(t, f = 210, v = 1) { noise(t, 0.022, 0.5 * v, 2600, 0.8); tone(t, f, 0.09, 0.5 * v); tone(t, f * 2.76, 0.05, 0.2 * v); tone(t, f * 5.4, 0.025, 0.09 * v); }
const chime = (t, notes, gap, dur, v, type = "sine") => notes.forEach((n, i) => { tone(t + i * gap, n, dur, v, type); tone(t + i * gap, n * 2.01, dur * 0.5, v * 0.25); });

const SOUNDS = {
  move: (t) => wood(t, 215),
  capture: (t) => { wood(t, 170, 1.1); wood(t + 0.045, 290, 0.75); noise(t, 0.07, 0.3, 900, 0.7); },
  castle: (t) => { wood(t, 215); wood(t + 0.13, 180); },
  promote: (t) => { wood(t, 215); chime(t + 0.06, [523, 659, 784, 1047], 0.07, 0.28, 0.13, "triangle"); },
  check: (t) => { wood(t, 230); tone(t + 0.03, 880, 0.16, 0.16, "triangle"); tone(t + 0.13, 1175, 0.22, 0.16, "triangle"); },
  mate: (t) => { wood(t, 150, 1.2); tone(t + 0.02, 98, 0.9, 0.4); chime(t + 0.08, [392, 523, 659, 784], 0.09, 0.7, 0.14, "triangle"); },
  start: (t) => { wood(t, 180, 0.7); wood(t + 0.09, 215, 0.8); wood(t + 0.18, 260, 0.9); },
  win: (t) => chime(t, [523, 659, 784, 1047, 1319], 0.11, 0.6, 0.15, "triangle"),
  lose: (t) => chime(t, [392, 349, 311, 262], 0.16, 0.55, 0.14, "triangle"),
  draw: (t) => chime(t, [440, 440, 494], 0.16, 0.4, 0.12, "triangle"),
  // Verdicts
  brilliant: (t) => { chime(t, [1047, 1319, 1568, 2093, 2637], 0.055, 0.55, 0.11); noise(t, 0.5, 0.05, 6000, 0.6, "highpass", 9000); },
  great: (t) => chime(t, [784, 1175, 1568], 0.06, 0.35, 0.12),
  best: (t) => chime(t, [784, 1047], 0.07, 0.24, 0.1),
  good: (t) => tone(t, 880, 0.14, 0.09),
  book: (t) => { noise(t, 0.16, 0.22, 3200, 0.7, "bandpass", 1400); noise(t + 0.1, 0.08, 0.16, 2000, 0.9); },
  inaccuracy: (t) => { tone(t, 520, 0.12, 0.12, "triangle"); tone(t + 0.1, 466, 0.18, 0.12, "triangle"); },
  mistake: (t) => { tone(t, 415, 0.16, 0.16, "triangle"); tone(t + 0.13, 311, 0.28, 0.16, "triangle"); },
  blunder: (t) => { tone(t, 330, 0.22, 0.13, "sawtooth", 233); tone(t + 0.2, 233, 0.5, 0.13, "sawtooth", 110); tone(t + 0.2, 87, 0.5, 0.35); },
  miss: (t) => { tone(t, 587, 0.12, 0.13, "triangle", 440); tone(t + 0.12, 392, 0.26, 0.13, "triangle", 294); },
  tick: (t) => tone(t, 1200, 0.03, 0.06),
};
SOUNDS.excellent = SOUNDS.good; SOUNDS.forced = SOUNDS.tick;

// Vibrations de l'application iPhone : intensité ou type système.
const HAPTIC = { move: "light", capture: "medium", castle: "medium", promote: "medium", check: "medium", mate: "heavy", tick: "select", win: "success", lose: "error", brilliant: "success", great: "success", mistake: "warning", miss: "warning", blunder: "error" };
export function sound(name, delay = 0) {
  if (HAPTIC[name] && S.settings.haptics) post({ haptic: HAPTIC[name], delay });
  if (!S.settings.sound || !SOUNDS[name] || !audio()) return;
  try { level = LEVEL[name] ?? 1; SOUNDS[name](ctx.currentTime + 0.005 + delay); } catch { /* le son n'est jamais bloquant */ }
}
/** Son d'un coup chess.js. */
export function moveSound(m) { sound(m.san.endsWith("#") ? "mate" : m.san.endsWith("+") ? "check" : m.promotion ? "promote" : /[kq]/.test(m.flags) ? "castle" : m.captured ? "capture" : "move"); }
export const SOUND_NAMES = Object.keys(SOUNDS);

// ---------- Marmonnement des personnages ----------
// Une syllabe = une source (corde vocale) filtrée par deux formants, qui dépendent de la voyelle écrite, plus un souffle pour la consonne.
const FORMANTS = { a: [760, 1300], e: [450, 1500], é: [430, 1950], i: [290, 2250], o: [450, 900], u: [290, 1800], ou: [320, 760] };
let voiceOut = null;
/**
 * Joue une syllabe. `v` : voix { f, s, type, rough, glide, breath, gain } ; `p` : hauteur relative ; `d` : durée en secondes.
 */
export function syllable(v, vowel, consonant, p = 1, d = 0.1) {
  if (!S.settings.sound || !S.settings.voices || !ctx || ctx.state !== "running") return;
  try {
    if (!voiceOut) { voiceOut = ctx.createGain(); voiceOut.gain.value = VOICE_GAIN; voiceOut.connect(out); }
    speakAt(ctx, voiceOut, noiseBuf, ctx.currentTime + 0.01, v, vowel, consonant, p, d);
  } catch { /* le son n'est jamais bloquant */ }
}
export const VOICE_GAIN = 0.5;
export function speakAt(ac, dest, nbuf, t, v, vowel, consonant, p, d) {
  const f0 = v.f * p, [a, b] = FORMANTS[vowel] ?? FORMANTS.e, s = v.s ?? 1, g = ac.createGain(), o = ac.createOscillator(), hiss = /[szfvjcx]/.test(consonant ?? "");
  let at = t;
  if (hiss || /[tkpqdbg]/.test(consonant ?? "")) { const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(), len = hiss ? 0.035 : 0.012; n.buffer = nbuf; nf.type = "bandpass"; nf.Q.value = 0.9; nf.frequency.value = (hiss ? 4200 : 2200) * Math.min(1.2, s); ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(0.16 * (v.breath ?? 1), t + 0.004); ng.gain.exponentialRampToValueAtTime(0.0001, t + len); n.connect(nf).connect(ng).connect(dest); n.start(t, Math.random() * 0.8, len + 0.01); at += len * 0.6; }
  o.type = v.type ?? "sawtooth"; o.frequency.setValueAtTime(f0 * (v.glide?.[0] ?? 1.04), at); o.frequency.exponentialRampToValueAtTime(f0 * (v.glide?.[1] ?? 0.96), at + d);
  if (v.rough) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = v.rough; lg.gain.value = f0 * 0.12; l.connect(lg).connect(o.frequency); l.start(at); l.stop(at + d + 0.05); }
  for (const [fr, q, k] of [[a * s, 5, 1], [b * s, 7, 0.55]]) { const bp = ac.createBiquadFilter(), k1 = ac.createGain(); bp.type = "bandpass"; bp.frequency.value = fr; bp.Q.value = q; k1.gain.value = k; o.connect(bp).connect(k1).connect(g); }
  const body = ac.createBiquadFilter(), bg = ac.createGain(); body.type = "lowpass"; body.frequency.value = Math.max(420, f0 * 1.6); bg.gain.value = 0.22; o.connect(body).connect(bg).connect(g);
  const peak = v.gain ?? 1; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + 0.012); g.gain.setValueAtTime(peak, at + d * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
  g.connect(dest); o.start(at); o.stop(at + d + 0.02);
}
