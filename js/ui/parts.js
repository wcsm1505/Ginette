// Éléments partagés par plusieurs écrans.
import { h, svg, swap, ICON, fmt } from "./dom.js";
import { avatar, plate } from "./avatars.js";
import { badgeSvg } from "./badges.js";
import { CLASSES } from "../core/classify.js";
import { coach } from "../core/coach.js";
import { PROF } from "../core/characters.js";
import { CHAPTERS, chapterNo } from "../../data/tactics.js";
import { san, moveLabel } from "../core/notation.js";
import { material } from "../core/tactics.js";
import { winPct, formatScore } from "../core/evaluation.js";
import { CALIBRATION } from "../../data/calibration.js";
import { S } from "./store.js";

export const eloOf = (ch) => CALIBRATION.elo[ch.id]?.[0] ?? 1500;
export const eloErr = (ch) => CALIBRATION.elo[ch.id]?.[1] ?? null;

export function strip({ id, name, sub, pic = true }) {
  const status = h("span.strip-status"), cap = h("span.captured");
  const el = h("div.strip", pic ? h("span.pic", { html: avatar(id, 36) }) : null, h("span.who", h("b", name), sub ? h("small", sub) : null), cap, status);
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
/** Qualité d'un coup de 0 à 100 : précision calculée d'après l'espérance de gain perdue ; 100 pour le meilleur coup. */
export const quality = (v) => (v.isBest || v.kind === "forced" ? 100 : Math.min(99, Math.round(v.accuracy)));
/** Barre horizontale de la largeur de l'échiquier, remplie selon la qualité du coup. */
export function qualityBar() {
  const fill = h("i"), num = h("b"), what = h("span"), bar = h("div.qbar", { role: "meter", "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": "Qualité du coup" }, fill), el = h("div.quality", bar, h("div.qtext", what, num));
  const put = (p, color, label, text) => { el.classList.remove("wait"); bar.style.setProperty("--q", p); bar.style.setProperty("--c", color ?? "var(--ink-2)"); bar.setAttribute("aria-valuenow", p); bar.setAttribute("aria-valuetext", text ? `${label}, ${text}` : "aucun coup"); swap(what, label ?? ""); swap(num, text ?? ""); };
  const api = { el, clear() { put(0, null, "Qualité de ton coup"); }, wait() { put(0, null, "Je mesure ton coup"); el.classList.add("wait"); },
    set(v, label) { if (!v) return api.clear(); const p = quality(v); put(p, CLASSES[v.kind].color, label ?? `${san(v.san)}, ${CLASSES[v.kind].label.toLowerCase()}`, p + " %"); },
    raw(p, kind, label) { put(Math.round(p), CLASSES[kind].color, label, Math.round(p) + " %"); } };
  api.clear(); return api;
}
/** Rangée sous l'échiquier, alignée sur lui. */
export const underBoard = (el, bar = true) => h("div.board-row.under" + (bar ? "" : ".nobar"), bar ? h("span") : null, h("div.holder", el));
/** Lien vers un chapitre du cours de tactique. */
export function chapterLink(id) { const c = CHAPTERS.find((x) => x.id === id); return c ? h("a", { href: "#tactique-" + id }, `Chapitre ${chapterNo(id) + 1}, ${c.name.replace(/^./, (x) => x.toLowerCase())}`) : null; }
/** Rubriques d'explication : [{ label, text[], rule }]. */
export const explained = (blocks) => h("dl.expl", blocks.map((b) => h("div" + (b.rule ? ".rule" : ""), h("dt", b.label), b.text.length ? h("dd", b.text.map((t) => h("p", t))) : null, b.rule ? h("dd", h("p", b.rule[0], b.rule[1] ? [" ", chapterLink(b.rule[1]), "."] : null)) : null)));
/** Carte d'un coup jugé : marque, titre, rubriques et boutons. `pov` : couleur de l'élève. */
export function verdictCard(el, v, { ply, who, actions = [], pov = null, quiz = false, blocks } = {}) {
  if (!v) return swap(el);
  const c = CLASSES[v.kind];
  swap(el, h("div.verdict", h("span.vb", { html: badgeSvg(v.kind) }),
    h("div.vt", h("h3", h("span.mv", moveLabel(ply, v.san)), " : ", c.label.toLowerCase()), who ? h("small", who) : null,
      actions.length ? h("div.row", actions.map(([l, f, k]) => h("button.small" + (k ?? ""), { onclick: f }, l))) : null, explained(blocks ?? coach(v, { pov, quiz })))));
}
/** Rappel d'un coup jugé, sous l'échiquier : marque et coup. Toucher ouvre l'explication. */
export const chip = (v, onclick, on) => { const c = CLASSES[v.kind]; return h("button.chip" + (on ? ".on" : ""), { onclick, "aria-label": `${san(v.san)}, ${c.label.toLowerCase()} : expliquer`, title: "Expliquer ce coup" }, h("span.mb", { html: badgeSvg(v.kind) }), h("b", san(v.san)), h("small", c.label.toLowerCase())); };
/** Le professeur prend la parole : portrait, titre, contenu. */
export const profCard = (title, ...body) => h("div.verdict.plain", h("span.pic", { html: avatar(PROF.id, 52) }), h("div.vt", h("h3", title), body));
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
export const iconBtn = (icon, label, onclick, cls = "") => h("button.tool" + cls, { onclick, title: label, "aria-label": label }, svg(ICON[icon]));
/** Ouverture de chapitre : planche gravée, titre, phrase d'introduction. `back` : bouton de retour, `no` : numéro. */
export const pageHead = (title, lead, { image, back, no } = {}, ...extra) => h("header.page-head", back ?? null, image ? plate(image) : null, no ? h("span.no", no) : null, h("h1", title), lead ? h("p.lead", lead) : null, extra);
/** Rubrique numérotée d'un cours. */
export const sect = (title, ...body) => h("section.sect", h("h2", title), body);
export const ol = (items) => h("ol.ideas", items.map((t) => h("li", t)));
export const ul = (items) => h("ul.ideas", items.map((t) => h("li", t)));

/** Échelle Elo graduée : personnages placés à leur niveau mesuré, curseur du joueur. */
export function ruler(chars, { selected, onSelect, me }) {
  const lo = Math.floor(Math.min(...chars.map(eloOf), me ?? 9999) / 100) * 100 - 100, hi = Math.ceil(Math.max(...chars.map(eloOf)) / 100) * 100 + 100;
  const el = h("div.ruler-scroll", { tabindex: 0, role: "listbox", "aria-label": "Échelle des niveaux" }), inner = h("div.ruler"); el.append(inner);
  const btns = new Map();
  function layout() {
    const px = Math.max(el.clientWidth > 1100 ? 0 : 0.66, (el.clientWidth - 48) / (hi - lo)), x = (e) => 24 + (e - lo) * px, W = 48 + (hi - lo) * px; inner.style.width = W + "px"; inner.replaceChildren(); btns.clear();
    const lanes = [];
    [...chars].sort((a, b) => eloOf(a) - eloOf(b)).forEach((c) => {
      const cx = x(eloOf(c)); let k = lanes.findIndex((r) => cx - r >= 54); if (k < 0) k = lanes.push(-1e9) - 1; lanes[k] = cx;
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
/** Diagramme statique léger. */
export function mini(fen, side = "w") {
  const rows = fen.split(" ")[0].split("/"), el = h("span.mini.cg-wrap"), N = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
  rows.forEach((r, y) => { let x = 0; for (const c of r) { if (+c) { x += +c; continue; } const X = side === "w" ? x : 7 - x, Y = side === "w" ? y : 7 - y; el.append(h(`piece.${N[c.toLowerCase()]}.${c === c.toLowerCase() ? "black" : "white"}`, { style: { left: X * 12.5 + "%", top: Y * 12.5 + "%" } })); x++; } });
  return el;
}
