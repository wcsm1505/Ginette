// Écran « Finales » : positions théoriques à jouer contre Stockfish.
import { h, swap, plural, svg, ICON } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { moveSound, sound } from "./sound.js";
import { ENDGAMES } from "../../data/endgames.js";
import { analyst } from "../engine/stockfish.js";
import { winPct } from "../core/evaluation.js";
import { Track } from "./annotate.js";
import { pageHead, verdictCard, iconBtn } from "./parts.js";
import { mini } from "./openings-view.js";
import { san } from "../core/notation.js";
import { go } from "./router.js";
const LEVEL = ["", "Essentiel", "Utile", "Avancé"], goalText = (g) => (g.goal === "win" ? "Gagner" : `Tenir la nulle ${g.max} coups`);

export function endgamesView(root, id) {
  const g = ENDGAMES.find((x) => x.id === id); if (g) return play(root, g);
  root.append(pageHead("Finales", "Des positions dont le résultat est connu. Tu dois l'obtenir contre Stockfish, qui joue les meilleurs coups.", { piece: "king" }),
    h("div.lessons", ENDGAMES.map((g) => h("button.lesson", { onclick: () => go("finales", g.id) }, mini(g.fen, g.side), h("span.lt", h("b", g.name), h("span.sub", `${LEVEL[g.level]} · ${goalText(g)}`), h("span.desc", g.text[0]), S.endgames[g.id] ? h("small.done", `Réussie ${S.endgames[g.id]} fois`) : null)))));
}
function play(root, g) {
  let track = new Track("normal", g.fen), alive = true, over = false, gen = 0, count = 0;
  const board = new Board({ orientation: g.side, onMove: user }), card = h("div.verdict-slot", { "aria-live": "polite" }), nav = h("div.tools"), info = h("span");
  root.append(h("section.game.trainer", h("div.col-board", h("div.crumb", h("button.back", { onclick: () => go("finales") }, svg(ICON.prev), "Finales"), h("b", g.name), info), h("div.board-row.nobar", h("div.holder", board.el))), h("aside.col-side", card, nav, h("section.panel", h("h2", "Méthode"), h("ol.ideas", g.text.map((t) => h("li", t)))))));
  document.body.classList.add("in-game");
  const draw = () => { const m = track.moves.at(-1); board.set({ fen: track.chess.fen(), lastMove: m && [m.from, m.to], movable: !over && track.turn === g.side ? g.side : null }); info.textContent = `Coup ${count}${g.goal === "win" ? "" : " / " + g.max}`; };
  function start() { gen++; over = false; count = 0; track = new Track("normal", g.fen); board.clearBadges(); board.arrows([]); draw(); analyst().get(g.fen, "normal"); swap(card, h("div.verdict.plain", h("div.vt", h("h3", goalText(g)), h("p", `Tu as les ${g.side === "w" ? "Blancs" : "Noirs"}, à toi de jouer. Référence : ${plural(g.max, "coup")}.`)))); tools(); }
  const tools = () => swap(nav, iconBtn("undo", "Reprendre", () => { if (!track.ply) return; gen++; over = false; track.pop(track.turn === g.side ? 2 : 1); count = Math.max(0, count - 1); board.clearBadges(); board.arrows([]); swap(card); draw(); }), iconBtn("bulb", "Indice", async () => { const l = await analyst().get(track.chess.fen(), "normal"); if (l?.[0] && !over) board.arrows([[l[0].uci.slice(0, 2), l[0].uci.slice(2, 4)]]); }), h("button", { onclick: start }, "Recommencer"));
  async function user(m) {
    const t = ++gen; board.clearBadges(); board.arrows([]); track.push(m.san); moveSound(m); count++; draw(); const c = track.chess, i = track.ply - 1;
    if (c.isCheckmate()) return end(true, "Échec et mat."); if (c.isGameOver()) return end(g.goal === "draw", c.isStalemate() ? "Pat : la partie est nulle." : "Partie nulle.");
    const v = await track.verdict(i); if (!alive || t !== gen || !v) return;
    const p = winPct(v.score), 
      // Une nulle théorique est évaluée près de 0 ; les mats élémentaires valent au moins +2 même à faible profondeur.
      lost = g.goal === "win" ? p < 60 && v.winBefore >= 60 : p < 25 && v.winBefore >= 25, kind = lost ? "blunder" : v.loss > 5 ? v.kind : v.isBest ? "best" : "good"; board.badge(v.to, kind);
    if (lost) { sound("blunder", 0.1); over = true; draw(); return verdictCard(card, { ...v, kind: "blunder", text: [g.goal === "win" ? "Le gain théorique a disparu : la position est maintenant nulle." : "La nulle a disparu : la position est maintenant perdue.", ...(v.best ? [`${san(v.best.san)} conservait ${g.goal === "win" ? "le gain" : "la nulle"}.`] : [])] }, { ply: i, actions: [["Reprendre ce coup", () => { gen++; over = false; track.pop(1); count--; board.clearBadges(); swap(card); draw(); }, ".primary"]] }); }
    if (g.goal === "draw" && count >= g.max) return end(true, "La nulle est tenue.");
    const l = await track.lines(track.ply); if (!alive || t !== gen || !l?.length) return; await new Promise((r) => setTimeout(r, 350)); if (!alive || t !== gen) return;
    const u = l[0].uci, r = track.push({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); moveSound(r); draw();
    if (track.chess.isCheckmate()) return end(false, "Stockfish mate."); if (track.chess.isGameOver()) end(g.goal === "draw", "Partie nulle.");
  }
  function end(ok, why) { over = true; draw(); sound(ok ? "win" : "lose", 0.3); if (ok) { S.endgames[g.id] = (S.endgames[g.id] ?? 0) + 1; save(); tally("endgames"); } const next = ENDGAMES[ENDGAMES.indexOf(g) + 1]; swap(card, h("div.verdict.plain", h("div.vt", h("h3", ok ? "Objectif atteint" : "Objectif manqué"), h("p", `${why} ${plural(count, "coup")}${g.goal === "win" && ok && count > g.max ? `, référence ${g.max}. Refais-la plus vite.` : "."}`)))); swap(nav, h("button" + (ok ? "" : ".primary"), { onclick: start }, "Recommencer"), ok && next ? h("button.primary", { onclick: () => go("finales", next.id) }, "Finale suivante") : null); }
  start();
  return () => { alive = false; gen++; document.body.classList.remove("in-game"); analyst().cancel(); board.destroy(); };
}
