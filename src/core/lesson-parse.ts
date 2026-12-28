// Lecture des lignes de cours : « e4 {commentaire} e5 Nf3? {…} ».
import { Chess } from "chess.js";
import type { Color, PieceSymbol, Square } from "../types.ts";

export interface Step {
  san: string;
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  color: Color;
  captured?: PieceSymbol;
  /** Position après le coup, puis position avant le coup. */
  fen: string;
  before: string;
  /** Marque du livre : « ! », « ?? »… */
  glyph: string;
  comment: string;
  ply: number;
}

/** Rejoue une suite de coups à partir d'une position ; `ply` compte les demi-coups depuis le début de la partie. */
export function replay(fen: string, sans: string[]): Step[] {
  const chess = new Chess(fen), [, turn, , , , fullMove] = fen.split(" "), first = (+fullMove - 1) * 2 + (turn === "b" ? 1 : 0);
  return sans.map((s, i) => {
    const { san, from, to, promotion, color, captured, before, after } = chess.move(s);
    return { san, from, to, promotion, color, captured, before, fen: after, glyph: "", comment: "", ply: first + i };
  });
}

export function parseLine(pgn: string, fen?: string): Step[] {
  const c = fen ? new Chess(fen) : new Chess(), out: Step[] = [];
  for (const [, comment, tok] of pgn.matchAll(/\{([^}]*)\}|(\S+)/g)) {
    if (comment !== undefined) { if (out.length) out[out.length - 1].comment = comment.trim(); continue; }
    const m = tok.match(/^(.+?)(\?\?|\?!|\?|!!|!)?$/)!, mv = c.move(m[1]);
    out.push({ san: mv.san, from: mv.from, to: mv.to, promotion: mv.promotion, color: mv.color, captured: mv.captured, fen: c.fen(), glyph: m[2] ?? "", comment: "", ply: out.length, before: mv.before });
  }
  return out;
}
