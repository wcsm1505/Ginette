// Page « Partie » : le joueur contre un personnage, avec pendule, notes des coups, indice, reprise, nulle et abandon.
import { Chess } from "chess.js";
import { dialog, h, isTyping, svg, swap, wait, type Action } from "../dom.ts";
import { S, save, tally } from "../store.ts";
import { go } from "../router.ts";
import { ICON } from "../icons.ts";
import { moveSound, sound } from "../sound.ts";
import { badgeSvg } from "../badges.ts";
import { Talker, type Mood } from "../talker.ts";
import { addGame, newId, saveAnalysis } from "../games.ts";
import { MENU } from "../menu-icons.ts";
import { iconOf, MODES } from "../sections.ts";
import { startGame } from "./setup.ts";
import { MoveList } from "../components/move-list.ts";
import { PlayerBar } from "../components/player-bar.ts";
import { Table } from "../components/table.ts";
import { percent, tool } from "../components/common.ts";
import { toRecord, type GameRecord } from "../../core/archive.ts";
import { Banter, type Remark } from "../../core/banter.ts";
import { characterById } from "../../core/characters.ts";
import { isError } from "../../core/classify.ts";
import { weak } from "../../core/coach.ts";
import { Clock, controlById } from "../../core/clock.ts";
import { update } from "../../core/elo.ts";
import { eloOf } from "../../core/levels.ts";
import { inline } from "../../core/names.ts";
import { moveLabel, san } from "../../core/notation.ts";
import { acceptsDraw, boardOutcome, timeOutcome, type Outcome } from "../../core/outcome.ts";
import { thinkTime } from "../../core/pacing.ts";
import { voiced } from "../../core/speech.ts";
import type { CurrentGame } from "../../core/state.ts";
import { purpose, sanLine } from "../../core/teach.ts";
import { tell } from "../../core/tell.ts";
import { parseUci } from "../../core/uci.ts";
import { LINES } from "../../data/lines.ts";
import { chooseMove, cancelOpponent, warm } from "../../engine/opponent.ts";
import { Track, whiteScore } from "../../engine/track.ts";
import type { Character, Color, Kind, Move, Verdict } from "../../types.ts";

/** Une partie plus courte, ou jouée avec de l'aide, ne change pas l'Elo. */
const MIN_RATED_PLIES = 6;
/** Temps maximal laissé à l'analyse avant que le personnage réponde, en ms. */
const VERDICT_WAIT = 4000;

/** Coups comptés dans la carte de fin, du plus remarquable au plus courant, au singulier et au pluriel. */
const GOOD: Kind[] = ["brilliant", "great", "best", "excellent", "good", "book"], BAD: Kind[] = ["blunder", "miss", "mistake"];
const COUNTED: Record<Kind, [one: string, many: string]> = {
  brilliant: ["coup brillant", "coups brillants"], great: ["très bon coup", "très bons coups"], best: ["meilleur coup", "meilleurs coups"],
  excellent: ["excellent coup", "excellents coups"], good: ["bon coup", "bons coups"], book: ["coup théorique", "coups théoriques"], forced: ["coup forcé", "coups forcés"],
  inaccuracy: ["imprécision", "imprécisions"], mistake: ["erreur", "erreurs"], miss: ["occasion manquée", "occasions manquées"], blunder: ["gaffe", "gaffes"],
};

class GamePage {
  private readonly game: CurrentGame;
  private readonly foe: Character;
  private readonly me: Color;
  private readonly them: Color;
  private readonly track: Track;
  private readonly clock: Clock | null;
  private readonly banter: Banter;
  private readonly table: Table;
  private readonly top: PlayerBar;
  private readonly bottom: PlayerBar;
  private readonly talker: Talker;
  /** Bulle de la carte de fin de partie. */
  private readonly closing: Talker;
  private lastWords = "";
  private readonly moves = new MoveList((ply) => this.browse(ply));
  private readonly opening = h("p.opening");
  private readonly ticker: number;

  private alive = true;
  private over = false;
  /** Arrêt après une gaffe, en partie guidée. */
  private paused = false;
  /** Demi-coup consulté, ou null pour la position en cours. */
  private view: number | null = null;
  /** Change à chaque coup : une réponse attendue pour un ancien numéro est ignorée. */
  private run = 0;
  /** Change à chaque démonstration sur l'échiquier. */
  private demo = 0;
  private drawAsked = -Infinity;

