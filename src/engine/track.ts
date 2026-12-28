// Suivi d'une partie : positions, analyses et verdicts, chacun calculé une seule fois.
import { Chess } from "chess.js";
import { analyst } from "./stockfish.ts";
import { judge } from "../core/judge.ts";
import { openingBook, type OpeningName } from "../core/openings.ts";
import { gameAccuracy, negate, winPct } from "../core/evaluation.ts";
import type { Color, Level, Line, Move, MoveLike, Score, Verdict } from "../types.ts";

/** Au-delà, un coup n'est plus considéré comme de la théorie. */
const BOOK_PLIES = 40;

export class Track {
  readonly chess: Chess;
  readonly fens: string[];
  readonly moves: Move[] = [];
  readonly verdicts: (Verdict | null)[] = [];
  private readonly level: Level;
  private readonly custom: boolean;
  /** Pertes déjà connues d'une partie enregistrée. */
  losses: number[] = [];

  constructor(level: Level = "normal", start?: string | null) {
    this.level = level;
    this.custom = !!start;
    this.chess = start ? new Chess(start) : new Chess();
    this.fens = [this.chess.fen()];
  }
  static from(sans: string[], level: Level, start?: string | null): Track {
    const track = new Track(level, start);
    for (const s of sans) track.push(s);
    return track;
  }

  get ply(): number { return this.moves.length; }
  get turn(): Color { return this.chess.turn(); }
  get sans(): string[] { return this.moves.map((m) => m.san); }
  get last(): Move | undefined { return this.moves[this.moves.length - 1]; }

  push(move: string | MoveLike): Move {
    const played = this.chess.move(move);
    this.moves.push(played);
    this.fens.push(this.chess.fen());
    return played;
  }
  pop(count = 1): void {
    for (; count > 0 && this.moves.length; count--) {
      this.chess.undo();
      this.moves.pop();
      this.fens.pop();
    }
    this.verdicts.length = Math.min(this.verdicts.length, this.moves.length);
  }

  /** Analyse de la position après `i` demi-coups ; liste vide si la partie y est finie. */
  lines(i: number, urgent = false): Promise<Line[] | null> {
    return new Chess(this.fens[i]).isGameOver() ? Promise.resolve([]) : analyst().get(this.fens[i], this.level, { urgent });
  }
  async opening(i: number): Promise<OpeningName | null> {
    return (await openingBook())?.nameOf(this.fens.slice(0, i + 1)) ?? null;
  }

  /** Verdict du coup `i`, ou null si l'analyse a été annulée ou le coup repris entre-temps. */
  async verdict(i: number, urgent = false): Promise<Verdict | null> {
    const known = this.verdicts[i];
    if (known) return known;
    const move = this.moves[i], fenBefore = this.fens[i], fenAfter = this.fens[i + 1];
    const [before, after, book, name] = await Promise.all([this.lines(i, urgent), this.lines(i + 1, urgent), openingBook(), this.opening(i + 1)]);
    if (!before?.length || !after || this.moves[i] !== move) return null;
    const verdict = judge({
      fenBefore, san: move.san, before, after,
      inBook: !this.custom && i < BOOK_PLIES && (book?.isTheory(fenAfter) ?? false),
      opening: name ? `${name[1]} (${name[0]})` : null,
      prevMove: this.moves[i - 1],
      prevLoss: this.verdicts[i - 1]?.loss ?? this.losses[i - 1] ?? 0,
    });
    this.verdicts[i] = verdict;
    return verdict;
  }

  /** Espérance de gain des Blancs après `i` demi-coups, en %, si elle est connue. */
  whiteWin(i: number): number | null {
    const before = this.verdicts[i - 1], next = this.verdicts[i];
    if (before) return before.color === "w" ? winPct(before.score) : 100 - winPct(before.score);
    if (next) return next.color === "w" ? next.winBefore : 100 - next.winBefore;
    return null;
  }
  /** Précision d'un camp ; les coups de théorie et les coups forcés n'en font pas partie. */
  accuracy(color: Color): number | null {
    return gameAccuracy(this.verdicts.filter((v): v is Verdict => !!v && v.color === color && v.kind !== "book" && v.kind !== "forced").map((v) => v.accuracy));
  }
}

/** Évaluation du point de vue des Blancs. */
export function whiteScore(lines: Line[] | null, fen: string): Score | null {
  if (!lines?.length) return null;
  return fen.split(" ")[1] === "w" ? lines[0].score : negate(lines[0].score);
}
