// Page « Bilan » : résumé de la partie, puis revue coup par coup.
import { Chess } from "chess.js";
import { copy, download, h, isTyping, svg, swap, toast, wait, type Action } from "../dom.ts";
import { S } from "../store.ts";
import { go } from "../router.ts";
import { ICON } from "../icons.ts";
import { badgeSvg } from "../badges.ts";
import { portrait } from "../avatars.ts";
import { moveSound, sound } from "../sound.ts";
import { Talker } from "../talker.ts";
import { accuracyOf, saveAnalysis, sidesOf, titleOf, type Side } from "../games.ts";
import { iconOf } from "../sections.ts";
import { MoveList } from "../components/move-list.ts";
import { PlayerBar } from "../components/player-bar.ts";
import { Table } from "../components/table.ts";
import { winGraph } from "../components/charts.ts";
import { percent, tool } from "../components/common.ts";
import { contentOf, type GameRecord } from "../../core/archive.ts";
import { characterById, PROF } from "../../core/characters.ts";
import { CLASSES, isError } from "../../core/classify.ts";
import { weak } from "../../core/coach.ts";
import { negate } from "../../core/evaluation.ts";
import { moveLabel, san } from "../../core/notation.ts";
import { tell } from "../../core/tell.ts";
import { parseUci } from "../../core/uci.ts";
import { Track } from "../../engine/track.ts";
import type { Color, Kind, Verdict } from "../../types.ts";

const KINDS = Object.keys(CLASSES) as Kind[];
/** Coups marqués sur la courbe. */
const isKey = (k: Kind | undefined): k is Kind => !!k && (isError(k) || k === "brilliant" || k === "great");

class ReviewPage {
  private readonly game: GameRecord;
  private readonly me: Color;
  private readonly them: Color;
  private readonly sides: Record<Color, Side>;
  private readonly track: Track;
  private readonly clocks: (number | null)[];
  private readonly table: Table;
  private readonly bars: Record<Color, PlayerBar>;
  /** L'adversaire commente ; pour une partie importée, la Reine rouge. */
  private readonly speaker: Color | null;
  private readonly talker: Talker;
  private readonly moves = new MoveList((ply) => this.goTo(ply));
  private readonly opening = h("p.opening");
  private readonly report = h("div.report");
  private readonly progress: HTMLProgressElement;
  private readonly graph: { el: HTMLElement; update: (ply: number) => void };
  private readonly values: (number | null)[];
  private kinds: (Kind | undefined)[];
  private at = 0;
  private alive = true;
  /** Change à chaque déplacement : une variante en cours d'affichage s'arrête. */
  private run = 0;
  private stepping = false;

  constructor(root: HTMLElement, game: GameRecord) {
    const { moves, start, clocks } = contentOf(game), foe = game.color && game.opp ? characterById(game.opp) : undefined;
    this.game = game;
    this.me = game.color ?? "w";
    this.them = this.me === "w" ? "b" : "w";
    this.sides = sidesOf(game);
    this.clocks = clocks;
    this.track = Track.from(moves, S.settings.level, start);
    this.track.losses = game.l ?? [];
    this.kinds = game.k?.length === moves.length ? [...game.k] : [];
    this.values = game.w?.length === moves.length + 1 ? [...game.w] : Array<number | null>(moves.length + 1).fill(null);
    this.bars = { w: new PlayerBar(this.sides.w), b: new PlayerBar(this.sides.b) };
    this.speaker = foe ? this.them : null;
    this.talker = new Talker(foe?.id ?? PROF.id, { max: 150 });
    this.progress = h("progress", { max: moves.length, value: 0, "aria-label": "Analyse en cours" });
    this.graph = winGraph({
      values: this.values, onPick: (ply) => this.goTo(ply),
      marks: () => this.kinds.flatMap((k, i) => (isKey(k) ? [{ ply: i + 1, color: CLASSES[k].color }] : [])),
      label: (ply) => (ply ? moveLabel(ply - 1, this.track.moves[ply - 1].san) : "Départ"),
    });
    this.table = new Table(root, {
      kind: "review", title: "Bilan de la partie", icon: iconOf("parties"), back: { label: "Parties", go: () => go("parties") },
      top: this.bars[this.them], bottom: this.bars[this.me], orientation: this.me, evaluation: true, quality: true,
    });
    addEventListener("keydown", this.onKey);
    this.showReport();
    void this.analyse();
  }
  destroy(): void {
    this.alive = false;
    this.run++;
    removeEventListener("keydown", this.onKey);
    this.talker.stop();
    this.table.destroy();
  }
  private get length(): number { return this.track.ply; }
  private get analysed(): boolean { return this.game.k?.length === this.length; }