  constructor(root: HTMLElement, game: CurrentGame, foe: Character) {
    this.game = game;
    this.foe = foe;
    this.me = game.color;
    this.them = game.color === "w" ? "b" : "w";
    this.track = Track.from(game.moves, S.settings.level);
    this.banter = new Banter(LINES[foe.id], this.me);
    const control = controlById(game.control);
    this.clock = control.base ? new Clock(control, game.clocks) : null;
    this.top = new PlayerBar({ id: foe.id, name: foe.name, elo: eloOf(foe.id) });
    this.bottom = new PlayerBar({ id: "me", name: "Toi", elo: S.elo });
    this.talker = new Talker(foe.id, { max: 125 });
    this.closing = new Talker(foe.id);
    this.table = new Table(root, {
      kind: "game", title: MODES[game.mode].label, icon: MODES[game.mode].icon, back: { label: "Jouer", go: () => go("jouer") },
      top: this.top, bottom: this.bottom, evaluation: game.mode === "guide", quality: this.live,
      orientation: this.me, onMove: (m) => this.play(m),
    });
    this.table.info.textContent = control.base ? control.label : "";
    this.table.body.append(this.talker.el, h("div.score-sheet", this.opening, this.moves.el, this.navigation()));
    this.drawTools();
    addEventListener("keydown", this.onKey);
    this.ticker = window.setInterval(() => this.tick(), 100);
    warm(foe);
    this.open();
  }

  destroy(): void {
    this.alive = false;
    this.run++;
    clearInterval(this.ticker);
    removeEventListener("keydown", this.onKey);
    cancelOpponent();
    this.talker.stop();
    this.closing.stop();
    this.table.destroy();
  }

  // ---------- État ----------
  private get live(): boolean { return this.game.mode !== "defi"; }
  private get myTurn(): boolean { return this.track.turn === this.me; }
  private get ply(): number { return this.track.ply; }
  /** Vrai tant que rien n'a changé depuis l'étape `run`. */
  private current(run: number): boolean { return this.alive && run === this.run; }

  private persist(): void {
    this.game.moves = this.track.sans;
    this.game.clocks = this.clock?.save();
    S.current = this.over ? null : this.game;
    save();
  }

  private open(): void {
    this.draw();
    if (this.ply) {
      this.clock?.start(this.track.turn, Date.now());
      this.talker.say(this.myTurn ? "Te revoilà. C'est à toi de jouer." : "Te revoilà. C'est à moi.");
      void this.restoreVerdicts();
    } else {
      this.talker.say(`${LINES[this.foe.id].hello} ${this.me === "w" ? "À toi de commencer." : "Je commence."}`);
    }
    void this.nextTurn();
  }
  private async restoreVerdicts(): Promise<void> {
    if (!this.live) return;
    for (let i = 0; i < this.ply && this.alive; i++) await this.track.verdict(i);
    if (this.alive && this.view === null) { this.draw(); this.showLastBadge(); }
  }

  // ---------- Affichage ----------
  private draw(): void {
    const { track, table } = this, shown = this.view ?? this.ply;
    const canMove = !this.over && !this.paused && this.view === null && this.myTurn;
    table.board.set({ fen: track.fens[shown], last: track.moves[shown - 1], movable: canMove ? this.me : null });
    this.top.captured(track.fens[shown], this.them);
    this.bottom.captured(track.fens[shown], this.me);
    this.moves.render({ moves: track.moves, current: shown, kinds: this.live || this.over ? track.verdicts.map((v) => v?.kind) : [] });
    this.drawQuality(shown);
    void track.opening(shown).then((name) => { if (this.alive) this.opening.textContent = name?.[1] ?? "Position de départ"; });
  }
  /** Qualité du coup consulté, ou du dernier coup du joueur. */
  private drawQuality(shown: number): void {
    const { track, table } = this;
    let i = shown - 1;
    if (this.view === null) while (i >= 0 && track.moves[i].color !== this.me) i--;
    if (i >= 0 && !track.verdicts[i]) table.quality.wait();
    else table.quality.set(track.verdicts[i]);
  }
  private showLastBadge(): void {
    const v = this.track.verdicts[this.ply - 1];
    if (v && this.live) this.table.board.badge(v.to, v.kind, { quiet: true });
  }
  private async drawEvaluation(): Promise<void> {
    if (this.game.mode !== "guide") return;
    const ply = this.ply, lines = await this.track.lines(ply);
    if (this.alive && ply === this.ply && lines) this.table.evalBar.set(whiteScore(lines, this.track.fens[ply]));
  }
  private say({ text, loud }: Remark, actions: Action[] = []): void {
    const mood: Mood = loud ? "shout" : "";
    this.talker.say(text, { mood, actions });
  }

