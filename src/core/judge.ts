// Assemble analyse moteur + base théorique -> verdict complet sur un coup.
import { Chess } from "chess.js";
import type { Line, Move, Score, Verdict } from "../types.ts";
import { classify } from "./classify.ts";
import { explain } from "./explain.ts";
import { negate } from "./evaluation.ts";

/** Score d'une position terminée (point de vue du trait), sinon null. */
export function terminalScore(chess: Chess): Score | null {
  if (chess.isCheckmate()) return { mate: 0 };
  if (chess.isStalemate() || chess.isInsufficientMaterial() || chess.isDraw()) return { cp: 0 };
  return null;
}

export interface JudgeInput {
  fenBefore: string;
  san: string;
  /** Lignes Stockfish avant le coup (MultiPV ≥ 2 conseillé). */
  before: Line[];
  /** Lignes Stockfish après le coup, vide si la partie est finie. */
  after: Line[];
  inBook?: boolean;
  opening?: string | null;
  prevMove?: Move | null;
  prevLoss?: number;
}
export function judge({ fenBefore, san, before, after, inBook, opening, prevMove, prevLoss }: JudgeInput): Verdict {
  const c = new Chess(fenBefore), legalCount = c.moves().length, move = c.move(san), fenAfter = c.fen();
  const end = terminalScore(c), mate = c.isCheckmate();
  const reply: Line | null = after[0] ?? null;
  const scoreAfter: Score = mate ? { mate: 1 } : end || !reply ? { cp: 0 } : negate(reply.score);
  // Les deux analyses n'ont pas la même profondeur : si le coup joué est aussi noté dans l'analyse
  // précédente et que les deux avis diffèrent peu, on garde le plus favorable (évite les fausses imprécisions).
  const uci = move.from + move.to + (move.promotion || "");
  const same = before.find((l) => l.uci === uci);
  let used: Score = scoreAfter;
  if (same && same.score.cp !== undefined && scoreAfter.cp !== undefined && Math.abs(same.score.cp - scoreAfter.cp) < 60) used = { cp: Math.max(same.score.cp, scoreAfter.cp) };
  const r = classify({ fenBefore, fenAfter, move, lines: before, after: used, legalCount, inBook, prevMove, prevLoss, mate });
  r.bestMate = before[0].score.mate;
  const ex = explain({ r, fenBefore, fenAfter, move, bestPv: before[0].pv, reply, opening });
  return { ...r, text: ex.text, best: ex.best, san: move.san, from: move.from, to: move.to, color: move.color, fenBefore, fenAfter, score: scoreAfter, reply: reply && { score: reply.score, pv: reply.pv }, pv: before[0].pv, opening };
}
