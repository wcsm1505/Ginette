// Exemple corrigé : une suite de coups à parcourir sur l'échiquier, chaque coup étant expliqué.
import { h, swap } from "./dom.js";
import { Board } from "./board.js";
import { moveSound } from "./sound.js";
import { Chess } from "../../vendor/chess.js";
import { san, moveLabel } from "../core/notation.js";
import { iconBtn } from "./parts.js";

const plyOf = (fen) => { const f = fen.split(" "); return (f[5] - 1) * 2 + (f[1] === "b" ? 1 : 0); };
/** Rejoue une liste de SAN et renvoie [{ san, from, to, fen (après), before, color, ply }]. */
export function replay(fen, sans) { const c = new Chess(fen), p0 = plyOf(fen); return sans.map((s, i) => { const before = c.fen(), m = c.move(s); return { san: m.san, from: m.from, to: m.to, before, fen: c.fen(), color: m.color, ply: p0 + i }; }); }

/**
 * @param o { fen, sans, pov, last:[from,to], intro: contenu avant le premier coup, note(step, i) → string[] }
 * Renvoie { el, destroy }.
 */
export function stepper({ fen, sans, pov, last, intro, note }) {
  const steps = replay(fen, sans), board = new Board({ orientation: pov }), text = h("div.verdict-slot", { "aria-live": "polite" }), nav = h("div.tools"); let at = 0;
  const go = (k) => { k = Math.max(0, Math.min(steps.length, k)); if (k === at + 1) moveSound(new Chess(steps[k - 1].before).move(steps[k - 1].san)); at = k; draw(); };
  function draw() {
    const s = steps[at - 1]; board.set({ fen: s ? s.fen : fen, lastMove: s ? [s.from, s.to] : last }); board.clearBadges();
    board.arrows([]);
    swap(text, h("div.verdict.plain", h("div.vt", h("h3", s ? moveLabel(s.ply, s.san) : "Position de départ"), s ? note(s, at - 1).map((t) => h("p", t)) : intro)));
    swap(nav, iconBtn("first", "Début", () => go(0)), iconBtn("prev", "Coup précédent", () => go(at - 1)), at < steps.length ? iconBtn("next", "Coup suivant", () => go(at + 1), ".primary") : h("button", { onclick: () => go(0) }, "Revoir"));
  }
  draw();
  return { el: h("div.demo", h("div.col-board", h("div.board-row.nobar", h("div.holder", board.el)), nav), h("div", text)), destroy: () => board.destroy() };
}
/** Correction : liste numérotée des coups, chacun expliqué. Toucher une ligne affiche la position sur `board`. */
export function correction(steps, note, onPick) {
  const el = h("ol.corr"), items = steps.map((s, i) => h("li", h("button" + (s.mine ? "" : ".adv"), { onclick: () => pick(i) }, h("b", moveLabel(s.ply, s.san)), h("span", note(s, i).join(" ")))));
  const pick = (i, silent) => { items.forEach((x, k) => x.firstChild.classList.toggle("on", k === i)); if (!silent) onPick(steps[i], i); };
  el.append(...items); return { el, pick };
}
export { san };