  private navigation(): HTMLElement {
    return h("div.steps",
      tool("first", "Début", () => this.browse(0)), tool("prev", "Coup précédent", () => this.step(-1)),
      tool("next", "Coup suivant", () => this.step(1)), tool("last", "Position actuelle", () => this.browse(this.ply)),
      tool("flip", "Tourner l'échiquier", () => this.table.flip()));
  }
  private drawTools(): void {
    const help = this.live ? [tool("bulb", "Indice", () => void this.hint(), { text: true }), tool("undo", "Reprendre", () => this.takeBack(), { text: true })] : [];
    swap(this.table.foot,
      h("button.tool.labelled.narrow", { onclick: () => this.menu(), "aria-label": "Options" }, svg(ICON.list), h("span", "Options")), help,
      h("button.tool.labelled.wide", { onclick: () => void this.offerDraw(), "aria-label": "Proposer la nulle" }, svg(ICON.half), h("span", "Nulle")),
      h("button.tool.labelled.wide", { onclick: () => this.resign(), "aria-label": "Abandonner" }, svg(ICON.flag), h("span", "Abandonner")),
      h("button.tool.narrow", { onclick: () => this.step(-1), "aria-label": "Coup précédent" }, svg(ICON.prev)),
      h("button.tool.narrow", { onclick: () => this.step(1), "aria-label": "Coup suivant" }, svg(ICON.next)));
  }
  /** Sur téléphone, les commandes rares sont regroupées. */
  private menu(): void {
    const item = (label: string, run: () => void): HTMLElement => h("button", { onclick: () => { box.close(); run(); } }, label);
    const box = dialog("Options", h("div.menu",
      item("Tourner l'échiquier", () => this.table.flip()), item("Proposer la nulle", () => void this.offerDraw()),
      item("Abandonner", () => this.resign()), item("Retour au menu", () => go("jouer"))));
  }

  // ---------- Relecture pendant la partie ----------
  private readonly onKey = (e: KeyboardEvent): void => {
    if (isTyping(e) || document.querySelector("dialog")) return;
    if (e.key === "ArrowLeft") this.step(-1);
    else if (e.key === "ArrowRight") this.step(1);
  };
  private step(by: number): void { this.browse((this.view ?? this.ply) + by); }
  private browse(ply: number): void {
    const to = Math.max(0, Math.min(this.ply, ply)), { board } = this.table;
    this.demo++;
    this.view = to === this.ply ? null : to;
    board.clearBadges();
    board.arrows([]);
    this.draw();
    if (this.view === null) return this.showLastBadge();
    const v = this.track.verdicts[to - 1];
    if (v && (this.live || this.over)) {
      board.badge(v.to, v.kind, { quiet: true });
      this.explain(v, to - 1);
    } else this.talker.hush();
  }

  // ---------- Déroulement ----------
  private play(move: Move): void {
    if (this.over || this.paused || !this.myTurn) return;
    if (this.live) this.talker.think();
    this.push(move);
  }
  private push(move: Move): void {
    const { board } = this.table, color = this.track.turn;
    this.demo++;
    board.clearBadges();
    board.arrows([]);
    this.track.push(move.san);
    this.clock?.press(color, Date.now());
    moveSound(move.san);
    this.persist();
    this.draw();
    void this.settle(this.ply - 1);
  }

