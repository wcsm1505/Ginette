// Suivi d'une partie : positions, analyses et verdicts, calculés une seule fois.
import { Chess } from "../../vendor/chess.js";
import { analyst } from "../engine/stockfish.js";
import { judge } from "../core/judge.js";
import { openingBook } from "../core/openings.js";
import { gameAccuracy, winPct, negate } from "../core/evaluation.js";

export class Track {
  constructor(level = "normal", startFen) { this.level = level; this.chess = startFen ? new Chess(startFen) : new Chess(); this.fens = [this.chess.fen()]; this.moves = []; this.verdicts = []; this.custom = !!startFen; }
  static from(sans, level, startFen) { const t = new Track(level, startFen); for (const s of sans) t.push(s); return t; }
  push(m) { const mv = this.chess.move(m); this.moves.push(mv); this.fens.push(this.chess.fen()); return mv; }
  pop(n = 1) { while (n-- > 0 && this.moves.length) { this.chess.undo(); this.moves.pop(); this.fens.pop(); this.verdicts.length = Math.min(this.verdicts.length, this.moves.length); } }
  get ply() { return this.moves.length; }
  get turn() { return this.chess.turn(); }
  get sans() { return this.moves.map((m) => m.san); }
  lines(i, opts) { const c = new Chess(this.fens[i]); return c.isGameOver() ? Promise.resolve([]) : analyst().get(this.fens[i], this.level, opts); }
  /** Verdict du i-ème coup (null si l'analyse a été annulée ou si le coup a été repris entre-temps). */
  async verdict(i) {
    if (this.verdicts[i]) return this.verdicts[i];
    const fen = this.fens[i], after = this.fens[i + 1], mv = this.moves[i], prev = this.moves[i - 1], sans = this.moves.slice(0, i + 1);
    const [a, b, book] = await Promise.all([this.lines(i), this.lines(i + 1), openingBook()]);
    if (!a?.length || !b || this.moves[i] !== mv) return null;
    const name = book?.nameOf(this.fens.slice(0, i + 2)), inBook = !this.custom && (book?.isTheory(after) ?? false) && sans.length <= 40;
    const v = judge({ fenBefore: fen, san: mv.san, before: a, after: b, inBook, opening: name ? `${name[1]} (${name[0]})` : null, prevMove: prev, prevLoss: this.verdicts[i - 1]?.loss ?? 0 });
    return (this.verdicts[i] = v);
  }
  /** Espérance de gain des Blancs (en %) après i coups, si connue. */
  whiteWin(i) {
    const v = this.verdicts[i - 1], n = this.verdicts[i];
    if (v) return v.color === "w" ? winPct(v.score) : 100 - winPct(v.score);
    if (n) return n.color === "w" ? n.winBefore : 100 - n.winBefore;
    return null;
  }
  accuracy(color) { return gameAccuracy(this.verdicts.filter((v) => v && v.color === color && v.kind !== "book" && v.kind !== "forced").map((v) => v.accuracy)); }
}
export const whiteScore = (lines, fen) => (lines?.[0] ? (fen.split(" ")[1] === "w" ? lines[0].score : negate(lines[0].score)) : null);
