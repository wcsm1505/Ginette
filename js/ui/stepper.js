// Suites de coups : lecture d'une variante et liste de correction, chaque coup étant expliqué.
import { h } from "./dom.js";
import { Chess } from "../../vendor/chess.js";
import { moveLabel } from "../core/notation.js";

const plyOf = (fen) => { const f = fen.split(" "); return (f[5] - 1) * 2 + (f[1] === "b" ? 1 : 0); };
/** Rejoue une liste de SAN et renvoie [{ san, from, to, fen (après), before, color, ply }]. */
export function replay(fen, sans) { const c = new Chess(fen), p0 = plyOf(fen); return sans.map((s, i) => { const before = c.fen(), m = c.move(s); return { san: m.san, from: m.from, to: m.to, before, fen: c.fen(), color: m.color, ply: p0 + i }; }); }

/** Correction : liste numérotée des coups, chacun expliqué. Toucher une ligne affiche la position sur `board`. */
export function correction(steps, note, onPick) {
  const el = h("ol.corr"), items = steps.map((s, i) => h("li", h("button" + (s.mine ? "" : ".adv"), { onclick: () => pick(i) }, h("b", moveLabel(s.ply, s.san)), h("span", note(s, i).join(" ")))));
  const pick = (i, silent) => { items.forEach((x, k) => x.firstChild.classList.toggle("on", k === i)); if (!silent) onPick(steps[i], i); };
  el.append(...items); return { el, pick };
}
