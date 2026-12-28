// Choix du coup d'un personnage.
//
// Trois mécanismes, combinés selon le niveau :
//  1. p(a) ∝ π(a)^(1/T)               π = réseau Maia (probabilité qu'un humain joue le coup a)
//  2. bruit : avec probabilité `noise`, coup presque aléatoire (attiré par les captures)
//  3. p(a) ∝ π(a) · exp(-Δ(a)/τ)      Δ = perte d'espérance de gain mesurée par Stockfish (points de %)
// La forme 3 est la solution exacte de max E[gain] - τ·KL(p‖π) : jouer fort en restant proche de
// l'humain. τ → ∞ redonne Maia, τ → 0 redonne Stockfish.
import type { Character, Color, Move, MoveLike, PieceSymbol, Score } from "../types.ts";
import { winPct } from "./evaluation.ts";
import { movePriors } from "./maia-encode.ts";

type Rng = () => number;
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const uciOf = (m: MoveLike): string => m.from + m.to + (m.promotion || "");

function sample<T>(items: T[], weights: number[], rng: Rng): T {
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((r -= weights[i]) <= 0) return items[i];
  return items[items.length - 1];
}

/** Coup du répertoire si la partie suit encore une de ses lignes. */
export function repertoireMove(ch: Partial<Character>, history: string[], legal: Move[], rng: Rng): Move | null {
  const lines = (history.length % 2 === 0 ? ch.white : ch.black) ?? [];
  if (rng() > (ch.bookRate ?? 0.9)) return null;
  const next = lines.map((l) => l.split(" ")).filter((l) => l.length > history.length && history.every((s, i) => l[i] === s || l[i] === "*")).map((l) => l[history.length]).filter((s) => s !== "*");
  if (!next.length) return null;
  const san = next[Math.floor(rng() * next.length)];
  return legal.find((m) => m.san === san) ?? null;
}

export interface Choice {
  legal: Move[];
  us: Color;
  /** Sortie du réseau Maia. */
  logits: Float32Array | null;
  /** Évaluation Stockfish de chaque coup, par notation UCI. */
  scores: Map<string, Score> | null;
  history?: string[];
}
export function pickMove(ch: Partial<Character>, { legal, us, logits, scores, history = [] }: Choice, rng: Rng = Math.random): Move {
  if (legal.length === 1) return legal[0];
  const book = repertoireMove(ch, history, legal, rng);
  if (book) return book;

  if (ch.noise && rng() < ch.noise) {
    const g = ch.greed ?? 1;
    return sample(legal, legal.map((m) => 1 + (m.captured ? VALUE[m.captured] * g : 0) + (m.san.includes("+") ? g : 0) + (m.san.includes("#") ? 20 * g : 0)), rng);
  }
  let pool = legal, w: number[] = logits ? movePriors(logits, legal, us, ch.temp ?? 1) : legal.map(() => 1);
  const st = ch.style;
  if (st) w = w.map((p, i) => p * Math.exp((legal[i].captured ? st.capture ?? 0 : 0) + (/[+#]/.test(legal[i].san) ? st.check ?? 0 : 0)));
  if (scores && scores.size) {
    const best = Math.max(...[...scores.values()].map(winPct));
    const keep = legal.flatMap((m, i) => { const s = scores.get(uciOf(m)); return s ? [{ m, p: w[i], s }] : []; }), tau = ch.tau ?? Infinity;
    if (keep.length) {
      pool = keep.map((x) => x.m);
      w = keep.map(({ p, s }) => (p + 0.002) * Math.exp(-(best - winPct(s)) / tau));
    }
  } else if (logits) {
    // Coupe les coups que presque aucun humain ne jouerait (queue de distribution).
    const floor = (ch.minProb ?? 0.01) * Math.max(...w);
    w = w.map((p) => (p < floor ? 0 : p));
  }
  return sample(pool, w, rng);
}
