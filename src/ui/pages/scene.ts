// Leçon jouée : le professeur parle, l'élève joue les coups sur l'échiquier, le professeur répond.
import { Chess } from "chess.js";
import { add, isTyping, wait, type Action, type Child } from "../dom.ts";
import { moveSound, sound } from "../sound.ts";
import { LessonTable, type LessonTableOptions } from "../components/lesson-table.ts";
import { tool } from "../components/common.ts";
import type { Step } from "../../core/lesson-parse.ts";
import { weak } from "../../core/coach.ts";
import { moveAccuracy } from "../../core/evaluation.ts";
import { san } from "../../core/notation.ts";
import { voiced } from "../../core/speech.ts";
import { tell } from "../../core/tell.ts";
import { Track } from "../../engine/track.ts";
import type { Color, Kind, Move, PieceSymbol, Square } from "../../types.ts";

export interface SceneOptions extends LessonTableOptions {
  side: Color;
  fen: string;
  /** Dernier coup joué avant la leçon. */
  last?: { from: Square; to: Square } | null;
  steps: Step[];
  intro: string[];
  outro: string[] | ((clean: boolean) => string[]);
  /** Montre chaque coup de l'élève par une flèche. */
  guided?: boolean;
  /** Perte mesurée des coups de la leçon qui ne sont pas les meilleurs, en points. */
  loss?: Record<string, number>;
  /** Phrase dite quand l'élève trouve un autre bon coup. */
  other?: string;
  /** Texte d'un coup ; par défaut, son commentaire. */
  say?: (step: Step, index: number) => string;
  extras?: Child;
  /** Appelée à la fin ; `clean` : sans aide ni erreur. */
  onDone?: (clean: boolean) => void;
  next?: (clean: boolean) => Action[];
}

const GLYPH_KIND: Record<string, Kind> = { "!!": "brilliant", "!": "great", "?!": "inaccuracy", "?": "mistake", "??": "blunder" };
const kindOf = (s: Step): Kind => GLYPH_KIND[s.glyph] ?? "best";
export const PIECE_NAME: Record<PieceSymbol, string> = { p: "un pion", n: "un cavalier", b: "un fou", r: "une tour", q: "la dame", k: "le roi" };
/** Temps laissé à l'élève pour lire avant qu'un coup se joue seul, en ms. */
const READING = 9000;

/** Phrases calculées pour un coup sans commentaire : « tu » pour l'élève, « je » pour le professeur. */
export const spoken = (texts: string[], step: Step, side: Color): string =>
  texts.map((t) => voiced(t.replace(/^Ce coup ne donne ni échec ni prise\. (?:Il p(?=répare))?/, (x) => (x.endsWith("Il p") ? "P" : "")),
    { speaker: side === "w" ? "b" : "w", actor: step.color === side ? "tu" : "je" })).join(" ");

class Scene {
  private readonly o: SceneOptions;
  private readonly lesson: LessonTable;
  private at = 0;
  private alive = true;
  /** Change à chaque action : une suite attendue pour un ancien numéro est ignorée. */
  private run = 0;
  private hints = 0;
  private errors = 0;
  private helped = false;
  /** Suite déclenchée quand l'élève touche la bulle. */
  private pending: (() => void) | null = null;

  constructor(root: HTMLElement, options: SceneOptions) {
    this.o = options;
    this.lesson = new LessonTable(root, options);
    this.lesson.board.onMove = (m) => void this.played(m);
    add(this.lesson.extras, options.extras);
    addEventListener("keydown", this.onKey);
    this.start();
  }
  destroy(): void {
    this.alive = false;
    this.run++;
    removeEventListener("keydown", this.onKey);
    this.lesson.destroy();
  }
  private readonly onKey = (e: KeyboardEvent): void => {
    if (isTyping(e)) return;
    if (e.key === "ArrowRight") this.forward();
    if (e.key === "ArrowLeft") this.back();
  };