  /** Après chaque coup : fin de partie, puis verdict et réaction, puis tour suivant. */
  private async settle(i: number): Promise<void> {
    const run = ++this.run, mine = this.track.moves[i].color === this.me;
    const end = boardOutcome(this.track.chess, this.me);
    if (end) {
      if (this.live) {
        this.clock?.stop(Date.now());
        const v = await Promise.race([this.track.verdict(i), wait(VERDICT_WAIT)]);
        if (!this.current(run)) return;
        if (v) this.mark(v);
      }
      return this.finish(end);
    }
    if (!this.live) {
      if (!mine) this.say(this.banter.ownMove(this.track.fens[i], this.track.moves[i]));
      void this.track.lines(this.ply);
    } else if (mine) {
      await this.judgePlayer(i, run);
    } else {
      await this.judgeOwn(i, run);
    }
    if (!this.current(run) || this.paused) return;
    void this.drawEvaluation();
    void this.nextTurn();
  }

  /** Le personnage réagit au coup du joueur avant de répondre. La pendule attend que le coup soit jugé. */
  private async judgePlayer(i: number, run: number): Promise<void> {
    const guided = this.game.mode === "guide", pending = this.track.verdict(i);
    const later = (): void => { void pending.then((v) => { if (v && this.alive && this.track.moves[i]?.san === v.san) this.react(v, i); }); };
    if (this.clock && !guided) return later();
    this.clock?.stop(Date.now());
    const v = await Promise.race([pending, wait(VERDICT_WAIT)]);
    if (!this.current(run)) return;
    if (!v) later();
    else {
      this.paused = guided && (v.kind === "blunder" || v.kind === "miss");
      this.react(v, i);
      if (this.paused) return;
      if (!this.clock) {
        await wait(v.kind === "brilliant" || v.kind === "great" ? 900 : 350);
        await this.talker.spoken(2600);
      }
    }
    if (this.current(run)) this.clock?.start(this.them, Date.now());
  }
  private async judgeOwn(i: number, run: number): Promise<void> {
    const pending = this.track.verdict(i), v = this.clock ? null : await Promise.race([pending, wait(1600)]);
    if (!this.current(run)) return;
    if (v && S.settings.opponentBadges) return this.react(v, i);
    this.say(this.banter.ownMove(this.track.fens[i], this.track.moves[i]));
    void pending.then((late) => {
      if (!late || !this.alive) return;
      if (this.current(run) && S.settings.opponentBadges) this.react(late, i);
      else this.draw();
    });
  }

  /** Marque un coup sur l'échiquier et dans la liste. */
  private mark(v: Verdict): void {
    if (this.view !== null) return this.draw();
    const { board } = this.table;
    board.clearBadges(v.color === this.me ? 0 : 1);
    board.badge(v.to, v.kind);
    sound(v.kind, 0.12);
    this.draw();
  }
  private react(v: Verdict, i: number): void {
    this.mark(v);
    if (this.view !== null) return;
    if (v.color === this.me) {
      const remark = this.banter.onPlayer(v, i);
      if (remark) this.say(remark, weak(v.kind) ? this.actionsFor(v, i) : []);
      else if (this.talker.el.dataset.mood === "think") this.talker.hush();
    } else if (this.isQuiz(v, i)) this.say(this.banter.quiz(), this.actionsFor(v, i));
    else if (isError(v.kind)) this.explain(v, i);
    else this.say(weak(v.kind) ? this.banter.ownMove(v.fenBefore, v) : this.banter.verdictOnOwn(v));
  }

  private async nextTurn(): Promise<void> {
    if (this.over || this.paused || !this.alive) return;
    if (this.myTurn) return void this.drawEvaluation();
    const run = this.run, start = Date.now();
    const move = await chooseMove(this.foe, this.track.chess, this.track.fens, this.track.sans);
    const pause = thinkTime(controlById(this.game.control), this.clock?.remaining(this.them, Date.now()) ?? 0, Math.random());
    await wait(Math.max(0, pause - (Date.now() - start)));
    if (move && this.current(run) && !this.over && !this.myTurn) this.push(move);
  }

  private tick(): void {
    const now = Date.now(), { clock } = this;
    if (!clock) return;
    this.top.time(clock.remaining(this.them, now), clock.turn === this.them);
    this.bottom.time(clock.remaining(this.me, now), clock.turn === this.me);
    const flagged = this.over ? null : clock.flagged(now);
    if (flagged) this.finish(timeOutcome(this.track.chess.fen(), flagged, this.me));
  }

