// Fin de partie : qui marque, et pourquoi. Fonctions pures, sans affichage.
import type { Chess } from "chess.js";
import { winPct } from "./evaluation.ts";
import { canMate } from "./clock.ts";
import type { Color, Score } from "../types.ts";

export interface Outcome {
  /** Points du joueur : 1, 0,5 ou 0. */
  score: 0 | 0.5 | 1;
  why: string;
}

/** Fin de partie prévue par les règles, ou null si la partie continue. */
export function boardOutcome(chess: Chess, me: Color): Outcome | null {
  if (chess.isCheckmate()) return { score: chess.turn() === me ? 0 : 1, why: "Échec et mat" };
  if (chess.isStalemate()) return { score: 0.5, why: "Pat" };
  if (chess.isInsufficientMaterial()) return { score: 0.5, why: "Matériel insuffisant" };
  if (chess.isThreefoldRepetition()) return { score: 0.5, why: "Triple répétition" };
  if (chess.isDraw()) return { score: 0.5, why: "Règle des cinquante coups" };
  return null;
}

/** Chute au temps : perdue, sauf si l'adversaire n'a plus de quoi mater. */
export function timeOutcome(fen: string, flagged: Color, me: Color): Outcome {
  const other: Color = flagged === "w" ? "b" : "w";
  if (!canMate(fen, other)) return { score: 0.5, why: "Temps écoulé, matériel insuffisant" };
  return { score: flagged === me ? 0 : 1, why: "Temps écoulé" };
}

const DRAW_MIN_PLY = 20;
/** Le personnage accepte la nulle après dix coups, s'il n'espère pas mieux que l'égalité. `score` : de son point de vue. */
export const acceptsDraw = (score: Score, ply: number): boolean => ply >= DRAW_MIN_PLY && winPct(score) <= 52;
