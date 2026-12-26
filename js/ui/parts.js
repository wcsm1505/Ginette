// Éléments partagés par plusieurs écrans.
import { h, svg, swap, ICON, fmt } from "./dom.js";
import { avatar } from "./avatars.js";
import { badgeSvg } from "./badges.js";
import { CLASSES, isError } from "../core/classify.js";
import { san, moveLabel } from "../core/notation.js";
import { material } from "../core/tactics.js";
import { winPct, formatScore } from "../core/evaluation.js";
import { CALIBRATION } from "../../data/calibration.js";
import { S } from "./store.js";

export const eloOf = (ch) => CALIBRATION.elo[ch.id]?.[0] ?? 1500;
export const eloErr = (ch) => CALIBRATION.elo[ch.id]?.[1] ?? null;

export function strip({ id, name, sub }) {
  const status = h("span.strip-status"), cap = h("span.captured");
  const el = h("div.strip", h("span.pic", { html: avatar(id, 36) }), h("span.who", h("b", name), sub ? h("small", sub) : null), cap, status);
  return { el, status, captured(fen, color) { swap(cap, ...capturedBy(fen, color)); } };
}
const NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen" };
function capturedBy(fen, color) {
  const board = fen.split(" ")[0], start = { p: 8, n: 2, b: 2, r: 2, q: 1 }, out = [], them = color === "w" ? "black" : "white";
  for (const t of ["q", "r", "b", "n", "p"]) {
    const ch = color === "w" ? t : t.toUpperCase(), left = [...board].filter((c) => c === ch).length;
    for (let i = left; i < start[t]; i++) out.push(h(`piece.${NAMES[t]}.${them}`));
  }
  const m = material(fen), d = color === "w" ? m.w - m.b : m.b - m.w;
  if (d > 0) out.push(h("em", "+" + d));
  return out;
}
/** Barre d'évaluation. Le chiffre est placé du côté du camp qui a l'avantage : le signe serait redondant et ne tient pas en largeur. */
export function evalBar() {
  const fill = h("i"), txt = h("span"), el = h("div.evalbar", { role: "img", "aria-label": "Évaluation" }, fill, txt);
  return { el, set(score) { if (!score) return; const p = winPct(score); el.style.setProperty("--p", p.toFixed(1)); txt.textContent = formatScore(score).replace(/[+\-−]/, ""); txt.style.fontSize = txt.textContent.length > 2 && txt.textContent[0] === "M" ? "6.8px" : ""; el.classList.toggle("black-up", p < 50); el.setAttribute("aria-label", `Évaluation ${formatScore(score)}, espérance de gain des Blancs ${Math.round(p)} %`); }, final(p) { el.style.setProperty("--p", p); txt.textContent = p === 100 ? "1-0" : p === 0 ? "0-1" : "½"; el.classList.toggle("black-up", p < 50); }, flip(o) { el.classList.toggle("flipped", o === "b"); } };
}
/** Carte de verdict : pastille, titre, explications et boutons. */
export function verdictCard(el, v, { ply, who, actions = [], opening } = {}) {
  if (!v) return swap(el);
  const c = CLASSES[v.kind];
  swap(el, h("div.verdict", { style: { "--c": c.color } }, h("span.vb", { html: badgeSvg(v.kind) }),
    h("div.vt", h("h3", h("span.mv", moveLabel(ply, v.san)), " ", c.label.toLowerCase()), who ? h("small", who) : null,
      v.text.length ? h("p", v.text[0]) : null, v.text.length > 1 ? h("p", v.text.slice(1).join(" ")) : null,
      actions.length ? h("div.row", actions.map(([l, f, k]) => h("button.small" + (k ?? ""), { onclick: f }, l))) : null,
      v.best && (isError(v.kind) || v.kind === "inaccuracy") && v.best.line ? h("p.line", "Meilleure suite : ", v.best.line) : null)));
}
export function moveList(onPick) {
  const el = h("ol.moves", { tabindex: 0, "aria-label": "Coups de la partie" });
  let sig = "";
  return {
    el,
    render(track, current, { hide = false } = {}) {
      const s = track.sans.join(" ") + "|" + current + "|" + hide + "|" + track.verdicts.map((v) => v?.kind ?? "").join();
      if (s === sig) return; sig = s;
      const rows = [];
      for (let i = 0; i < track.moves.length; i += 2) rows.push(h("li", h("span.n", i / 2 + 1 + "."), [i, i + 1].map((k) => track.moves[k] ? h("button" + (k + 1 === current ? ".on" : ""), { onclick: () => onPick?.(k + 1) }, san(track.moves[k].san), !hide && track.verdicts[k] ? h("span.mb", { html: badgeSvg(track.verdicts[k].kind) }) : null) : null)));
      swap(el, rows);
      const on = el.querySelector(".on"); if (on) { el.scrollTop = on.offsetTop - el.clientHeight / 2; el.scrollLeft = on.offsetLeft - el.clientWidth / 2; }
    },
  };
}
export const iconBtn = (icon, label, onclick, cls = "") => h("button.tool" + cls, { onclick, title: label }, svg(ICON[icon]), h("span", label));
/** Bandeau coloré d'un écran : titre, phrase, et la silhouette d'une pièce liée au sujet. `back` : bouton de retour facultatif. */
export const pageHead = (title, lead, { piece = "queen", back } = {}, ...extra) => h("header.page-head", h("span.deco", { "aria-hidden": "true" }, h(`piece.${piece}.black`)), back ?? null, h("h1", title), lead ? h("p.lead", lead) : null, extra);

