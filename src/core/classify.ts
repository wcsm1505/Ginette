// Classement d'un coup. Seuils de perte d'espérance de gain publiés par Chess.com
// (support.chess.com, article 8572705) : excellent ≤ 2, bon ≤ 5, imprécision ≤ 10, erreur ≤ 20, gaffe > 20.
import type { Kind, Line, Move, Rating, Score } from "../types.ts";
import { winPct, moveAccuracy } from "./evaluation.ts";
import { sacrificeValue, hanging, VALUE } from "./tactics.ts";

export interface KindInfo {
  symbol: string;
  label: string;
  plural: string;
  color: string;
}
export const CLASSES: Record<Kind, KindInfo> = {
  brilliant: { symbol: "!!", label: "Coup brillant", plural: "Brillants", color: "#22c7e8" },
  great: { symbol: "!", label: "Très bon coup", plural: "Très bons", color: "#4f8fe6" },
  best: { symbol: "★", label: "Meilleur coup", plural: "Meilleurs", color: "#3fa34d" },
  excellent: { symbol: "✓", label: "Excellent coup", plural: "Excellents", color: "#5bb450" },
  good: { symbol: "✓", label: "Bon coup", plural: "Bons", color: "#86b86b" },
  book: { symbol: "📖", label: "Coup théorique", plural: "Théoriques", color: "#b58863" },
  forced: { symbol: "□", label: "Coup forcé", plural: "Forcés", color: "#8d99a6" },
  inaccuracy: { symbol: "?!", label: "Imprécision", plural: "Imprécisions", color: "#f2b632" },
  mistake: { symbol: "?", label: "Erreur", plural: "Erreurs", color: "#f0862e" },
  miss: { symbol: "✕", label: "Occasion manquée", plural: "Occasions manquées", color: "#ee6b55" },
  blunder: { symbol: "??", label: "Gaffe", plural: "Gaffes", color: "#e5322d" },
};
export const isError = (k: Kind | null | undefined): boolean => k === "mistake" || k === "blunder" || k === "miss";

export interface ClassifyInput {
  fenBefore: string;
  fenAfter: string;
  move: Move;
  /** Analyse avant le coup, triée, du point de vue du joueur. */
  lines: Pick<Line, "uci" | "score">[];
  /** Évaluation après le coup, ramenée au point de vue du joueur. */
  after: Score;
  legalCount: number;
  /** La position obtenue figure dans la base théorique. */
  inBook?: boolean;
  prevMove?: Move | null;
  /** Perte du coup adverse précédent. */
  prevLoss?: number;
  mate?: boolean;
}
export function classify({ fenBefore, fenAfter, move, lines, after, legalCount, inBook = false, prevMove = null, prevLoss = 0, mate = false }: ClassifyInput): Rating {
  const uci = move.from + move.to + (move.promotion || "");
  const best = lines[0], isBest = best.uci === uci;
  const wBest = winPct(best.score), wPlayed = mate ? 100 : isBest ? wBest : Math.min(winPct(after), 100);
  const loss = isBest || mate ? 0 : Math.max(0, wBest - wPlayed);
  const base = { loss, winBefore: wBest, winAfter: wBest - loss, accuracy: moveAccuracy(loss), isBest, bestUci: best.uci };
  const as = (kind: Kind, extra?: Partial<Rating>): Rating => ({ kind, ...base, ...extra });

  if (legalCount === 1) return as("forced");
  if (inBook && loss < 6 && !mate) return as("book");

  const second = lines[1] ? winPct(lines[1].score) : null;
  // Sacrifice correct : on donne du matériel, l'évaluation tient, et la partie n'était pas déjà gagnée autrement.
  if (loss <= 2) {
    const sac = sacrificeValue(fenBefore, move, fenAfter);
    const otherwise = isBest ? second : wBest;
    // Exception : un sacrifice qui force le mat nettement plus vite que les autres coups reste brillant.
    const m = (isBest ? best.score.mate : after.mate) ?? 0;
    const onlyMate = m > 0 && !lines.some((l) => l.uci !== uci && (l.score.mate ?? 0) > 0 && l.score.mate! <= m + 1);
    if (sac >= 2 && wPlayed >= 45 && (otherwise === null || otherwise < 93 || onlyMate)) return as("brilliant", { sacrifice: sac });
  }
  if (isBest || mate) {
    // Seul bon coup : la deuxième option perd au moins 10 points, hors simple reprise évidente.
    const gap = second === null ? 0 : wBest - second;
    const recapture = prevMove?.captured && prevMove.to === move.to;
    // Prendre du matériel non défendu est évident : pas de « ! » pour cela.
    const grabs = move.captured && VALUE[move.captured] - (hanging(fenAfter, move.color).find((h) => h.square === move.to)?.loss ?? 0) >= 2;
    if (gap >= 10 && !recapture && !grabs && wBest >= 30 && (second ?? 0) < 90) return as("great", { gap });
    return as("best", { gap });
  }
  if (loss <= 2) return as("excellent");
  if (loss <= 5) return as("good");
  if (loss <= 10) return as("inaccuracy");
  // L'adversaire venait de se tromper et le gain disponible n'est pas saisi, sans pour autant perdre.
  if (prevLoss >= 10 && wBest >= 65 && wPlayed >= 40) return as("miss");
  return as(loss <= 20 ? "mistake" : "blunder");
}