  private current(run: number): boolean { return this.alive && run === this.run; }
  private get step(): Step | undefined { return this.o.steps[this.at]; }
  private get myTurn(): boolean { return this.step?.color === this.o.side; }
  private get fen(): string { return this.at ? this.o.steps[this.at - 1].fen : this.o.fen; }
  private textOf(s: Step, i: number): string { return (this.o.say ? this.o.say(s, i) : s.comment) || ""; }

  private draw(movable = this.myTurn): void {
    const { steps, side, guided, last } = this.o, { board } = this.lesson, next = this.step;
    board.set({ fen: this.fen, last: steps[this.at - 1] ?? last, movable: movable ? side : null });
    board.arrows([movable && guided && next ? [next.from, next.to] : null]);
    const mine = (list: Step[]): number => list.filter((s) => s.color === side).length, total = mine(steps);
    this.lesson.progress(total ? `${Math.min(mine(steps.slice(0, this.at)) + 1, total)} / ${total}` : "", steps.map((s, i) => ({ done: i < this.at, strong: s.color === side })));
    this.lesson.tools(tool("prev", "Précédent", () => this.back(), { text: true }), tool("bulb", "Indice", () => this.hint(), { text: true }), tool("next", "Suite", () => this.forward(), { text: true, primary: true }));
  }

  private start(): void {
    const { board, talker } = this.lesson, run = ++this.run;
    this.at = 0;
    this.pending = null;
    board.clearBadges();
    this.draw();
    if (this.myTurn || !this.step) return void talker.say(this.o.intro);
    // Le professeur joue en premier : son coup attend la fin de l'introduction.
    this.after(run, () => this.reply(), this.o.intro);
    void this.auto(run, 900);
  }
  /** Prépare la suite, déclenchée en touchant la bulle ou par `auto`. */
  private after(run: number, action: () => void, text: string | string[]): void {
    const { talker } = this.lesson;
    const more = (): void => {
      if (!this.current(run)) return;
      this.pending = null;
      talker.rest();
      action();
    };
    this.pending = more;
    talker.say(text, { more });
  }
  private async auto(run: number, delay: number): Promise<void> {
    const { talker } = this.lesson, more = this.pending;
    await talker.spoken(READING);
    await wait(delay);
    if (this.current(run) && more && this.pending === more && !talker.waiting) more();
  }

  /** Avance d'un cran : phrase suivante, réponse du professeur, ou coup joué à la place de l'élève. */
  private forward(): void {
    const { talker } = this.lesson;
    if (talker.busy || talker.waiting) return talker.step();
    if (this.pending) return this.pending();
    if (!this.step) return;
    if (!this.myTurn) return this.reply();
    if (!this.o.guided) this.helped = true;
    this.right(!this.o.guided);
  }
  private back(): void {
    const { steps } = this.o, { board, quality, talker } = this.lesson;
    this.run++;
    this.pending = null;
    this.hints = 0;
    if (!this.at) return;
    do this.at--; while (this.at > 0 && !this.myTurn);
    if (!this.myTurn) this.at = 0;
    board.clearBadges();
    quality.clear();
    if (!this.at) return this.start();
    this.draw();
    talker.say(this.textOf(steps[this.at - 1], this.at - 1) || "À toi.");
  }
  private hint(): void {
    const s = this.step, { board, talker } = this.lesson;
    if (!s || !this.myTurn || this.pending) return this.forward();
    this.helped = true;
    const first = ++this.hints === 1, piece = new Chess(s.before).get(s.from)!.type;
    board.arrows([first ? [s.from, undefined, "plan"] : [s.from, s.to]]);
    talker.say(first ? `C'est ${PIECE_NAME[piece]} qui joue. Cherche sa case.` : `Joue ${san(s.san)}.`);
  }

