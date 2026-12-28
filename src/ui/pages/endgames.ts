// Section « Finales » : démonstration avec Humpty Dumpty, puis même position contre Stockfish.
import { add, fold, h, plural, swap, wait, type Action } from "../dom.ts";
import { S, save, tally } from "../store.ts";
import { go } from "../router.ts";
import { guideHead } from "../guide.ts";
import { moveSound, sound } from "../sound.ts";
import { ENDGAME_ORDER, nextEndgame } from "../today.ts";
import { iconOf } from "../sections.ts";
import { bullets, cards, lower, section, steps, tool, type Card } from "../components/common.ts";
import { LessonTable } from "../components/lesson-table.ts";
import { openScene, spoken } from "./scene.ts";
import { characterById } from "../../core/characters.ts";
import { winPct } from "../../core/evaluation.ts";
import { parseLine } from "../../core/lesson-parse.ts";
import { san } from "../../core/notation.ts";
import { voiced, written } from "../../core/speech.ts";
import { endgameWhy, purpose } from "../../core/teach.ts";
import { parseUci } from "../../core/uci.ts";
import { ENDGAMES, type Endgame } from "../../data/endgames.ts";
import { ENDGAME_LESSONS } from "../../data/endgame-lessons.ts";
import { Track } from "../../engine/track.ts";
import type { Color, Kind, Move } from "../../types.ts";

const TEACHER = characterById("ravi")!;
const LEVELS = [[1, "Finales essentielles"], [2, "Finales utiles"], [3, "Finales avancées"]] as const;
const EXERCISE = "-exercice";

export function endgamesPage(root: HTMLElement, param: string | null): () => void {
  const exercise = !!param?.endsWith(EXERCISE), id = exercise ? param!.slice(0, -EXERCISE.length) : param, endgame = ENDGAMES.find((g) => g.id === id);
  if (!endgame) return index(root);
  if (!exercise) return lesson(root, endgame);
  const page = new Exercise(root, endgame);
  return () => page.destroy();
}

function index(root: HTMLElement): () => void {
  const next = nextEndgame(), done = ENDGAME_ORDER.filter((g) => S.endgames[g.id]), again = done.sort((a, b) => S.endgames[a.id] - S.endgames[b.id])[0], guide = guideHead("finales");
  const card = (g: Endgame): Card => ({ title: g.name, icon: iconOf("finales-" + g.id), sub: g.goal === "win" ? "gagner" : "tenir la nulle", fen: g.fen, side: g.side, done: !!S.endgames[g.id], go: () => go("finales", g.id) });
  add(root, [guide.el,
    cards([
      { ...card(next), sub: done.length ? "Finale suivante" : "La première à savoir" },
      again && again !== next && { ...card(again), sub: "Refaire l'exercice contre Stockfish", go: () => go("finales", again.id + EXERCISE) },
    ]),
    LEVELS.map(([level, name]) => section(name, cards(ENDGAME_ORDER.filter((g) => g.level === level).map(card)))),
    fold("Méthode : pourquoi étudier les finales",
      bullets(["Tu sais à l'avance si un échange de pièces mène à une position gagnée, nulle ou perdue.", "Avec peu de pièces, chaque coup compte : une seule imprécision transforme un gain en nulle.", "Le roi devient une pièce active : c'est une façon de jouer différente du milieu de partie."]),
      steps(["Joue la démonstration avec Humpty Dumpty.", "Fais l'exercice : même position, contre Stockfish, qui joue les meilleurs coups.", "Refais-le jusqu'à réussir sans indice, dans le nombre de coups indiqué."]))]);
  return guide.destroy;
}

/** Raisons propres aux finales d'abord ; les effets généraux complètent quand elles manquent. */
function reasons(fen: string, move: string, pov: Color): string[] {
  const specific = endgameWhy(fen, move, { pov }), general = purpose(fen, move, { pov }), key = general.filter((t) => /échec|Prend|Attaque|abri|interpose/i.test(t));
  return [...specific, ...(specific.length || key.length ? key : general)].filter((t) => !written(t)).slice(0, 3);
}
const notes = (g: Endgame): HTMLElement[] => {
  const { pieges, why } = ENDGAME_LESSONS[g.id];
  return [fold("Méthode", steps(g.text)), fold("Erreurs fréquentes", bullets(pieges)), fold("À quoi ça sert", h("p", why))];
};

