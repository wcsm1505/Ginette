// Leçon jouée : un personnage parle, l'élève joue les coups sur l'échiquier, le personnage répond.
import { h, swap, svg, ICON } from "./dom.js";
import { Board } from "./board.js";
import { moveSound, sound } from "./sound.js";
import { Chess } from "../../vendor/chess.js";
import { san, moveLabel } from "../core/notation.js";
import { voiced } from "../core/speech.js";
import { tell } from "../core/tell.js";
import { weak } from "../core/coach.js";
import { moveAccuracy } from "../core/evaluation.js";
import { iconBtn, qualityBar, underBoard } from "./parts.js";
import { talker } from "./speak.js";
import { Track } from "./annotate.js";
import { analyst } from "../engine/stockfish.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Structure commune à toutes les pages avec échiquier : personnage, échiquier, colonne de droite. */
export function stage(root, { who, name, back, title, info, max = 125, side }) {
  const acts = h("div.row.acts"), nav = h("div.tools"), stat = h("span", info), q = qualityBar(), dots = h("div.dots");
  const crumb = h("div.crumb", h("button.back", { onclick: back[1], "aria-label": "Retour : " + back[0] }, svg(ICON.prev), back[0]), h("b", title), stat);
  const talk = talker(who, { cls: ".lead", slot: acts, max, size: 84, head: h("div.strip", h("span.who", h("b", name))) }), board = new Board({ orientation: side ?? "w" });
  const col = h("div.col-board", h("div.board-row.nobar", h("div.holder", board.el)), underBoard(q.el, false), dots), aside = h("aside.col-side", acts, nav);
  root.append(h("section.game.talking-game.trainer", crumb, talk.el, col, aside)); document.body.classList.add("in-game");
  return { talk, board, acts, nav, stat, q, dots, aside, crumb, destroy() { talk.stop(); document.body.classList.remove("in-game"); analyst().cancel(); board.destroy(); } };
}

/**
 * @param o who, name : personnage ; back : [libellé, fonction] ; title ; fen ; side : camp de l'élève ; last : dernier coup [de, vers] ;
 *   steps : coups de parseLine() ; intro : [textes] ; outro : [textes] ; guide : vrai pour montrer chaque coup par une flèche ;
 *   loss : perte mesurée des coups de l'élève qui ne sont pas les meilleurs, { coup: points } ; other : phrase dite quand l'élève joue un autre bon coup ; aside : contenu ajouté sous les commandes ; say(step, i) : texte d'un coup, sinon son commentaire ; done() : boutons de fin ; onDone(sansAide).
 */
