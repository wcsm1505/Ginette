// Écran « Analyse » : revue complète d'une partie, coup par coup.
import { h, swap, toast, copy } from "./dom.js";
import { S } from "./store.js";
import { Board } from "./board.js";
import { moveSound, sound } from "./sound.js";
import { Track, whiteScore } from "./annotate.js";
import { analyst } from "../engine/stockfish.js";
import { CLASSES, isError } from "../core/classify.js";
import { characterById, PROF } from "../core/characters.js";
import { weak } from "../core/coach.js";
import { tell } from "../core/tell.js";
import { talker } from "./speak.js";
import { moveLabel } from "../core/notation.js";
import { badgeSvg } from "./badges.js";
import { evalBar, qualityBar, underBoard, moveList, iconBtn, strip, eloOf, pct1 } from "./parts.js";
import { winGraph } from "./chart.js";
import { recordGame } from "./games.js";
import { Chess } from "../../vendor/chess.js";
import { lower1 } from "./today.js";
import { go } from "./router.js";

export const resultText = (g) => (g.res === undefined ? "" : g.res === 1 ? "Victoire" : g.res === 0 ? "Défaite" : "Nulle");
export function reviewView(root, id) {
  const g = S.games.find((x) => x.id === id) ?? S.games[0];
  if (!g) return importPanel(root);
  const ch = characterById(g.opp), me = g.color ?? "w", opp = me === "w" ? "b" : "w", names = g.color ? { [me]: "Toi", [opp]: ch?.name ?? ((opp === "w" ? g.white : g.black) || "Adversaire") } : { w: g.white ?? "Blancs", b: g.black ?? "Noirs" };
  const track = Track.from(g.moves, S.settings.level), N = track.ply; let alive = true, at = 0, line = null;
  const seen = !!g.color, foe = seen && ch ? ch : null, board = new Board({ orientation: me }), bar = evalBar(), q = qualityBar(); bar.flip(me);
  const top = strip({ name: foe ? names[opp] : PROF.name, sub: foe ? String(eloOf(ch)) : "", pic: false }), bottom = strip({ id: "me", name: names[me] });
  const acts = h("div.row.acts"), talk = talker(foe?.id ?? PROF.id, { cls: ".lead", size: 84, slot: acts, head: top.el }), openEl = h("p.opening"), list = moveList(goTo), summary = h("div.summary"), prog = h("progress", { max: N, value: 0 }), status = h("div.progress", h("span", "Analyse en cours"), prog);
  const values = Array(N + 1).fill(null); values[0] = 52;
  const graph = winGraph({ values, marks: () => track.verdicts.map((v, i) => v && (isError(v.kind) || v.kind === "brilliant" || v.kind === "great") && { i: i + 1, color: CLASSES[v.kind].color }).filter(Boolean), label: (i) => (i ? moveLabel(i - 1, track.moves[i - 1].san) : "Départ"), onPick: goTo });
  const nav = h("div.tools", iconBtn("first", "Début", () => goTo(0)), iconBtn("prev", "Précédent", () => goTo(at - 1)), iconBtn("next", "Suivant", () => goTo(at + 1)), iconBtn("last", "Fin", () => goTo(N)), iconBtn("flip", "Tourner", () => { board.flip(); bar.flip(board.orientation); }));
  root.append(h("section.game.talking-game.review", talk.el, h("div.col-board", h("div.board-row", bar.el, h("div.holder", board.el)), underBoard(q.el), bottom.el, nav), h("aside.col-side", acts, h("div.result", h("h2", g.color ? `${resultText(g)} contre ${lower1(names[opp])}` : `${names.w} – ${names.b}`), g.why ? h("p", `${g.why}. ${new Date(g.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`) : null), status, graph.el, openEl, list.el, summary, h("div.row", h("button", { onclick: copyPgn }, "Copier le PGN"), h("button", { onclick: () => go("progres") }, "Toutes les parties")))));
  document.body.classList.add("in-game");
  const keys = (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); goTo(at + d); } if (e.key === "Home") goTo(0); if (e.key === "End") goTo(N); };
  addEventListener("keydown", keys);

  function goTo(i) {
    i = Math.max(0, Math.min(N, i)); if (i === at + 1) moveSound(track.moves[i - 1]); at = i; line = null;
    const m = track.moves[i - 1], v = track.verdicts[i - 1];
    board.set({ fen: track.fens[i], lastMove: m && [m.from, m.to] }); board.clearBadges();
    if (v) { board.badge(v.to, v.kind); q.set(v); } else if (i) q.wait(); else q.clear();
    board.arrows(v?.best && (isError(v.kind) || v.kind === "inaccuracy") ? [[v.best.uci.slice(0, 2), v.best.uci.slice(2, 4)]] : []);
    if (v) { if (["brilliant", "blunder"].includes(v.kind)) sound(v.kind, 0.1); const x = tell(v, { pov: g.color ?? null, speaker: foe ? opp : null, full: weak(v.kind) }); talk.say(x.pages, { mood: v.kind === "blunder" ? "shout" : "", actions: v.best && weak(v.kind) ? [["Montre-moi", () => playLine(v)]] : [] }); }
    else if (i) talk.think(); else talk.say(seen ? "On revoit cette partie ? Avance avec les flèches, ou touche un creux de la courbe." : "Avance avec les flèches. La courbe donne l'espérance de gain des Blancs.");
    if (foe) top.captured(track.fens[i], opp); bottom.captured(track.fens[i], me); list.render(track, i); graph.update(i);
    const w = track.whiteWin(i); if (v) bar.set(v.color === "w" ? v.score : { cp: v.score.cp !== undefined ? -v.score.cp : undefined, mate: v.score.mate !== undefined ? -v.score.mate : undefined }); else if (w !== null) bar.set({ cp: 20 });
    import("../core/openings.js").then(({ openingBook }) => openingBook()).then((b) => { const n = b?.nameOf(track.fens.slice(0, i + 1)); if (alive) openEl.textContent = n ? `${n[1]} · ${n[0]}` : ""; });
  }
  async function playLine(v) {
    const token = (line = {}), l = await analyst().get(v.fenBefore, S.settings.level); if (!l || line !== token) return;
    const c = new Chess(v.fenBefore); board.clearBadges(); board.arrows([]); board.set({ fen: v.fenBefore });
    for (const u of l[0].pv.slice(0, 6)) { await new Promise((r) => setTimeout(r, 750)); if (!alive || line !== token) return; const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); moveSound(m); board.set({ fen: c.fen(), lastMove: [m.from, m.to] }); }
    toast("Fin de la variante. Touche un coup pour revenir à la partie.");
  }
  function drawSummary() {
    const count = (c, k) => track.verdicts.filter((v) => v?.color === c && v.kind === k).length;
    const mine = track.verdicts.map((v, i) => [v, i]).filter(([v]) => v && v.color === me && isError(v.kind)).sort((a, b) => b[0].loss - a[0].loss).slice(0, 3);
    swap(summary, h("h3", "Bilan"), h("table.counts", h("thead", h("tr", h("th", ""), h("th", names[me]), h("th", names[opp]))), h("tbody", h("tr.acc", h("td", "Précision"), h("td", pct1(track.accuracy(me))), h("td", pct1(track.accuracy(opp)))), Object.entries(CLASSES).filter(([k]) => count(me, k) + count(opp, k)).map(([k, c]) => h("tr", h("td", h("span.mb", { html: badgeSvg(k) }), c.plural), h("td", count(me, k)), h("td", count(opp, k)))))),
      mine.length ? [h("h3", "Les coups qui ont décidé la partie"), h("ul.key", mine.map(([v, i]) => h("li", h("button.link", { onclick: () => goTo(i + 1) }, moveLabel(i, v.san)), ` : ${v.text[0].replace(/^[A-ZÉÀ](?=[a-zéè])/, (c) => c.toLowerCase())}`)))] : null,
      g.color && mine.length ? h("button.primary", { onclick: () => go("tactique", "erreurs") }, "Retravailler mes erreurs") : null);
  }
  function copyPgn() { const c = track.chess; c.setHeader("White", names.w); c.setHeader("Black", names.b); c.setHeader("Result", g.res === undefined ? "*" : g.res === 0.5 ? "1/2-1/2" : (g.res === 1) === (me === "w") ? "1-0" : "0-1"); copy(c.pgn(), "PGN", "PGN copié."); }
  (async () => {
    for (let i = 0; i < N && alive; i++) { const v = await track.verdict(i); if (!alive) return; if (v) { values[i + 1] = track.whiteWin(i + 1); if (i === 0) values[0] = track.whiteWin(0); } prog.value = i + 1; if (i % 3 === 0) { graph.update(at); list.render(track, at); } if (at === i + 1) goTo(at); }
    if (!alive) return; status.remove(); recordGame(g, track); drawSummary(); graph.update(at); list.render(track, at);
  })();
  goTo(0);
  return () => { alive = false; talk.stop(); removeEventListener("keydown", keys); document.body.classList.remove("in-game"); analyst().cancel(); board.destroy(); };
}
export function importPanel(root, title = true) {
  const ta = h("textarea", { rows: 7, id: "pgn", placeholder: "1. e4 e5 2. Nf3 Nc6 …" }), err = h("p.err", { role: "alert" });
  const side = h("select", { id: "pgn-side" }, h("option", { value: "w" }, "Je joue les Blancs"), h("option", { value: "b" }, "Je joue les Noirs"), h("option", { value: "" }, "Je n'ai pas joué cette partie"));
  root.append(h("section.panel", title ? h("h2", "Analyser une autre partie") : null, h("p", "Colle le PGN d'une partie Chess.com ou Lichess (bouton « Partager », puis « PGN »)."), ta, h("div.row", side, h("button.primary", { onclick: () => {
    const c = new Chess(); try { c.loadPgn(ta.value.trim()); } catch { err.textContent = "Ce texte n'est pas un PGN lisible. Vérifie qu'il contient la liste des coups."; return; }
    const moves = c.history(); if (!moves.length || c.getHeaders().FEN) { err.textContent = "Aucun coup trouvé, ou la partie ne part pas de la position initiale."; return; }
    const H = c.getHeaders(), res = { "1-0": 1, "0-1": 0, "1/2-1/2": 0.5 }[H.Result], color = side.value || undefined, rec = { id: Date.now().toString(36), date: Date.now(), moves, white: H.White, black: H.Black, color, opp: "x", res: res === undefined || !color ? undefined : color === "w" ? res : 1 - res, why: "Partie importée" };
    recordGame(rec, null); go("analyse", rec.id);
  } }, "Analyser")), err));
}
