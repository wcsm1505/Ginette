// Voix de synthèse des personnages. f : hauteur en Hz ; s : taille des formants (grande bouche < 1 < petite bouche) ; type : forme d'onde ;
// rate : débit (1 = normal) ; var : amplitude de l'intonation ; rough : tremblement en Hz ; glide : hauteur au début et à la fin d'une syllabe ; breath : souffle.
export interface Voice { f: number; s: number; rate: number; var: number; type?: OscillatorType; rough?: number; glide?: [number, number]; breath?: number; gain?: number }
export const VOICES: Record<string, Voice> = {
  tom: { f: 315, s: 1.28, rate: 1.25, var: 0.24 }, chenille: { f: 98, s: 0.92, rate: 0.72, var: 0.1, breath: 1.8, glide: [1, 0.86] }, prof: { f: 225, s: 1.06, rate: 1, var: 0.1, type: "square", gain: 0.95 },
  moka: { f: 470, s: 1.45, rate: 1.1, var: 0.3, type: "triangle", glide: [0.86, 1.14], gain: 0.58 }, leo: { f: 175, s: 0.96, rate: 0.9, var: 0.14 }, zoe: { f: 420, s: 1.4, rate: 1.3, var: 0.34, glide: [1.18, 0.9] },
  gaspard: { f: 180, s: 0.94, rate: 1.08, var: 0.18, gain: 0.95 }, odette: { f: 204, s: 0.98, rate: 1.08, var: 0.18 }, karim: { f: 140, s: 0.88, rate: 0.85, var: 0.16 }, lucie: { f: 288, s: 1.18, rate: 1.05, var: 0.2 },
  aicha: { f: 262, s: 1.14, rate: 1.4, var: 0.38, rough: 9 }, hugo: { f: 205, s: 1.02, rate: 1.32, var: 0.4 }, mei: { f: 152, s: 0.9, rate: 0.74, var: 0.12, glide: [1, 0.82], rough: 5 }, sacha: { f: 122, s: 0.84, rate: 1, var: 0.2, rough: 22 },
  ravi: { f: 158, s: 0.8, rate: 0.95, var: 0.2, type: "triangle", gain: 1.7 }, clara: { f: 192, s: 0.94, rate: 1.05, var: 0.16, rough: 14 }, diego: { f: 104, s: 0.8, rate: 0.82, var: 0.14, breath: 1.4 }, nadia: { f: 305, s: 1.16, rate: 0.95, var: 0.26, glide: [1.1, 0.94] },
  viktor: { f: 92, s: 0.76, rate: 0.86, var: 0.14, rough: 26, gain: 1.1 }, ingrid: { f: 250, s: 1.04, rate: 0.95, var: 0.1 }, samuel: { f: 136, s: 0.96, rate: 0.84, var: 0.12 }, anouk: { f: 238, s: 1.02, rate: 1.12, var: 0.3, type: "square", gain: 0.45 },
  ousmane: { f: 168, s: 1.1, rate: 0.8, var: 0.18, glide: [0.84, 1.16] }, athena: { f: 70, s: 0.7, rate: 0.78, var: 0.12, rough: 31, gain: 1.15 },
};
export const voiceOf = (id: string): Voice => VOICES[id] ?? VOICES.leo;
const VOWELS = /^(eau|au|oi|ou|on|an|en|in|ai|ei|eu|[aeiouyàâéèêëîïôöùûü])/i;
export type Vowel = "ou" | "o" | "a" | "i" | "é" | "u" | "e";
const FORM = (v: string): Vowel => { v = v.toLowerCase(); return v === "ou" ? "ou" : /^(eau|au|on|o|ô|ö)$/.test(v) ? "o" : /^(oi|a|à|â|an|en)$/.test(v) ? "a" : /^(i|î|ï|y)$/.test(v) ? "i" : /^(é|è|ê|ë|ai|ei|in)$/.test(v) ? "é" : /^(u|û|ü|ù)$/.test(v) ? "u" : "e"; };
export interface Syllable { at: number; vowel: Vowel; consonant: string; p: number }
/** Syllabes marmonnées d'un texte : [{ at, vowel, consonant, p }]. `at` : indice du caractère ; `p` : hauteur relative, montante à la fin d'une question. */
export function syllables(text: string, v: Voice): Syllable[] {
  const out: Syllable[] = []; let seed = 7; for (const c of text) seed = (seed * 31 + c.charCodeAt(0)) % 9973;
  for (let i = 0; i < text.length; i++) {
    const m = VOWELS.exec(text.slice(i, i + 3)); if (!m) continue;
    const prev = i && /[a-zç]/i.test(text[i - 1]) ? text[i - 1].toLowerCase() : "", rest = text.slice(i), stop = rest.search(/[.!?…]/), end = stop >= 0 && stop < 9;
    seed = (seed * 137 + 29) % 9973; const r = seed / 9973 - 0.5, sign = stop >= 0 ? rest[stop] : ".";
    out.push({ at: i, vowel: FORM(m[0]), consonant: prev, p: 1 + r * (v.var ?? 0.2) + (end ? (sign === "?" ? 0.22 : sign === "!" ? 0.12 : -0.12) : 0) }); i += m[0].length - 1;
  }
  return out;
}
