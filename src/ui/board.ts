// Échiquier : Chessground (rendu, glisser-déposer, tactile), choix de promotion et couche d'effets.
import { Chessground } from "@lichess-org/chessground";
import type { Api } from "@lichess-org/chessground/api";
import type { DrawBrush } from "@lichess-org/chessground/draw";
import { Chess } from "chess.js";
import { h } from "./dom.ts";
import { fxHtml } from "./badges.ts";
import { CLASSES } from "../core/classify.ts";
import type { Color, Kind, Move, PieceSymbol, Square } from "../types.ts";

const COLOR = { w: "white", b: "black" } as const;
export const PIECE_CLASS: Record<PieceSymbol, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const PROMOTIONS = [["q", "Dame"], ["n", "Cavalier"], ["r", "Tour"], ["b", "Fou"]] as const;

type BrushName = "best" | "threat" | "plan";
/** Flèche, ou cercle si `to` est absent. */
export type Arrow = [from: Square, to?: Square, brush?: BrushName];
const brush = (key: string, color: string, opacity: number, lineWidth = 10): DrawBrush => ({ key, color, opacity, lineWidth });
const BRUSHES: Record<BrushName, DrawBrush> = {
  best: brush("best", "#00324f", 0.85),
  threat: brush("threat", "#b3130f", 0.85),
  plan: brush("plan", "#00324f", 0.55, 9),
};

export interface BoardOptions {
  orientation?: Color;
  onMove?: (move: Move) => void;
}
export interface Position {
  fen: string;
  last?: { from: Square; to: Square } | null;
  /** Camp que le joueur peut déplacer. */
  movable?: Color | "both" | null;
}

export class Board {
  readonly el: HTMLElement;
  onMove: ((move: Move) => void) | undefined;
  orientation: Color;
  private readonly cg: Api;
  private readonly effects = h("div.fx-layer", { "aria-hidden": "true" });
  private readonly observer: ResizeObserver;
  private position: Position = { fen: new Chess().fen() };
  private pending: Arrow[] | null = null;
  private promotion: HTMLElement[] = [];

  constructor({ orientation = "w", onMove }: BoardOptions = {}) {
    this.onMove = onMove;
    this.orientation = orientation;
    const mount = h("div.cg-mount", { role: "img", "aria-label": "Échiquier" });
    this.el = h("div.board", mount, this.effects);
    this.cg = Chessground(mount, {
      orientation: COLOR[orientation],
      coordinates: true,
      animation: { duration: 190 },
      highlight: { lastMove: true, check: true },
      movable: { free: false, dests: new Map(), showDests: true, events: { after: (from, to) => this.moved(from as Square, to as Square) } },
      premovable: { enabled: false },
      draggable: { showGhost: true, distance: 3 },
      drawable: { enabled: true, brushes: { green: BRUSHES.best, red: BRUSHES.threat, blue: BRUSHES.plan, yellow: brush("y", "#666666", 0.9), ...BRUSHES } },
    });
    this.observer = new ResizeObserver(() => this.fit());
    queueMicrotask(() => this.el.parentElement && this.observer.observe(this.el.parentElement));
  }

  /** Largeur multiple de 8 : évite les interstices entre cases. */
  private fit(): void {
    const width = Math.floor((this.el.parentElement?.clientWidth ?? 0) / 8) * 8;
    if (!width || this.el.style.width === width + "px") return;
    this.el.style.width = width + "px";
    this.cg.redrawAll();
    this.place();
    if (this.pending) this.arrows(this.pending);
  }

  set({ fen, last = null, movable = null }: Position): void {
    this.position = { fen, last, movable };
    const chess = new Chess(fen), dests = new Map<Square, Square[]>(), turn = chess.turn();
    if (movable === "both" || movable === turn) {
      for (const m of chess.moves({ verbose: true })) {
        const to = dests.get(m.from) ?? [];
        to.push(m.to);
        // Le roque peut aussi se jouer en déposant le roi sur sa tour.
        if (/[kq]/.test(m.flags)) to.push(((m.to[0] === "g" ? "h" : "a") + m.to[1]) as Square);
        dests.set(m.from, to);
      }
    }
    this.cg.set({
      fen, turnColor: COLOR[turn], check: chess.isCheck(),
      lastMove: last ? [last.from, last.to] : undefined,
      movable: { color: dests.size ? COLOR[turn] : undefined, dests },
    });
    this.closePromotion();
  }
  private restore(): void { this.set(this.position); }

