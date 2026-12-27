// Échiquier : enveloppe Chessground (rendu, glisser-déposer, tactile) + couche d'effets.
import { Chessground } from "../../vendor/chessground/chessground.min.js";
import { Chess } from "../../vendor/chess.js";
import { h, svg } from "./dom.js";
import { fxHtml } from "./badges.js";
import { CLASSES } from "../core/classify.js";

const COLOR = { w: "white", b: "black" };
const BRUSHES = { best: { key: "best", color: "#111111", opacity: 0.82, lineWidth: 10 }, threat: { key: "threat", color: "#b3130f", opacity: 0.85, lineWidth: 10 }, plan: { key: "plan", color: "#111111", opacity: 0.45, lineWidth: 9 } };

export class Board {
  constructor({ orientation = "w", onMove = null } = {}) {
    this.onMove = onMove; this.orientation = orientation;
    this.mount = h("div.cg-mount", { role: "img", "aria-label": "Échiquier" }); this.fx = h("div.fx-layer", { "aria-hidden": "true" });
    this.el = h("div.board", this.mount, this.fx);
    this.cg = Chessground(this.mount, {
      orientation: COLOR[orientation], coordinates: true, animation: { duration: 190 }, highlight: { lastMove: true, check: true }, addPieceZIndex: false,
      movable: { free: false, color: undefined, dests: new Map(), showDests: true, events: { after: (a, b) => this.#moved(a, b) } },
      premovable: { enabled: false }, draggable: { showGhost: true, distance: 3 }, drawable: { enabled: true, brushes: { green: { key: "g", color: "#111111", opacity: 0.9, lineWidth: 10 }, red: BRUSHES.threat, blue: BRUSHES.plan, yellow: { key: "y", color: "#666666", opacity: 0.9, lineWidth: 10 }, ...BRUSHES } },
    });
    // Largeur multiple de 8 : évite les interstices entre cases.
    this.ro = new ResizeObserver(() => { const w = Math.floor(this.el.parentElement?.clientWidth / 8) * 8; if (w && this.el.style.width !== w + "px") { this.el.style.width = w + "px"; this.el.closest(".col-board")?.style.setProperty("--bw", w + "px"); this.cg.redrawAll(); this.#place(); if (this.pending) this.arrows(this.pending); } });
    queueMicrotask(() => this.el.parentElement && this.ro.observe(this.el.parentElement));
  }
  /** @param o { fen, lastMove:[a,b], movable: "w"|"b"|"both"|null } */
  set({ fen, lastMove, movable = null }) {
    this.fen = fen; this.movable = movable; this.last = lastMove; const c = new Chess(fen), dests = new Map();
    if (movable && (movable === "both" || movable === c.turn())) for (const m of c.moves({ verbose: true })) { dests.set(m.from, [...(dests.get(m.from) ?? []), m.to]); if (/[kq]/.test(m.flags)) dests.get(m.from).push((m.to[0] === "g" ? "h" : "a") + m.to[1]); }
    this.cg.set({ fen, turnColor: COLOR[c.turn()], lastMove: lastMove ?? undefined, check: c.isCheck(), movable: { color: dests.size ? COLOR[c.turn()] : undefined, dests } });
    if (!lastMove) this.cg.set({ lastMove: undefined });
    this.closePromo();
  }
  #moved(from, to) {
    const c = new Chess(this.fen), p = c.get(from);
    // Roque joué en déposant le roi sur sa tour.
    if (p?.type === "k" && c.get(to)?.color === p.color) to = (to[0] > from[0] ? "g" : "c") + to[1];
    const m = c.moves({ verbose: true }).filter((x) => x.from === from && x.to === to);
    if (!m.length) return this.set({ fen: this.fen, lastMove: this.last, movable: this.movable });
    if (m.length > 1) return this.#askPromo(m, p.color);
    this.onMove?.(m[0]);
  }
  #askPromo(moves, color) {
    const to = moves[0].to, col = this.orientation === "w" ? to.charCodeAt(0) - 97 : 104 - to.charCodeAt(0), top = (to[1] === "8") === (this.orientation === "w");
    this.promo = h("div.promo", { style: { left: col * 12.5 + "%", [top ? "top" : "bottom"]: "0" } }, ["q", "n", "r", "b"].map((t) => h("button", { "aria-label": { q: "Dame", n: "Cavalier", r: "Tour", b: "Fou" }[t], onclick: () => { this.closePromo(); this.onMove?.(moves.find((m) => m.promotion === t)); } }, h(`piece.${{ q: "queen", n: "knight", r: "rook", b: "bishop" }[t]}.${COLOR[color]}`))));
    // Toucher ailleurs annule la promotion et remet le pion en place.
    this.veil = h("div.promo-veil", { onclick: () => this.set({ fen: this.fen, lastMove: this.last, movable: this.movable }) });
    this.el.append(this.veil, this.promo); this.promo.firstChild.focus();
  }
  closePromo() { this.promo?.remove(); this.veil?.remove(); this.promo = this.veil = null; }
  flip(to) { this.orientation = to ?? (this.orientation === "w" ? "b" : "w"); this.cg.set({ orientation: COLOR[this.orientation] }); this.#place(); }
  arrows(list) {
    // Tant que l'échiquier n'a pas de taille, les flèches attendent le premier redimensionnement.
    if (!this.el.clientWidth) { this.pending = list; return; }
    this.pending = null; this.cg.state.dom.bounds.clear();
    this.cg.setAutoShapes(list.filter(Boolean).map(([from, to, brush = "best"]) => ({ orig: from, dest: to, brush })));
  }
  #place() { for (const f of this.fx.children) { const s = f.dataset.sq, x = s.charCodeAt(0) - 97, y = +s[1] - 1; f.style.left = (this.orientation === "w" ? x : 7 - x) * 12.5 + "%"; f.style.top = (this.orientation === "w" ? 7 - y : y) * 12.5 + "%"; } }
  /** Pose l'indicateur sur la case d'arrivée ; `quiet` : sans animation d'entrée. */
  badge(square, kind, { quiet = false, from = null } = {}) {
    const el = h(`div.fx.fx-${kind}${quiet ? ".quiet" : ""}`, { style: { "--c": CLASSES[kind].color }, html: fxHtml(kind) });
    el.dataset.sq = square; el.dataset.kind = kind;
    [...this.fx.children].filter((f) => f.dataset.sq === square).forEach((f) => f.remove());
    this.fx.append(el); this.#place(); this.#tint();
    return el;
  }
  clearBadges(keep = 0) { while (this.fx.children.length > keep) this.fx.firstChild.remove(); this.#tint(); }
  // La teinte de la case est dessinée par Chessground, sous les pièces.
  #tint() { this.cg.set({ highlight: { custom: new Map([...this.fx.children].map((f) => [f.dataset.sq, `v v-${f.dataset.kind}`])) } }); }
  destroy() { this.ro.disconnect(); this.cg.destroy(); }
}