  private readonly onKey = (e: KeyboardEvent): void => {
    const target = { ArrowLeft: this.at - 1, ArrowRight: this.at + 1, Home: 0, End: this.length }[e.key];
    if (target === undefined || isTyping(e)) return;
    e.preventDefault();
    this.goTo(target);
  };

  // ---------- Bilan ----------
  private showReport(): void {
    this.stepping = false;
    this.draw(this.length);
    this.showResult();
    swap(this.table.body, this.talker.el, this.report);
    swap(this.table.foot, h("button.primary.big", { onclick: () => this.goTo(0) }, "Revoir les coups", svg(ICON.next)));
    this.drawReport();
    this.talker.say(this.analysed ? this.summary() : "J'analyse chaque coup. Tu peux déjà commencer la revue.");
  }
  /** Sur la position finale, la barre d'évaluation indique le résultat. */
  private showResult(): void {
    const white = { "1-0": 1, "0-1": 0, "1/2-1/2": 0.5 }[contentOf(this.game).tags.Result ?? ""];
    if (white !== undefined) this.table.evalBar.final(white);
  }
  /** Une phrase : ce qui a décidé la partie. */
  private summary(): string {
    const { me, game } = this, worst = this.turningPoints()[0], mine = accuracyOf(game, me), errors = this.countOf(me, "blunder") + this.countOf(me, "mistake");
    if (!game.color) return "Avance avec les flèches, ou touche un creux de la courbe.";
    const start = mine === null ? "Partie analysée." : mine >= 90 ? "Très propre." : mine >= 75 ? "Du bon travail, avec quelques trous." : "Beaucoup de points laissés en route.";
    return worst === undefined ? `${start} Aucune erreur de ta part.` : `${start} ${errors > 1 ? "Le tournant" : "Le moment clé"} : ${moveLabel(worst, this.track.moves[worst].san)}.`;
  }
  private countOf(color: Color, kind: Kind): number {
    return this.kinds.filter((k, i) => k === kind && this.track.moves[i].color === color).length;
  }
  /** Erreurs du joueur, de la plus coûteuse à la moins coûteuse. */
  private turningPoints(): number[] {
    const losses = this.game.l ?? [];
    return this.kinds.flatMap((k, i) => (isError(k) && this.track.moves[i].color === this.me ? [i] : [])).sort((a, b) => losses[b] - losses[a]).slice(0, 3);
  }
  private drawReport(): void {
    const { me, them, sides, game } = this, points = this.turningPoints(), done = this.analysed;
    const player = (color: Color): HTMLElement => h("th", portrait(sides[color].id), h("span", sides[color].name));
    swap(this.report,
      done ? null : h("div.progress", h("span", "Analyse"), this.progress), this.graph.el,
      done ? h("table.counts",
        h("thead", h("tr", h("td", game.color ? titleOf(game) : ""), player(me), h("td"), player(them))),
        h("tbody",
          h("tr.accuracy", h("th", "Précision"), h("td", h("b", percent(accuracyOf(game, me)))), h("td"), h("td", h("b", percent(accuracyOf(game, them))))),
          KINDS.map((kind) => h("tr", h("th", CLASSES[kind].plural), h("td", String(this.countOf(me, kind))), h("td", { html: badgeSvg(kind) }), h("td", String(this.countOf(them, kind))))))) : null,
      points.length && game.color ? h("section.sect", h("h2", "Tes coups décisifs"), h("ul.key-moves", points.map((i) => h("li", h("button", { onclick: () => this.goTo(i + 1) }, h("span.mark", { html: badgeSvg(this.kinds[i]!) }), h("b", moveLabel(i, this.track.moves[i].san)), h("small", CLASSES[this.kinds[i]!].label.toLowerCase())))))) : null,
      h("div.row", points.length && game.color ? h("button", { onclick: () => go("tactique", "erreurs") }, "Retravailler mes erreurs") : null,
        h("button", { onclick: () => void copy(game.pgn, "PGN", "PGN copié.") }, "Copier le PGN"), h("button", { onclick: () => download(`ginette-${game.id}.pgn`, game.pgn) }, "Enregistrer")));
  }