  // ---------- Explications ----------
  /** Après une faute du personnage, le joueur cherche d'abord la punition. */
  private isQuiz(v: Verdict, i: number): boolean {
    return v.color === this.them && isError(v.kind) && !this.over && this.myTurn && i === this.ply - 1 && !this.game.shown?.includes(this.ply);
  }
  private explain(v: Verdict, i: number): void {
    if (this.isQuiz(v, i)) return this.say(this.banter.quiz(), this.actionsFor(v, i));
    const { pages, chapter } = tell(v, { pov: this.me, speaker: this.them, full: true });
    this.talker.say(pages, { actions: this.actionsFor(v, i, chapter) });
  }
  /** Boutons proposés sous une explication ; `chapter` est défini si elle est déjà complète. */
  private actionsFor(v: Verdict, i: number, chapter?: string | null): Action[] {
    if (this.isQuiz(v, i)) return [{ label: "Donner la réponse", run: () => { this.game.helped = true; (this.game.shown ??= []).push(this.ply); this.explain(v, i); } }];
    const actions: Action[] = [];
    if (this.paused && i === this.ply - 1) {
      actions.push({ label: "Réessayer", primary: true, run: () => this.takeBack() }, { label: "Continuer", run: () => this.carryOn() });
    }
    if (v.color === this.me && weak(v.kind) && v.best) actions.push({ label: "Montre-moi", run: () => void this.demonstrate(v, i) });
    if (chapter) actions.push({ label: "La leçon", run: () => go("tactique", chapter) });
    else if (chapter === undefined && weak(v.kind)) actions.push({ label: "Pourquoi ?", run: () => this.explain(v, i) });
    return actions;
  }
  private carryOn(): void {
    this.paused = false;
    this.talker.think();
    this.draw();
    this.showLastBadge();
    this.clock?.start(this.them, Date.now());
    void this.nextTurn();
  }
  /** Le meilleur coup et sa suite se jouent sur l'échiquier, puis la partie revient. */
  private async demonstrate(v: Verdict, i: number): Promise<void> {
    const demo = ++this.demo, ply = this.ply, chess = new Chess(v.fenBefore), line = sanLine(v.fenBefore, v.pv, 4), { board } = this.table;
    const stale = (): boolean => !this.alive || demo !== this.demo || ply !== this.ply;
    if (!this.over) this.game.helped = true;
    board.clearBadges();
    board.arrows([]);
    board.set({ fen: v.fenBefore });
    this.talker.say(`Regarde : ${san(line[0])}.`);
    for (const s of line) {
      await wait(900);
      if (stale()) return;
      const move = chess.move(s);
      moveSound(move.san);
      board.set({ fen: chess.fen(), last: move });
    }
    await wait(1500);
    if (stale()) return;
    this.draw();
    if (this.view === null) this.showLastBadge();
    this.explain(v, i);
  }