function lesson(root: HTMLElement, g: Endgame): () => void {
  const { demo, retenir } = ENDGAME_LESSONS[g.id], train = (): void => go("finales", g.id + EXERCISE);
  return openScene(root, {
    teacher: TEACHER, back: { label: "Finales", go: () => go("finales") }, title: g.name, icon: iconOf("finales-" + g.id), fen: g.fen, side: g.side, steps: parseLine(demo, g.fen), guided: true,
    intro: [`Tu as les ${g.side === "w" ? "Blancs" : "Noirs"}. ${g.goal === "win" ? "Cette position se gagne toujours." : "Cette position est nulle, si tu joues juste."} Suis les flèches.`],
    say: (s) => s.comment || (s.color === g.side ? spoken(reasons(s.before, s.san, g.side).slice(0, 1), s, g.side) : ""),
    outro: [`À retenir : ${lower(retenir)}`, "À toi, sans flèches. Stockfish joue contre toi."],
    next: () => [{ label: "Faire l'exercice", primary: true, run: train }],
    extras: [h("button.wide-button", { onclick: train }, "Passer à l'exercice"), ...notes(g)],
  });
}

class Exercise {
  private readonly g: Endgame;
  private readonly foe: Color;
  private readonly lesson: LessonTable;
  private track: Track;
  private alive = true;
  private over = false;
  private helped = false;
  private run = 0;
  private count = 0;

  constructor(root: HTMLElement, g: Endgame) {
    this.g = g;
    this.foe = g.side === "w" ? "b" : "w";
    this.track = new Track("normal", g.fen);
    this.lesson = new LessonTable(root, { teacher: TEACHER, back: { label: "Leçon", go: () => go("finales", g.id) }, title: g.name, icon: iconOf("finales-" + g.id), side: g.side });
    this.lesson.board.onMove = (m) => void this.play(m);
    swap(this.lesson.extras, notes(g));
    this.start();
  }
  destroy(): void {
    this.alive = false;
    this.run++;
    this.lesson.destroy();
  }
  private current(run: number): boolean { return this.alive && run === this.run; }
  private say(text: (string | null)[], actions: Action[] = [], loud = false): void { this.lesson.talker.say(text, { actions, mood: loud ? "shout" : "" }); }
  private because(fen: string, move: string): string[] { return reasons(fen, move, this.g.side).map((t) => voiced(t, { speaker: this.foe, actor: "tu" })); }

  private readonly start = (): void => {
    const { g } = this;
    this.track = new Track("normal", g.fen);
    this.helped = false;
    this.count = 0;
    this.reset();
    void this.track.lines(0);
    this.say([g.goal === "win" ? `Gagne en ${plural(g.max, "coup")} environ. Stockfish se défend.` : `Tiens la nulle pendant ${plural(g.max, "coup")}. Je t'arrête si elle s'échappe.`]);
  };
  private takeBack(plies: number): void {
    if (!this.track.ply) return;
    this.track.pop(plies);
    this.count = Math.max(0, this.count - 1);
    this.reset();
    this.say(["La position est revenue. À toi."]);
  }
  private reset(): void {
    this.run++;
    this.over = false;
    this.lesson.board.clearBadges();
    this.lesson.board.arrows([]);
    this.lesson.quality.clear();
    this.draw();
  }
  private draw(): void {
    const { track, g } = this;
    this.lesson.board.set({ fen: track.chess.fen(), last: track.last, movable: !this.over && track.turn === g.side ? g.side : null });
    this.lesson.progress(`Coup ${this.count}${g.goal === "win" ? "" : ` / ${g.max}`}`);
    this.lesson.tools(tool("undo", "Reprendre", () => this.takeBack(track.turn === g.side ? 2 : 1), { text: true }), tool("bulb", "Indice", () => void this.hint(), { text: true }), tool("first", "Recommencer", this.start, { text: true }));
  }
  private async hint(): Promise<void> {
    const { track, run } = this, fen = track.chess.fen(), lines = await track.lines(track.ply);
    if (!lines?.length || this.over || !this.current(run) || track.turn !== this.g.side) return;
    const move = Track.from([], "normal", fen).push(parseUci(lines[0].uci));
    this.helped = true;
    this.lesson.board.arrows([[move.from, move.to]]);
    this.say([`Joue ${san(move.san)}. ${this.because(fen, move.san)[0] ?? ""}`]);
  }

