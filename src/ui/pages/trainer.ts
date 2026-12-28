// Exercices de tactique : série de dix problèmes, ou retour sur ses propres erreurs.
import { Chess } from "chess.js";
import { add, fold, h, plural, svg, swap, wait, type Action, type Child } from "../dom.ts";
import { S, save, tally } from "../store.ts";
import { go } from "../router.ts";
import { ICON } from "../icons.ts";
import { moveSound, sound } from "../sound.ts";
import { choosePuzzle, dailyPuzzle, dailySolved, formatMark, loadPuzzles, scorePuzzle, type Puzzle } from "../puzzles.ts";
import { dueMistakes, SERIES } from "../today.ts";
import { iconOf } from "../sections.ts";
import { LessonTable } from "../components/lesson-table.ts";
import { chapterLink, lower, tool } from "../components/common.ts";
import { PIECE_NAME } from "./scene.ts";
import { PROF } from "../../core/characters.ts";
import { moveAccuracy, negate, winPct } from "../../core/evaluation.ts";
import { replay, type Step } from "../../core/lesson-parse.ts";
import { moveLabel, numbered, prose, san } from "../../core/notation.ts";
import { voiced, written } from "../../core/speech.ts";
import { review, type Card } from "../../core/srs.ts";
import type { Mistake } from "../../core/state.ts";
import { sanLine, whyBad, whyGood, whyReply } from "../../core/teach.ts";
import { parseUci, uciOf } from "../../core/uci.ts";
import { CHAPTERS, chapterNo, type Chapter } from "../../data/tactics.ts";
import { analyst } from "../../engine/stockfish.ts";
import type { Color, Line, Move } from "../../types.ts";

export interface TrainerOptions {
  chapter?: Chapter;
  mistakes?: boolean;
  /** Problème du jour : une seule position. */
  daily?: boolean;
}
/** Exercice en cours : la position où l'élève joue, et la suite attendue. */
interface Exercise {
  start: string;
  side: Color;
  last: Move | null;
  /** Solution en notation UCI, en commençant par le coup de l'élève. */
  line: string[];
  themes: string[];
  puzzle: Puzzle | null;
  mistake: Mistake | null;
}

/** Thèmes qui décrivent la position plutôt que le motif à trouver. */
const GENERAL = new Set(["sacrifice", "opening", "exposedKing", "kingsideAttack", "mateIn2", "mateIn3", "advancedPawn"]);
const PASS_MARK = 14;
const HOUR = 36e5;
const mateIn = (themes: string[]): number => +(themes.find((t) => t.startsWith("mateIn"))?.slice(6) ?? 0);

/** Espérance de gain du camp qui vient de jouer, d'après l'analyse de la position obtenue. */
function winAfter(chess: Chess, lines: Line[] | null): number | null {
  if (chess.isGameOver()) return chess.isCheckmate() ? 100 : 50;
  return lines?.[0] ? winPct(negate(lines[0].score)) : null;
}
async function linesAfter(chess: Chess): Promise<Line[] | null> {
  return chess.isGameOver() ? [] : analyst().get(chess.fen(), "normal");
}

class Trainer {
  private readonly chapter: Chapter | undefined;
  private readonly mistakes: boolean;
  private readonly daily: boolean;
  private readonly lesson: LessonTable;
  private alive = true;
  /** Change à chaque action : une analyse attendue pour un ancien numéro est ignorée. */
  private run = 0;
  private exercise: Exercise | null = null;
  private chess = new Chess();
  private at = 0;
  private hints = 0;
  private failed = false;
  private solved = false;
  private results: boolean[] = [];
  private readonly used: string[] = [];

  constructor(root: HTMLElement, { chapter, mistakes = false, daily = false }: TrainerOptions) {
    this.chapter = chapter;
    this.mistakes = mistakes;
    this.daily = daily;
    this.lesson = new LessonTable(root, {
      teacher: PROF, max: 140, title: mistakes ? "Mes erreurs" : daily ? "Problème du jour" : chapter?.name ?? "Exercices mélangés",
      icon: chapter ? "lessons" : iconOf(mistakes ? "tactique-erreurs" : daily ? "tactique-jour" : "tactique-melange"),
      back: { label: chapter ? `Chapitre ${chapterNo(chapter.id) + 1}` : "Tactique", go: () => go("tactique", chapter?.id) },
    });
    this.lesson.board.onMove = (m) => void this.played(m);
    void this.next();
  }
  destroy(): void {
    this.alive = false;
    this.run++;
    this.lesson.destroy();
  }