  // ---------- Commandes ----------
  /** Premier appel : la pièce à jouer. Second appel : le coup. */
  private async hint(): Promise<void> {
    if (this.over || this.paused || !this.myTurn || this.view !== null) return;
    const ply = this.ply, fen = this.track.fens[ply], lines = await this.track.lines(ply);
    if (!lines?.length || ply !== this.ply || !this.alive) return;
    const [{ uci }] = lines, move = new Chess(fen).move(parseUci(uci)), second = this.game.hint === ply;
    this.game.helped = true;
    this.game.hint = ply;
    this.persist();
    this.table.board.arrows([second ? [move.from, move.to] : [move.from, undefined, "plan"]]);
    if (!second) return void this.talker.say("Un indice ? Bon. Regarde la pièce entourée.", { actions: [{ label: "Le coup complet", run: () => void this.hint() }] });
    const [reason = ""] = purpose(fen, move.san, { pov: this.me });
    this.talker.say(`D'accord : ${san(move.san)}. ${voiced(reason, { speaker: this.them, actor: "il" })}`);
  }
  /** Revient au dernier coup du joueur, temps compris. */
  private takeBack(): void {
    if (this.over || !this.ply || (this.ply === 1 && this.me === "b")) return;
    const { board } = this.table, count = this.myTurn ? 2 : 1;
    this.run++;
    this.demo++;
    cancelOpponent();
    this.game.helped = true;
    this.paused = false;
    this.view = null;
    this.track.pop(count);
    this.clock?.takeBack(count);
    if (this.ply) this.clock?.start(this.me, Date.now());
    board.clearBadges();
    board.arrows([]);
    sound("move");
    this.persist();
    this.draw();
    this.showLastBadge();
    this.talker.say("D'accord, reprends ce coup.");
    void this.drawEvaluation();
  }
  private async offerDraw(): Promise<void> {
    if (this.over || this.paused || !this.myTurn) return void this.talker.say("Attends ton tour pour proposer la nulle.");
    if (this.ply - this.drawAsked < 10) return void this.talker.say("J'ai déjà répondu. Joue !");
    const run = this.run, ply = this.ply;
    this.drawAsked = ply;
    this.talker.think();
    const lines = await this.track.lines(ply);
    if (!this.current(run) || !lines?.length) return;
    const { score } = lines[0], mine = score.mate !== undefined ? { mate: -score.mate } : { cp: -score.cp };
    if (acceptsDraw(mine, ply)) this.finish({ score: 0.5, why: "Nulle par accord" });
    else this.talker.say(ply < 20 ? "La nulle ? La partie vient de commencer." : "Non. Ma position me plaît, je continue.");
  }
  private resign(): void {
    if (this.over) return;
    if (this.ply < 2) {
      S.current = null;
      save();
      return go("jouer");
    }
    dialog("Abandonner la partie ?", h("p", `${this.foe.name} gagne et ton Elo est ajusté.`),
      { actions: [{ label: "Continuer" }, { label: "Abandonner", primary: true, run: () => this.finish({ score: 0, why: "Abandon" }) }] });
  }