  /** L'élève a joué le coup de la leçon (`auto` : il lui a été montré). */
  private right(auto: boolean): void {
    const s = this.step!, run = ++this.run, { board, quality, talker } = this.lesson, { loss } = this.o, kind = kindOf(s);
    moveSound(s.san);
    this.at++;
    this.hints = 0;
    board.clearBadges();
    this.draw(false);
    board.badge(s.to, kind);
    if (auto) quality.clear();
    else {
      const lost = loss?.[s.san] ?? 0;
      sound(kind, 0.1);
      quality.raw(moveAccuracy(lost), lost ? "good" : kind, `${san(s.san)}, le coup ${loss ? "du livre" : "de la leçon"}`);
    }
    const text = this.textOf(s, this.at - 1), next = this.step, go = (): void => (next ? this.reply() : this.end());
    if (!text && !next) return go();
    if (text) this.after(run, go, text);
    else {
      talker.think();
      this.pending = go;
    }
    // Une réponse sans commentaire se joue seule ; sinon le professeur attend que l'élève ait lu.
    if (next && !(text && this.textOf(next, this.at))) void this.auto(run, 500);
  }
  private reply(): void {
    const s = this.step, run = ++this.run, { board, talker } = this.lesson;
    if (!s) return this.end();
    moveSound(s.san);
    this.at++;
    this.pending = null;
    board.clearBadges();
    this.draw();
    if (s.glyph.includes("?")) board.badge(s.to, kindOf(s), { quiet: true });
    const text = this.textOf(s, this.at - 1);
    if (!this.step) return text ? this.after(run, () => this.end(), text) : this.end();
    if (text) talker.say(text);
    else if (talker.el.dataset.mood === "think" || talker.el.classList.contains("quiet")) talker.say(`${san(s.san)}. À toi.`);
  }

  private async played(move: Move): Promise<void> {
    const s = this.step, { board, quality, talker } = this.lesson, { side, loss, other } = this.o;
    if (!s || !this.myTurn) return this.draw(false);
    this.pending = null;
    if (move.san === s.san || (move.san.endsWith("#") && s.san.endsWith("#"))) return this.right(false);
    // Autre coup : le moteur le juge avant que le professeur réponde.
    const run = ++this.run, track = Track.from([move.san], "normal", this.fen);
    this.errors++;
    moveSound(move.san);
    board.arrows([]);
    board.clearBadges();
    board.set({ fen: track.chess.fen(), last: move });
    quality.wait();
    talker.think();
    const v = await track.verdict(0);
    if (!this.current(run)) return;
    const undo = (): void => {
      if (run !== this.run) return;
      this.run++;
      board.clearBadges();
      this.draw();
    };
    if (!v) return undo();
    const bad = weak(v.kind), book = loss?.[s.san] ?? 0;
    quality.set(v);
    board.badge(move.to, bad ? v.kind : "good");
    sound(bad ? "miss" : "good", 0.05);
    const actions: Action[] = [
      { label: "Reprendre", primary: true, run: () => { undo(); talker.say("À toi."); } },
      { label: "Montre-moi", run: () => { undo(); this.helped = true; board.arrows([[s.from, s.to]]); talker.say(`Joue ${san(s.san)}.`); } },
    ];
    const asGood = book ? v.loss < book : v.kind === "best" || v.loss < 0.5;
    if (asGood) talker.say(`${san(move.san)} : Stockfish ${book ? "le préfère même au coup joué" : "l'aime autant"}. Mais ici, on suit la leçon. Cherche l'autre coup.`, { actions });
    else if (!bad && v.loss <= 5) talker.say(`${san(move.san)} est jouable. ${other ?? "Mais il y a plus fort ici, ou plus simple."} Cherche encore.`, { actions });
    else talker.say(tell(v, { pov: side, speaker: side === "w" ? "b" : "w" }).pages, { actions, mood: v.kind === "blunder" ? "shout" : "" });
  }

  private end(): void {
    const { board, talker, quality } = this.lesson, { outro, onDone, next } = this.o, clean = !this.helped && !this.errors;
    this.pending = null;
    this.draw(false);
    sound("win");
    onDone?.(clean);
    const restart = (): void => {
      this.helped = false;
      this.errors = 0;
      quality.clear();
      this.start();
    };
    board.arrows([]);
    talker.say(typeof outro === "function" ? outro(clean) : outro, { actions: [...(next?.(clean) ?? []), { label: "Recommencer", run: restart }] });
  }
}

export function openScene(root: HTMLElement, options: SceneOptions): () => void {
  const scene = new Scene(root, options);
  return () => scene.destroy();
}