  private current(run: number): boolean { return this.alive && run === this.run; }
  private say(text: Child, actions: Action[] = []): void {
    this.lesson.talker.say([text].flat(3).filter((t): t is string => typeof t === "string"), { actions });
  }
  private toPupil(texts: string[]): string[] {
    return texts.filter((t) => !written(t)).map((t) => voiced(t, { speaker: this.foe, actor: "tu" }));
  }
  private ownReply(step: Pick<Step, "before" | "san">): string {
    return voiced(whyReply(step.before, step.san, { pov: this.exercise!.side }), { speaker: this.foe, actor: "je" });
  }
  private get foe(): Color { return this.exercise?.side === "w" ? "b" : "w"; }

  private drawProgress(): void {
    if (this.mistakes) return this.lesson.progress(plural(dueMistakes().length, "position"));
    if (this.daily) return this.lesson.progress(new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long" }));
    const { results } = this;
    this.lesson.progress(`${Math.min(results.length + 1, SERIES)} / ${SERIES}`, Array.from({ length: SERIES }, (_, i) => ({ done: i < results.length, strong: !!results[i] })));
  }

  // ---------- Énoncé ----------
  private readonly next = async (): Promise<void> => {
    const { board, quality, extras, talker } = this.lesson, run = ++this.run;
    this.at = 0;
    this.hints = 0;
    this.failed = this.solved = false;
    this.exercise = null;
    board.arrows([]);
    board.clearBadges();
    quality.clear();
    this.lesson.tools();
    swap(extras);
    this.drawProgress();
    if (this.mistakes) return this.nextMistake();
    if (this.results.length >= SERIES) return this.report();
    const all = await loadPuzzles();
    if (!this.current(run)) return;
    if (!all) return this.say("Les exercices ne sont pas arrivés. Vérifie la connexion, puis réessaie.", [{ label: "Réessayer", primary: true, run: () => void this.next() }]);
    const puzzle = this.daily ? dailyPuzzle(all) : choosePuzzle(all, { theme: this.chapter?.id, example: this.chapter?.ex, exclude: this.used });
    this.used.push(puzzle.id);
    this.chess = new Chess(puzzle.fen);
    board.flip(this.chess.turn() === "w" ? "b" : "w");
    board.set({ fen: puzzle.fen });
    talker.think();
    await wait(550);
    if (!this.current(run)) return;
    const last = this.chess.move(parseUci(puzzle.moves[0]));
    moveSound(last.san);
    this.ready({ last, line: puzzle.moves.slice(1), themes: puzzle.themes, puzzle, mistake: null });
  };
  private nextMistake(): void {
    const [mistake] = dueMistakes();
    if (mistake) {
      this.chess = new Chess(mistake.fen);
      return this.ready({ last: null, line: [mistake.best], themes: [], puzzle: null, mistake });
    }
    this.lesson.board.set({ fen: new Chess().fen() });
    if (S.mistakes.length) this.say("Tout est revu ! Ces positions reviendront plus tard, à intervalles de plus en plus longs.", [{ label: "Retour", primary: true, run: () => go("tactique") }]);
    else this.say("Aucune erreur enregistrée. Joue une partie : je garderai chaque position où tu perds pied.", [{ label: "Jouer une partie", primary: true, run: () => go("jouer") }]);
  }
  private ready(exercise: Omit<Exercise, "start" | "side">): void {
    const side = this.chess.turn(), { mistake, last, themes } = exercise, n = mateIn(themes);
    this.exercise = { ...exercise, start: this.chess.fen(), side };
    this.lesson.board.flip(side);
    this.ask(last);
    if (mistake) return this.say(`Tu te souviens ? Tu avais joué ${san(mistake.played)}. Trouve mieux.`);
    this.say(`Je joue ${san(last!.san)}. ${n ? `Mate-moi en ${plural(n, "coup")}.` : "Trouve le coup qui gagne."}`);
  }
  /** Rend la main à l'élève. */
  private ask(last: Move | null | undefined = this.chess.history({ verbose: true }).at(-1) ?? this.exercise?.last): void {
    const { board } = this.lesson;
    board.arrows([]);
    board.clearBadges();
    board.set({ fen: this.chess.fen(), last, movable: this.chess.turn() });
    this.lesson.tools(tool("bulb", "Indice", () => this.hint(), { text: true }), tool("open", "Correction", () => this.giveUp(), { text: true }));
  }

  // ---------- Aide ----------
  /** Un exercice raté ne compte qu'une fois. */
  private fail(): void {
    if (this.failed) return;
    this.failed = true;
    if (this.exercise?.puzzle) this.score(this.exercise.puzzle, false);
  }
  /** Le problème du jour refait après avoir été résolu ne compte plus. */
  private score(puzzle: Puzzle, ok: boolean): void {
    if (!this.daily || !dailySolved()) scorePuzzle(puzzle, ok);
  }
  /** Indices gradués : nature du coup (gratuit), pièce, coup complet. */
  private hint(): void {
    const { themes, line } = this.exercise!, move = new Chess(this.chess.fen()).move(parseUci(line[this.at])), level = ++this.hints;
    if (level === 1) {
      const chapter = this.chapter ? null : this.motif(themes);
      const nature = [/[+#]/.test(move.san) && "un échec", move.captured && "une prise", move.promotion && "une promotion"].filter(Boolean).join(" et ") || "un coup calme, sans échec ni prise";
      return this.say(`Cherche ${nature}.${chapter ? ` Le motif : ${lower(chapter.name)}.` : ""} Cet indice est gratuit, pas le suivant.`);
    }
    this.fail();
    this.lesson.board.arrows([level === 2 ? [move.from, undefined, "plan"] : [move.from, move.to]]);
    const feminine = move.piece === "q" || move.piece === "r";
    this.say(level === 2 ? `C'est ${PIECE_NAME[move.piece]} en ${move.from}. Où va-t-${feminine ? "elle" : "il"} ?` : `Joue ${san(move.san)}.`);
  }
  private motif(themes: string[]): Chapter | undefined {
    const id = themes.find((t) => !GENERAL.has(t)) ?? themes[0];
    return CHAPTERS.find((c) => c.id === id);
  }
  private giveUp(): void {
    const { line, mistake } = this.exercise!;
    this.run++;
    this.fail();
    this.solved = true;
    this.lesson.board.arrows([]);
    this.lesson.quality.clear();
    while (this.at < line.length) this.chess.move(parseUci(line[this.at++]));
    if (mistake) this.schedule(mistake, false);
    void this.correct();
  }
  /** Fixe la prochaine révision d'une erreur ; manquée, elle revient dans une heure. */
  private schedule(mistake: Mistake, ok: boolean): void {
    Object.assign(mistake, review(mistake as Card, ok));
    if (!ok) mistake.due = Date.now() + HOUR;
    save();
  }

  // ---------- Coups de l'élève ----------
  private async played(move: Move): Promise<void> {
    if (this.solved || !this.exercise) return;
    const run = ++this.run;
    if (uciOf(move) === this.exercise.line[this.at] || move.san.endsWith("#")) return this.good(move, run);
    await this.check(move, run);
  }
  private async good(move: Move, run: number): Promise<void> {
    const { side, line } = this.exercise!, { board, quality, talker } = this.lesson, [why = ""] = this.toPupil(whyGood(move.before, move.san, { pov: side }));
    this.chess.move(move.san);
    this.at++;
    moveSound(move.san);
    board.arrows([]);
    board.clearBadges();
    board.set({ fen: this.chess.fen(), last: move });
    board.badge(move.to, "best");
    quality.raw(100, "best", `${san(move.san)}, le meilleur coup`);
    this.lesson.tools();
    if (this.at >= line.length || move.san.endsWith("#")) return this.finish();
    this.say(`Oui ! ${why}`);
    await talker.spoken(3500);
    await wait(500);
    if (!this.current(run)) return;
    const reply = this.chess.move(parseUci(line[this.at++]));
    this.hints = 0;
    moveSound(reply.san);
    this.ask(reply);
    this.say(`${this.ownReply(reply)} Et maintenant ?`);
  }
  /** Coup différent de la solution : le moteur le vérifie avant que la Reine ne se prononce. */
  private async check(move: Move, run: number): Promise<void> {
    const { themes, side } = this.exercise!, { board, quality, talker } = this.lesson, after = new Chess(move.after);
    moveSound(move.san);
    board.arrows([]);
    board.clearBadges();
    board.set({ fen: move.after, last: move });
    this.lesson.tools();
    talker.think();
    quality.wait();
    const [best, reply] = await Promise.all([analyst().get(move.before, "normal"), linesAfter(after)]);
    if (!this.current(run)) return;
    const win = best?.[0] ? winPct(best[0].score) : null, now = winAfter(after, reply), known = win !== null && now !== null;
    const n = mateIn(themes), mate = reply?.[0]?.score.mate, asGood = n ? mate !== undefined && mate < 0 && -mate < n : known && win - now <= 2;
    const back = (text: string): void => { this.run++; this.ask(); this.say(text); };
    if (known) quality.raw(asGood ? 100 : moveAccuracy(win - now), asGood ? "excellent" : "miss", san(move.san));
    else quality.clear();
    if (asGood) return this.say(`${san(move.san)} est tout aussi bon ! ${n ? "Il mate aussi vite. " : ""}Ce n'est pas une erreur. Cherche l'autre coup.`, [{ label: "L'autre coup", primary: true, run: () => back("À toi.") }]);
    this.fail();
    sound("miss");
    board.badge(move.to, "miss");
    const why = whyBad(move.before, move.san, reply, { pov: side, good: known ? { pct: win, now, name: "le bon coup" } : undefined });
    board.arrows([why.reply ? [why.reply.from, why.reply.to, "threat"] : null]);
    const actions: Action[] = [{ label: "Réessayer", primary: true, run: () => back("La position est revenue. À toi.") }];
    if (why.line.length) actions.push({ label: "Montre-moi", run: () => void this.refute(move, why.line, run) });
    this.say([...this.toPupil(why.text).slice(0, 3).map((t, i) => (i ? t : `Non. ${t}`)), `La règle : ${lower(why.rule[0])}`], actions);
  }
  /** Joue la réfutation sur l'échiquier, coup après coup. */
  private async refute(move: Move, line: string[], run: number): Promise<void> {
    const { board } = this.lesson;
    board.arrows([]);
    board.clearBadges();
    board.set({ fen: move.after, last: move });
    for (const s of replay(move.after, line)) {
      await wait(850);
      if (!this.current(run)) return;
      moveSound(s.san);
      board.set({ fen: s.fen, last: s });
    }
  }
  private finish(): void {
    const { puzzle, mistake } = this.exercise!;
    this.solved = true;
    if (!this.failed) {
      if (puzzle) this.score(puzzle, true);
      sound("great", 0.1);
    }
    if (mistake) this.schedule(mistake, !this.failed);
    if (this.daily && !dailySolved()) tally("daily");
    void this.correct();
  }

  // ---------- Correction ----------
  private async correct(): Promise<void> {
    const { start, side, last, themes, mistake, puzzle } = this.exercise!, run = ++this.run, ok = !this.failed, { board, extras } = this.lesson;
    const sans = this.chess.history().slice(last ? 1 : 0), line = replay(start, sans), chapter = this.chapter ?? this.motif(themes);
    const explain = (s: Step, i: number): string[] => (s.color === side ? this.toPupil(whyGood(s.before, s.san, { pov: side, rest: sans.slice(i + 1) })) : [this.ownReply(s)]);
    const show = (s: Step): void => {
      board.clearBadges();
      board.arrows([]);
      board.set({ fen: s.fen, last: s });
      if (s.color === side) board.badge(s.to, "best", { quiet: true });
    };
    if (!mistake && this.results.length < this.used.length) this.results.push(ok);
    this.drawProgress();
    show(line[line.length - 1]);
    const key = ok ? Math.max(0, line.findLastIndex((s) => s.color === side)) : 0, reason = explain(line[key], key).slice(0, 2).join(" ");
    this.say(ok ? `Bravo ! ${reason}` : [`La réponse : ${numbered([sans[0]], line[0].ply)}. ${reason}`, chapter ? `À retenir : ${lower(prose(chapter.retenir))}` : null]);

    const label = mistake ? "Position suivante" : this.results.length >= SERIES ? "Voir ma note" : "Exercice suivant";
    this.lesson.tools(this.daily ? h("button.primary.big", { onclick: () => go("tactique", "melange") }, "Dix exercices", svg(ICON.next)) : h("button.primary.big", { onclick: () => void this.next() }, label, svg(ICON.next)), mistake ? h("button", { onclick: () => go("analyse", mistake.gid) }, "Revoir la partie") : null);
    const others = h("div"), extra = themes.filter((t) => t !== chapter?.id).map((t) => CHAPTERS.find((c) => c.id === t)?.name).filter((t): t is string => !!t);
    add(extras, fold("Correction coup par coup", correctionList(line, explain, show), others,
      chapter ? h("p.keep", h("b", "À retenir. "), prose(chapter.retenir), this.chapter ? null : [" ", chapterLink(chapter.id), "."]) : null,
      puzzle ? h("p.note", extra.length ? `Autres motifs : ${extra.map(lower).join(", ")}. ` : "", `Niveau ${puzzle.elo}. `, h("a", { href: "https://lichess.org/training/" + puzzle.id, target: "_blank", rel: "noopener" }, "Source Lichess")) : null));
    if (mistake) void this.whyItFailed(mistake, side, run);
    await this.otherReplies(line, side, others, run);
  }
  private async whyItFailed({ fen, played, best }: Mistake, side: Color, run: number): Promise<void> {
    const after = new Chess(fen), tried = after.move(played), good = new Chess(fen).move(parseUci(best));
    const [before, reply] = await Promise.all([analyst().get(fen, "normal"), linesAfter(after)]);
    if (!this.current(run)) return;
    const now = winAfter(after, reply), known = before?.[0] && now !== null ? { pct: winPct(before[0].score), now, name: san(good.san) } : undefined;
    const { text, rule: [rule, chapter] } = whyBad(fen, tried.san, reply, { pov: side, good: known });
    add(this.lesson.extras, fold(`Pourquoi ${san(tried.san)} échouait`, text.map((t) => h("p", t)), h("p.keep", h("b", "À retenir. "), rule, chapter ? [" ", chapterLink(chapter), "."] : null)));
  }
  /** Deux autres défenses, avec la suite qui les punit. */
  private async otherReplies(line: Step[], side: Color, target: HTMLElement, run: number): Promise<void> {
    const found: string[] = [];
    for (const s of line.filter((x) => x.color !== side)) {
      const lines = await analyst().get(s.before, "normal");
      if (!this.current(run)) return;
      for (const { pv } of lines ?? []) {
        const [reply, punish] = sanLine(s.before, pv, 2);
        if (!reply || !punish || reply === s.san || found.length >= 2) continue;
        const [, step] = replay(s.before, [reply, punish]), end = new Chess(step.fen).isCheckmate() ? ", mat" : ` : ${lower(whyGood(step.before, step.san, { pov: side })[0] ?? "")}`;
        found.push(`${numbered([reply], s.ply)} est suivi de ${san(punish)}${end}`.replace(/[.]?$/, "."));
      }
    }
    if (found.length) add(target, [h("h3", "Et si l'adversaire répond autrement ?"), found.map((t) => h("p", t))]);
  }

  // ---------- Note ----------
  private report(): void {
    const { chapter, results } = this, mark = (20 * results.filter(Boolean).length) / SERIES, passed = mark >= PASS_MARK, following = chapter && CHAPTERS[chapterNo(chapter.id) + 1];
    this.lesson.progress("", results.map((r) => ({ done: true, strong: r })));
    this.lesson.board.set({ fen: this.chess.fen() });
    add(this.lesson.extras, h("ol.marks", results.map((r, i) => h("li", { "aria-label": `Exercice ${i + 1} : ${r ? "réussi" : "à revoir"}` }, h("small", String(i + 1)), h("b", r ? "2" : "0")))));
    const actions: Action[] = [{ label: "Nouveau contrôle", primary: !passed, run: () => { this.results = []; void this.next(); } }];
    if (following && passed) actions.push({ label: `Chapitre ${chapterNo(following.id) + 1}`, primary: true, run: () => go("tactique", following.id) });
    else if (chapter && mark < 10) actions.push({ label: "Revoir l'exemple", run: () => go("tactique", chapter.id) });
    else actions.push({ label: "Retour", run: () => go("tactique") });
    this.say([`${formatMark(mark)} sur 20. ${passed ? "Le motif est acquis !" : mark >= 10 ? "La moitié est acquise. Un autre contrôle demain." : "On reprend l'exemple, puis on recommence."}`, `Ton niveau tactique : ${S.puzzleElo}.`], actions);
  }
}

/** Liste des coups expliqués ; toucher une ligne affiche sa position. */
function correctionList(line: Step[], explain: (s: Step, i: number) => string[], show: (s: Step) => void): HTMLElement {
  const buttons = line.map((s, i) => h("button", { onclick: () => pick(i) }, h("b", moveLabel(s.ply, s.san)), h("span", explain(s, i).join(" "))));
  const mark = (i: number): void => buttons.forEach((b, k) => b.classList.toggle("on", k === i));
  const pick = (i: number): void => { mark(i); show(line[i]); };
  mark(line.length - 1);
  return h("ol.correction", buttons.map((b) => h("li", b)));
}

export function openTrainer(root: HTMLElement, options: TrainerOptions): () => void {
  const trainer = new Trainer(root, options);
  return () => trainer.destroy();
}