  // ---------- Fin ----------
  private finish(outcome: Outcome): void {
    if (this.over) return;
    this.over = true;
    this.run++;
    this.paused = false;
    this.clock?.stop(Date.now());
    cancelOpponent();
    const record = this.store(outcome), { score } = outcome;
    this.table.evalBar.final(this.me === "w" ? score : 1 - score);
    this.draw();
    this.showLastBadge();
    setTimeout(() => sound(score === 1 ? "win" : score === 0 ? "lose" : "draw"), 650);
    swap(this.table.foot, this.endButtons(record));
    void this.showResult(record, outcome);
  }
  private store({ score, why }: Outcome): GameRecord {
    const { foe, me, game, track } = this, before = S.elo, foeElo = eloOf(foe.id), white = me === "w";
    if (!game.helped && track.ply >= MIN_RATED_PLIES) {
      S.elo = update(S.elo, foeElo, score, S.eloGames);
      S.eloGames++;
      S.eloLog.push([Date.now(), S.elo]);
    }
    const versus = (S.versus[foe.id] ??= [0, 0, 0]);
    versus[score === 1 ? 0 : score === 0.5 ? 1 : 2]++;
    S.current = null;
    S.setup = true;
    tally("games");
    const log = this.clock?.save();
    return addGame(toRecord({
      id: newId(), date: Date.now(), opp: foe.id, color: me, res: score, why, elo: [before, S.elo],
      moves: track.sans, clocks: log && track.moves.map((m, i) => log[i + 1]?.[m.color] ?? null), control: game.control,
      white: white ? "Toi" : foe.name, black: white ? foe.name : "Toi", whiteElo: white ? before : foeElo, blackElo: white ? foeElo : before,
    }));
  }
  private endButtons(record: GameRecord): HTMLElement[] {
    return [
      h("button.primary.big", { onclick: () => go("analyse", record.id) }, svg(ICON.star), "Bilan"),
      h("div.row.pair", h("button", { onclick: () => go("jouer") }, "Nouvelle partie"), h("button", { onclick: () => startGame(this.foe.id, this.them) }, "Revanche")),
    ];
  }
  /** Carte posée sur l'échiquier : résultat, Elo, précision, coups comptés, puis le bilan. */
  private async showResult(record: GameRecord, { score, why }: Outcome): Promise<void> {
    const { track, foe, me, game } = this, [before, after] = record.elo!, gain = after - before, accuracy = h("b", "…"), voice = this.closing;
    const rated = !game.helped && track.ply >= MIN_RATED_PLIES, unrated = game.helped ? "inchangé, partie aidée" : "inchangé, partie courte";
    const kinds = h("ul.result-kinds", { "aria-label": "Tes coups" }, [0, 1, 2].map(() => h("li", h("b", "…"))));
    const close = (): void => { card.remove(); voice.stop(); this.talker.show(this.lastWords); };
    const card = h("div.result", { role: "dialog", "aria-label": "Résultat" },
      h("button.icon", { onclick: close, "aria-label": "Fermer" }, svg(ICON.close)),
      h("header.result-head", h("h2", score === 1 ? svg(ICON.trophy) : null, score === 1 ? "Tu as gagné !" : score === 0 ? `${foe.name} a gagné` : "Partie nulle"), h("p", why)),
      h("div.result-stats",
        h("div", svg(MENU[iconOf("progres")]), h("span", h("b", String(after), rated ? h("small", `${gain < 0 ? "−" : "+"}${Math.abs(gain)}`) : null), h("small", rated ? "Ton Elo" : `Elo ${unrated}`))),
        h("div", svg(MENU[iconOf("parties")]), h("span", accuracy, h("small", "Précision")))),
      voice.el, kinds, h("div.result-buttons", this.endButtons(record)));
    this.talker.hush();
    await wait(700);
    if (!this.alive) return;
    this.table.board.el.closest(".board-row")?.append(card);
    this.closingSays(this.banter.end(score));
    for (let i = 0; i < track.ply && this.alive; i++) await track.verdict(i);
    if (!this.alive) return;
    accuracy.textContent = percent(track.accuracy(me));
    swap(kinds, this.highlights().map(([kind, n]) => h("li", { className: "v-" + kind }, h("b", h("span", { html: badgeSvg(kind) }), String(n)), n > 1 ? COUNTED[kind][1] : COUNTED[kind][0])));
    kinds.hidden = !kinds.childElementCount;
    this.draw();
    saveAnalysis(record, track);
    await voice.spoken(4000);
    await wait(1200);
    if (this.alive) this.closingSays(this.turningPoint(record, score));
  }
  /** Le personnage parle dans la carte, ou dans le panneau si elle est fermée. */
  private closingSays(text: string): void {
    this.lastWords = text;
    (this.closing.el.isConnected ? this.closing : this.talker).say(text);
  }
  /** Trois sortes de coups au plus : les meilleures du joueur, puis sa pire faute. */
  private highlights(): [Kind, number][] {
    const { track, me } = this, count = (kind: Kind): [Kind, number] => [kind, track.verdicts.filter((v) => v?.color === me && v.kind === kind).length];
    const played = ([, n]: [Kind, number]): boolean => n > 0, fault = BAD.map(count).find(played);
    return [...GOOD.map(count).filter(played).slice(0, fault ? 2 : 3), ...(fault ? [fault] : [])];
  }
  /** Le coup qui a le plus coûté : celui du personnage s'il a perdu, sinon celui du joueur. */
  private turningPoint({ l: losses = [] }: GameRecord, score: number): string {
    const { track, me, them } = this;
    const worst = (color: Color): number | undefined =>
      track.verdicts.flatMap((v, i) => (v?.color === color && isError(v.kind) ? [i] : [])).sort((a, b) => (losses[b] ?? 0) - (losses[a] ?? 0))[0];
    const mine = worst(me), theirs = score === 1 ? worst(them) : undefined, name = (i: number): string => moveLabel(i, track.moves[i].san);
    if (theirs !== undefined) return `Mon erreur la plus chère : ${name(theirs)}. Regarde-la dans le bilan.`;
    return mine === undefined ? "Aucune erreur de ta part. Le bilan reprend chaque coup." : `Ton erreur la plus chère : ${name(mine)}. Le bilan te montre le bon coup.`;
  }
}

export function gamePage(root: HTMLElement): (() => void) | null {
  const foe = S.current && characterById(S.current.opp);
  if (!S.current || !foe) {
    go("jouer");
    return null;
  }
  document.title = `Partie contre ${inline(foe.name)} · Ginette`;
  const page = new GamePage(root, S.current, foe);
  return () => page.destroy();
}
