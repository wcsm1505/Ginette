// Types partagés par le moteur, l'analyse et les écrans.
import type { Color, Move, Square } from "chess.js";

export type { Color, Move, PieceSymbol, Square } from "chess.js";

/** Évaluation du moteur, du point de vue du camp au trait sauf mention contraire. */
export type Score = { cp: number; mate?: undefined } | { mate: number; cp?: undefined };

/** Précision de l'analyse, réglable par le joueur. */
export type Level = "fast" | "normal" | "deep";

/** Une ligne d'analyse : premier coup, évaluation, profondeur, suite principale (notation UCI). */
export interface Line {
  uci: string;
  score: Score;
  depth: number;
  pv: string[];
}

export type Kind =
  | "brilliant" | "great" | "best" | "excellent" | "good" | "book" | "forced"
  | "inaccuracy" | "mistake" | "miss" | "blunder";

/** Classement chiffré d'un coup ; `loss` est en points d'espérance de gain. */
export interface Rating {
  kind: Kind;
  loss: number;
  winBefore: number;
  winAfter: number;
  accuracy: number;
  isBest: boolean;
  bestUci: string;
  sacrifice?: number;
  gap?: number;
  bestMate?: number;
}

export interface BestMove {
  uci: string;
  san: string;
  line: string;
}

/** Verdict complet sur un coup : classement, explication et contexte de la position. */
export interface Verdict extends Rating {
  /** Phrases d'explication, chacune vérifiée sur la position. */
  text: string[];
  best: BestMove | null;
  san: string;
  from: Square;
  to: Square;
  color: Color;
  fenBefore: string;
  fenAfter: string;
  score: Score;
  reply: { score: Score; pv: string[] } | null;
  pv: string[];
  opening?: string | null;
}

/** Réglages d'un personnage (voir core/opponent.ts pour leur effet). */
export interface Character {
  id: string;
  name: string;
  who: string;
  bio: string;
  goal: string;
  see: string;
  net?: number;
  noise?: number;
  greed?: number;
  temp?: number;
  minProb?: number;
  bookRate?: number;
  nodes?: number;
  multipv?: number;
  tau?: number;
  style?: { capture?: number; check?: number };
  white?: string[];
  black?: string[];
}

export type MoveLike = Pick<Move, "from" | "to" | "promotion">;
