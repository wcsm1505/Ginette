// Lecture des lignes de cours : « e4 {commentaire} e5 Nf3? {…} ».
import { Chess } from "../../vendor/chess.js";
export function parseLine(pgn, fen) {
  const c = fen ? new Chess(fen) : new Chess(), out = [];
  for (const [, comment, tok] of pgn.matchAll(/\{([^}]*)\}|(\S+)/g)) {
    if (comment !== undefined) { if (out.length) out[out.length - 1].comment = comment.trim(); continue; }
    const m = tok.match(/^(.+?)(\?\?|\?!|\?|!!|!)?$/), mv = c.move(m[1]);
    out.push({ san: mv.san, from: mv.from, to: mv.to, promotion: mv.promotion, color: mv.color, captured: mv.captured, fen: c.fen(), glyph: m[2] ?? "", comment: "", ply: out.length, before: mv.before });
  }
  return out;
}