  private moved(from: Square, dropped: Square): void {
    const chess = new Chess(this.position.fen), piece = chess.get(from);
    const onRook = piece?.type === "k" && chess.get(dropped)?.color === piece.color;
    const to = onRook ? (((dropped[0] > from[0] ? "g" : "c") + dropped[1]) as Square) : dropped;
    const moves = chess.moves({ verbose: true }).filter((m) => m.from === from && m.to === to);
    if (!moves.length) this.restore();
    else if (moves.length > 1) this.askPromotion(moves);
    else this.onMove?.(moves[0]);
  }
  private askPromotion(moves: Move[]): void {
    const { to, color } = moves[0], file = to.charCodeAt(0) - 97, white = this.orientation === "w";
    const edge = (to[1] === "8") === white ? "top" : "bottom";
    const choose = (type: PieceSymbol): void => {
      const move = moves.find((m) => m.promotion === type);
      this.closePromotion();
      if (move) this.onMove?.(move);
    };
    const menu = h("div.promo", { style: { left: (white ? file : 7 - file) * 12.5 + "%", [edge]: "0" } },
      PROMOTIONS.map(([type, label]) => h("button", { "aria-label": label, onclick: () => choose(type) }, h(`piece.${PIECE_CLASS[type]}.${COLOR[color]}`))));
    // Toucher ailleurs annule la promotion et remet le pion en place.
    const veil = h("div.promo-veil", { onclick: () => this.restore() });
    this.promotion = [veil, menu];
    this.el.append(veil, menu);
    menu.querySelector("button")?.focus();
  }
  private closePromotion(): void {
    for (const el of this.promotion.splice(0)) el.remove();
  }

  flip(to: Color = this.orientation === "w" ? "b" : "w"): void {
    this.orientation = to;
    this.cg.set({ orientation: COLOR[to] });
    this.place();
  }

  arrows(list: (Arrow | null | false | undefined)[]): void {
    const arrows = list.filter((a): a is Arrow => !!a);
    // Tant que l'échiquier n'a pas de taille, les flèches attendent le premier redimensionnement.
    this.pending = this.el.clientWidth ? null : arrows;
    if (this.pending) return;
    this.cg.state.dom.bounds.clear();
    this.cg.setAutoShapes(arrows.map(([orig, dest, name = "best"]) => ({ orig, dest, brush: name })));
  }

  /** Pose la marque d'un coup sur sa case d'arrivée ; `quiet` : sans animation d'entrée. */
  badge(square: Square, kind: Kind, { quiet = false }: { quiet?: boolean } = {}): void {
    const el = h("div", { className: `fx fx-${kind}${quiet ? " quiet" : ""}`, style: { "--c": CLASSES[kind].color }, html: fxHtml(kind) });
    el.dataset.square = square;
    el.dataset.kind = kind;
    for (const other of this.marks()) if (other.dataset.square === square) other.remove();
    this.effects.append(el);
    this.place();
    this.tint();
  }
  /** Retire les marques, sauf les `keep` dernières. */
  clearBadges(keep = 0): void {
    while (this.effects.children.length > keep) this.effects.firstChild?.remove();
    this.tint();
  }
  private marks(): HTMLElement[] { return [...this.effects.children] as HTMLElement[]; }
  private place(): void {
    const white = this.orientation === "w";
    for (const el of this.marks()) {
      const square = el.dataset.square!, file = square.charCodeAt(0) - 97, rank = +square[1] - 1;
      el.style.left = (white ? file : 7 - file) * 12.5 + "%";
      el.style.top = (white ? 7 - rank : rank) * 12.5 + "%";
    }
  }
  /** La teinte de la case est dessinée par Chessground, sous les pièces. */
  private tint(): void {
    this.cg.set({ highlight: { custom: new Map(this.marks().map((el) => [el.dataset.square as Square, `v v-${el.dataset.kind}`])) } });
  }

  destroy(): void {
    this.observer.disconnect();
    this.cg.destroy();
  }
}