  private async play(move: Move): Promise<void> {
    const { track, g } = this, { board, quality } = this.lesson, run = ++this.run;
    board.clearBadges();
    board.arrows([]);
    track.push(move.san);
    moveSound(move.san);
    this.count++;
    this.draw();
    if (track.chess.isCheckmate()) return this.end(true, "Échec et mat.");
    if (track.chess.isGameOver()) return this.end(g.goal === "draw", track.chess.isStalemate() ? "Pat : l'adversaire n'a aucun coup légal et n'est pas en échec. La partie est nulle." : "Partie nulle.");
    quality.wait();
    const v = await track.verdict(track.ply - 1);
    if (!v || !this.current(run)) return;
    // Une nulle théorique est évaluée près de 0 ; les mats élémentaires valent au moins +2, même à faible profondeur.
    const limit = g.goal === "win" ? 60 : 25, lost = winPct(v.score) < limit && v.winBefore >= limit;
    const kind: Kind = lost ? "blunder" : v.loss > 5 ? v.kind : v.isBest ? "best" : "good", why = this.because(move.before, move.san)[0];
    board.badge(v.to, kind);
    if (lost) return this.dropped(move, v.best?.san ?? null);
    if (kind === "best") quality.raw(100, "best", `${san(move.san)}, le meilleur coup`);
    else quality.set(v, san(move.san));
    if (v.loss > 5 && v.best) this.say([`Ça tient, mais ${san(v.best.san)} allait plus vite.`]);
    else if (why) this.say([why]);
    else this.lesson.talker.hush();
    if (g.goal === "draw" && this.count >= g.max) return this.end(true, "La nulle est tenue.");
    await this.reply(run);
  }
  /** Le coup a changé le résultat de la position. */
  private dropped(move: Move, best: string | null): void {
    const { g } = this;
    this.lesson.quality.raw(0, "blunder", `${san(move.san)}, le résultat change`);
    sound("blunder", 0.1);
    this.over = true;
    this.draw();
    this.say([
      g.goal === "win" ? "Aïe ! Le gain vient de tomber du mur. Maintenant, c'est nulle." : "Aïe ! La nulle est tombée du mur. Maintenant, c'est perdu.",
      best ? `Il fallait jouer ${san(best)}. ${this.because(move.before, best).slice(0, 2).join(" ")}` : null,
      `À retenir : ${lower(ENDGAME_LESSONS[g.id].retenir)}`,
    ], [{ label: "Reprendre ce coup", primary: true, run: () => this.takeBack(1) }], true);
  }
  private async reply(run: number): Promise<void> {
    const { track, g } = this, lines = await track.lines(track.ply);
    if (!lines?.length || !this.current(run)) return;
    await wait(350);
    if (!this.current(run)) return;
    moveSound(track.push(parseUci(lines[0].uci)).san);
    this.draw();
    if (track.chess.isCheckmate()) this.end(false, "Stockfish mate.");
    else if (track.chess.isGameOver()) this.end(g.goal === "draw", "Partie nulle.");
  }
  private end(ok: boolean, why: string): void {
    const { g, count } = this, alone = ok && !this.helped, next = ENDGAME_ORDER[ENDGAME_ORDER.indexOf(g) + 1];
    this.over = true;
    this.draw();
    sound(ok ? "win" : "lose", 0.3);
    if (alone) {
      S.endgames[g.id] = (S.endgames[g.id] ?? 0) + 1;
      save();
      tally("endgames");
    }
    const actions: Action[] = [{ label: "Recommencer", primary: !alone, run: this.start }];
    if (alone && next) actions.unshift({ label: next.name, primary: true, run: () => go("finales", next.id) });
    this.say([
      `${why} ${plural(count, "coup")}${g.goal === "win" && ok && count > g.max ? `, contre ${g.max} environ avec la méthode.` : "."}`,
      ok && this.helped ? "Tu as pris un indice. Refais-la sans aide pour la valider." : null,
      ok ? null : `À retenir : ${lower(ENDGAME_LESSONS[g.id].retenir)}`,
    ], actions);
  }
}