export function scene(root, o) {
  const st = stage(root, { ...o, info: "" }), { talk, board, nav, q } = st, foe = o.side === "w" ? "b" : "w", steps = o.steps, mineTotal = steps.filter((s) => s.color === o.side).length;
  if (!mineTotal) st.stat.hidden = true; let at = 0, alive = true, token = 0, helped = false, hints = 0, pending = null, errors = 0;
  board.onMove = played;
  const line = (s, i) => (o.say ? o.say(s, i) : s.comment) || "", fenAt = (k) => (k ? steps[k - 1].fen : o.fen), turn = () => steps[at]?.color === o.side;
  const kind = (s) => ({ "!!": "brilliant", "!": "great", "?!": "inaccuracy", "?": "mistake", "??": "blunder" })[s.glyph] ?? "best";
  function draw(movable = turn()) {
    const s = steps[at - 1]; board.set({ fen: fenAt(at), lastMove: s ? [s.from, s.to] : o.last, movable: movable ? o.side : null }); board.arrows(movable && o.guide && steps[at] ? [[steps[at].from, steps[at].to]] : []);
    swap(st.dots, steps.map((x, k) => h("i" + (k < at ? ".on" : "") + (x.color === o.side ? ".me" : "")))); const n = steps.slice(0, at).filter((x) => x.color === o.side).length; st.stat.textContent = `${Math.min(n + 1, mineTotal)} / ${mineTotal}`; tools();
  }
  const tools = () => swap(nav, iconBtn("prev", "Coup précédent", backOne), iconBtn("bulb", "Indice", hint), iconBtn("next", "Suite", forward, ".primary"));
  /** Avance d'un cran : phrase suivante, réponse adverse, ou coup joué à la place de l'élève. */
  function forward() {
    if (talk.busy || talk.waiting) return talk.step(); if (pending) return pending();
    if (at >= steps.length) return; if (!turn()) return reply(); if (!o.guide) helped = true; right(!o.guide);
  }
  function backOne() { token++; pending = null; hints = 0; if (!at) return; at--; while (at > 0 && steps[at].color !== o.side) at--; if (steps[at].color !== o.side) at = 0; board.clearBadges(); q.clear(); draw(); if (!at) return start(); const s = steps[at - 1]; talk.say(line(s, at - 1) || "À toi."); if (!turn()) wait(500).then(reply); }
  async function hint() {
    if (!turn() || pending) return forward(); const s = steps[at]; hints++; helped = true; const p = new Chess(s.before).get(s.from).type, name = { p: "un pion", n: "un cavalier", b: "un fou", r: "une tour", q: "la dame", k: "le roi" }[p];
    board.arrows([hints === 1 ? [s.from, undefined, "plan"] : [s.from, s.to]]); talk.say(hints === 1 ? `C'est ${name} qui joue. Cherche sa case.` : `Joue ${san(s.san)}.`);
  }
  function start() {
    at = 0; board.clearBadges(); draw(); const t = ++token, foeFirst = !turn(), go = () => { if (t !== token || !alive) return; pending = null; talk.rest(); reply(); };
    pending = foeFirst ? go : null; talk.say(o.intro, { more: foeFirst ? go : undefined }); if (foeFirst) talk.spoken(9000).then(() => wait(900)).then(() => pending === go && !talk.waiting && go());
  }
  /** Bon coup : le personnage l'explique, puis répond. */
  async function right(auto) {
    const s = steps[at], t = ++token; moveSound(s); at++; hints = 0; board.clearBadges(); draw(false); board.badge(s.to, kind(s)); if (!auto) { sound(kind(s), 0.1); q.raw(moveAccuracy(o.loss?.[s.san] ?? 0), o.loss?.[s.san] ? "good" : kind(s), `${san(s.san)}, le coup ${o.loss ? "du livre" : "de la leçon"}`); } else q.clear();
    const text = line(s, at - 1), next = steps[at], more = () => { if (t !== token || !alive) return; pending = null; talk.rest(); next ? reply() : end(); };
    pending = more; if (text) talk.say(text, { more }); else if (next) talk.think(); else return more();
    // Une réponse sans commentaire se joue seule ; sinon le personnage attend que l'élève ait fini de lire.
    if (!next || (text && line(next, at))) return;
    await talk.spoken(9000); await wait(500); if (pending === more && !talk.waiting) more();
  }
  function reply() {
    const s = steps[at], t = ++token; if (!s) return end(); moveSound(s); at++; board.clearBadges(); draw(); if (s.glyph.includes("?")) board.badge(s.to, kind(s), { quiet: true });
    const text = line(s, at - 1);
    if (at >= steps.length) { const go = () => { if (t === token) { pending = null; end(); } }; pending = go; return text ? talk.say(text, { more: go }) : go(); }
    if (text) talk.say(text); else if (talk.el.dataset.mood === "think" || talk.el.classList.contains("quiet")) talk.say(`${san(s.san)}. À toi.`);
  }
  async function played(m) {
    const s = steps[at]; if (!s || !turn()) return draw(false); pending = null;
    if (m.san === s.san || (m.san.endsWith("#") && s.san.endsWith("#"))) return right(false);
    const t = ++token, before = fenAt(at); errors++; const track = new Track("normal", before); track.push(m.san); moveSound(m); board.arrows([]); board.clearBadges(); board.set({ fen: track.chess.fen(), lastMove: [m.from, m.to] }); q.wait(); talk.think();
    const v = await track.verdict(0); if (!alive || t !== token) return; const undo = () => { if (t !== token) return; token++; board.clearBadges(); draw(); };
    if (!v) return undo(); q.set(v); board.badge(m.to, weak(v.kind) ? v.kind : "good"); sound(weak(v.kind) ? "miss" : "good", 0.05);
    const again = [["Reprendre", () => { undo(); talk.say("À toi."); }, ".primary"], ["Montre-moi", () => { undo(); helped = true; board.arrows([[s.from, s.to]]); talk.say(`Joue ${san(s.san)}.`); }]];
    const book = o.loss?.[s.san] ?? 0;
    if (book ? v.loss < book : v.kind === "best" || v.loss < 0.5) return talk.say(`${san(m.san)} : Stockfish ${book ? "le préfère même au coup joué" : "l'aime autant"}. Mais ici, on suit la leçon. Cherche l'autre coup.`, { actions: again });
    if (!weak(v.kind) && v.loss <= 5) return talk.say(`${san(m.san)} est jouable. ${o.other ?? "Mais il y a plus fort ici, ou plus simple."} Cherche encore.`, { actions: again });
    talk.say(tell(v, { pov: o.side, speaker: foe }).pages, { actions: again, mood: v.kind === "blunder" ? "shout" : "" });
  }
  function end() { board.arrows([]); board.set({ fen: fenAt(steps.length), lastMove: steps.length ? [steps.at(-1).from, steps.at(-1).to] : null }); sound("win"); st.stat.textContent = "terminé"; const clean = !helped && !errors; o.onDone?.(clean); talk.say(typeof o.outro === "function" ? o.outro(clean) : o.outro, { actions: [...(o.done?.(clean) ?? []), ["Recommencer", () => { helped = false; errors = 0; q.clear(); start(); }]] }); }
  if (o.aside) st.aside.append(...[o.aside].flat().filter(Boolean)); start();
  const keys = (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === "ArrowRight") forward(); if (e.key === "ArrowLeft") backOne(); }; addEventListener("keydown", keys);
  return { ...st, destroy() { alive = false; token++; removeEventListener("keydown", keys); st.destroy(); } };
}
/** Phrase calculée pour un coup sans commentaire : « tu » pour l'élève, « je » pour le personnage. */
export const spoken = (texts, s, side) => texts.map((t) => voiced(t.replace(/^Ce coup ne donne ni échec ni prise\. (?:Il p(?=répare))?/, (x) => (x.endsWith("Il p") ? "P" : "")), { speaker: side === "w" ? "b" : "w", actor: s.color === side ? "tu" : "je" })).join(" ");
export { moveLabel };