/** Échelle Elo graduée : personnages placés à leur niveau mesuré, curseur du joueur. */
export function ruler(chars, { selected, onSelect, me }) {
  const lo = Math.floor(Math.min(...chars.map(eloOf), me ?? 9999) / 100) * 100 - 100, hi = Math.ceil(Math.max(...chars.map(eloOf)) / 100) * 100 + 100;
  const el = h("div.ruler-scroll", { tabindex: 0, role: "listbox", "aria-label": "Échelle des niveaux" }), inner = h("div.ruler"); el.append(inner);
  const btns = new Map();
  function layout() {
    const px = Math.max(el.clientWidth > 1100 ? 0 : 0.66, (el.clientWidth - 48) / (hi - lo)), x = (e) => 24 + (e - lo) * px, W = 48 + (hi - lo) * px; inner.style.width = W + "px"; inner.replaceChildren(); btns.clear();
    const lanes = [];
    [...chars].sort((a, b) => eloOf(a) - eloOf(b)).forEach((c) => {
      const cx = x(eloOf(c)); let k = lanes.findIndex((r) => cx - r >= 52); if (k < 0) k = lanes.push(-1e9) - 1; lanes[k] = cx;
      const b = h("button.peg", { role: "option", "aria-label": `${c.name}, ${eloOf(c)} Elo`, "aria-selected": String(c.id === selected), onclick: () => onSelect(c), style: { left: cx + "px", "--lane": k }, title: `${c.name} · ${eloOf(c)}` }, h("span.pic", { html: avatar(c.id, 46) }), h("span.stem"));
      btns.set(c.id, b); inner.append(b);
    });
    inner.style.setProperty("--lanes", lanes.length);
    const axis = h("div.axis");
    for (let e = Math.ceil(lo / 100) * 100; e <= hi; e += 100) axis.append(h("i" + (e % 500 === 0 ? ".maj" : ""), { style: { left: x(e) + "px" } }, e % 500 === 0 ? h("span", e) : null));
    if (me) axis.append(h("div.done-part", { style: { width: x(me) + "px" } }), h("div.me", { style: { left: x(me) + "px" } }, "toi ", h("b", me)));
    inner.append(axis);
  }
  const center = (id, smooth) => { const b = btns.get(id); if (b) el.scrollTo({ left: b.offsetLeft - el.clientWidth / 2, behavior: smooth ? "smooth" : "auto" }); };
  let w = 0; const ro = new ResizeObserver(() => { if (el.clientWidth && el.clientWidth !== w) { w = el.clientWidth; layout(); center(selected); } }); ro.observe(el);
  el.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const s = [...chars].sort((a, b) => eloOf(a) - eloOf(b)), n = s[s.findIndex((c) => c.id === selected) + d]; if (n) onSelect(n); });
  return { el, select(id) { selected = id; for (const [k, b] of btns) b.setAttribute("aria-selected", String(k === id)); center(id, true); } };
}
export const versusText = (id) => { const v = S.versus[id]; return v ? `${v[0]} V · ${v[1]} N · ${v[2]} D` : "Jamais affronté"; };
export const pct1 = (x) => (x === null || x === undefined ? "—" : fmt(x, 0) + " %");