  // ---------- Revue ----------
  private showSteps(): void {
    this.stepping = true;
    swap(this.table.body, this.talker.el, h("div.score-sheet", this.opening, this.moves.el), this.graph.el);
    swap(this.table.foot,
      tool("chart", "Bilan", () => this.showReport()), tool("first", "Début", () => this.goTo(0)), tool("prev", "Coup précédent", () => this.goTo(this.at - 1)),
      h("button.primary.big", { onclick: () => this.goTo(this.at + 1) }, "Suivant"), tool("last", "Fin", () => this.goTo(this.length)), tool("flip", "Tourner l'échiquier", () => this.table.flip()));
  }
  private goTo(ply: number): void {
    const to = Math.max(0, Math.min(this.length, ply));
    if (!this.stepping) this.showSteps();
    if (to === this.at + 1) moveSound(this.track.moves[to - 1].san);
    this.draw(to);
    if (!to) return void this.talker.say("Position de départ. Avance avec les flèches, ou touche un creux de la courbe.");
    const v = this.track.verdicts[to - 1];
    if (v) return this.comment(v);
    this.talker.think();
    // Partie déjà analysée : seul le coup affiché est recalculé, pour son explication.
    if (this.analysed) void this.track.verdict(to - 1, true).then((late) => { if (late && this.alive && this.stepping && this.at === to) { this.draw(to); this.comment(late); } });
  }
  private draw(ply: number): void {
    const { track, table, bars } = this, last = track.moves[ply - 1], v = track.verdicts[ply - 1], kind = this.kinds[ply - 1];
    this.run++;
    this.at = ply;
    table.board.set({ fen: track.fens[ply], last });
    table.board.clearBadges();
    if (last && kind) table.board.badge(last.to, kind, { quiet: !v });
    const best = v?.best && weak(v.kind) ? parseUci(v.best.uci) : null;
    table.board.arrows([best && [best.from, best.to]]);
    if (v) table.quality.set(v);
    else if (ply) table.quality.wait();
    else table.quality.clear();
    if (v) table.evalBar.set(v.color === "w" ? v.score : negate(v.score));
    else if (!ply) table.evalBar.set({ cp: 20 });
    for (const color of ["w", "b"] as const) {
      bars[color].captured(track.fens[ply], color);
      bars[color].time(this.clockAt(ply, color));
    }
    this.moves.render({ moves: track.moves, kinds: this.kinds, current: ply });
    this.graph.update(ply);
    void track.opening(ply).then((name) => { if (this.alive) this.opening.textContent = name?.[1] ?? "Position de départ"; });
  }
  /** Temps restant d'un camp après `ply` demi-coups, si la partie avait une pendule. */
  private clockAt(ply: number, color: Color): number | null {
    for (let i = ply - 1; i >= 0; i--) if (this.track.moves[i].color === color && this.clocks[i] != null) return this.clocks[i];
    return null;
  }
  private comment(v: Verdict): void {
    if (v.kind === "brilliant" || v.kind === "blunder") sound(v.kind, 0.1);
    const { pages } = tell(v, { pov: this.game.color, speaker: this.speaker, full: weak(v.kind) });
    const actions: Action[] = v.best && weak(v.kind) ? [{ label: "Montre-moi", run: () => void this.showLine(v) }] : [];
    this.talker.say(pages, { actions, mood: v.kind === "blunder" ? "shout" : "" });
  }
  /** Joue le meilleur coup et sa suite, puis laisse la position affichée. */
  private async showLine(v: Verdict): Promise<void> {
    const { board } = this.table, run = ++this.run, chess = new Chess(v.fenBefore);
    board.clearBadges();
    board.arrows([]);
    board.set({ fen: v.fenBefore });
    for (const uci of v.pv.slice(0, 6)) {
      await wait(750);
      if (!this.alive || run !== this.run) return;
      const move = chess.move(parseUci(uci));
      moveSound(move.san);
      board.set({ fen: chess.fen(), last: move });
    }
    toast(`Fin de la variante. ${san(v.san)} : touche « Suivant » pour revenir à la partie.`);
  }

  // ---------- Analyse ----------
  private async analyse(): Promise<void> {
    const { track, values, game } = this, complete = this.analysed && values.every((v) => v !== null);
    if (complete) return;
    for (let i = 0; i < this.length; i++) {
      const v = await track.verdict(i);
      if (!this.alive) return;
      if (!v) continue;
      this.kinds[i] = v.kind;
      values[i + 1] = track.whiteWin(i + 1);
      if (i === 0) values[0] = track.whiteWin(0);
      this.progress.value = i + 1;
      if (this.stepping && this.at === i + 1) this.goTo(this.at);
      else if (i % 3 === 0) this.graph.update(this.at);
    }
    saveAnalysis(game, track);
    if (this.stepping) return this.draw(this.at);
    this.draw(this.length);
    this.showResult();
    this.drawReport();
    this.talker.say(this.summary());
  }
}

export function reviewPage(root: HTMLElement, id: string | null): (() => void) | null {
  const game = S.games.find((g) => g.id === id);
  if (!game) {
    go("parties");
    return null;
  }
  const page = new ReviewPage(root, game);
  return () => page.destroy();
}
