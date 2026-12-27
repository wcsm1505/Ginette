// Écran « Finales » : chaque finale est une leçon (démonstration commentée) puis un exercice contre Stockfish.
import { h, swap, plural, svg, ICON } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { moveSound, sound } from "./sound.js";
import { ENDGAMES } from "../../data/endgames.js";
import { ENDGAME_LESSONS } from "../../data/endgame-lessons.js";
import { analyst } from "../engine/stockfish.js";
import { winPct } from "../core/evaluation.js";
import { parseLine } from "../core/lesson-parse.js";
import { purpose, whyReply, endgameWhy } from "../core/teach.js";
/** Raisons de finale d'abord ; les effets généraux complètent quand elles manquent. */
const reasons = (fen, sanMove, pov) => { const a = endgameWhy(fen, sanMove, { pov }), b = purpose(fen, sanMove, { pov }), key = b.filter((t) => /échec|Prend|Attaque|abri|interpose/i.test(t)); return [...a, ...(a.length || key.length ? key : b)].slice(0, 3); };
import { Track } from "./annotate.js";
import { pageHead, verdictCard, iconBtn, sect, ol, ul } from "./parts.js";
import { stepper } from "./stepper.js";
import { mini } from "./openings-view.js";
import { san } from "../core/notation.js";
import { go } from "./router.js";
const LEVEL = ["", "Finales essentielles", "Finales utiles", "Finales avancées"], goalText = (g) => (g.goal === "win" ? "Gagner" : `Tenir la nulle pendant ${g.max} coups`);
const LEVEL_WHY = ["", "À savoir avant toutes les autres : elles décident les parties à tous les niveaux.", "Elles permettent de savoir quels échanges accepter.", "Plus rares et plus longues. À travailler quand les autres sont acquises."];
const order = [...ENDGAMES].sort((a, b) => a.level - b.level), noOf = (g) => order.indexOf(g) + 1;

export function endgamesView(root, param) {
  const play = param?.endsWith("-exercice"), g = ENDGAMES.find((x) => x.id === (play ? param.slice(0, -9) : param));
  if (g) return play ? exercise(root, g) : lesson(root, g);
  root.append(pageHead("Finales", "Une finale est une position où il reste peu de pièces. Son résultat exact est connu : gain ou nulle. Ces douze positions servent de référence pour toutes les autres.", { image: "finales" }),
    h("div.two", sect("Pourquoi les étudier", ul(["Tu sais à l'avance si un échange de pièces mène à une position gagnée, nulle ou perdue.", "Avec peu de pièces, chaque coup compte : une seule imprécision transforme un gain en nulle.", "Le roi devient une pièce active : c'est une façon de jouer différente du milieu de partie."])),
      sect("Comment travailler", ol(["Lis la méthode de la leçon.", "Parcours la démonstration, commentée coup par coup.", "Fais l'exercice : même position, contre Stockfish, qui joue les meilleurs coups.", "Refais l'exercice jusqu'à réussir sans indice, dans le nombre de coups indiqué."]))));
  for (const l of [1, 2, 3]) root.append(h("section.sect", h("h2", LEVEL[l]), h("p.sub", LEVEL_WHY[l]), h("div.lessons", order.filter((g) => g.level === l).map((g) => h("button.lesson", { onclick: () => go("finales", g.id) }, mini(g.fen, g.side), h("span.lt", h("b", `${noOf(g)}. ${g.name}`), h("span.sub", `Objectif : ${goalText(g).toLowerCase()}`), h("span.desc", ENDGAME_LESSONS[g.id].why), S.endgames[g.id] ? h("small.done", `Exercice réussi ${S.endgames[g.id]} fois`) : null))))));
}
function lesson(root, g) {
  const L = ENDGAME_LESSONS[g.id], next = order[noOf(g)], steps = parseLine(L.demo, g.fen), side = g.side === "w" ? "Blancs" : "Noirs";
  const demo = stepper({ fen: g.fen, sans: steps.map((s) => s.san), pov: g.side, note: (s, i) => (steps[i].comment ? [steps[i].comment] : s.color === g.side ? reasons(s.before, s.san, g.side) : [whyReply(s.before, s.san, { pov: g.side }), ...endgameWhy(s.before, s.san, { pov: g.side })]),
    intro: [h("p", `Tu as les ${side} et c'est à toi de jouer. Résultat théorique : ${g.goal === "win" ? "gain" : "partie nulle"}.`), h("p", "Avance avec la flèche. Les coups importants sont commentés.")] });
  const train = (cls = "") => h("button" + cls, { onclick: () => go("finales", g.id + "-exercice") }, "Faire l'exercice");
  root.append(pageHead(g.name, null, { no: `Finale ${noOf(g)}`, back: h("button.back", { onclick: () => go("finales") }, svg(ICON.prev), "Finales") }),
    sect("1. À quoi ça sert", h("p.def", L.why)), sect("2. Méthode", ol(g.text)), sect("3. Démonstration", demo.el), h("div.two", sect("4. Erreurs fréquentes", ul(L.pieges)), sect("5. À retenir", h("p.keep", L.retenir))),
    sect("6. Exercice", h("p", `${goalText(g)} contre Stockfish${g.goal === "win" ? `, en ${g.max} coups environ` : ""}. ${S.endgames[g.id] ? `Déjà réussi ${S.endgames[g.id]} fois.` : "Pas encore réussi."}`), h("div.row", train(".primary"), next ? h("button", { onclick: () => go("finales", next.id) }, `Finale ${noOf(g) + 1} : ${next.name}`) : null)));
  return () => demo.destroy();
}
function exercise(root, g) {
  let track = new Track("normal", g.fen), alive = true, over = false, gen = 0, count = 0, helped = false;
  const board = new Board({ orientation: g.side, onMove: user }), card = h("div.verdict-slot", { "aria-live": "polite" }), nav = h("div.tools"), info = h("span"), L = ENDGAME_LESSONS[g.id];
  root.append(h("section.game.trainer", h("div.col-board", h("div.crumb", h("button.back", { onclick: () => go("finales", g.id) }, svg(ICON.prev), "Leçon"), h("b", g.name), info), h("div.board-row.nobar", h("div.holder", board.el))), h("aside.col-side", card, nav, h("section.panel", h("h2", "Méthode"), ol(g.text)))));
  document.body.classList.add("in-game");
  const draw = () => { const m = track.moves.at(-1); board.set({ fen: track.chess.fen(), lastMove: m && [m.from, m.to], movable: !over && track.turn === g.side ? g.side : null }); info.textContent = `Coup ${count}${g.goal === "win" ? "" : " / " + g.max}`; };
  const plain = (t, ...ps) => swap(card, h("div.verdict.plain", h("div.vt", h("h3", t), ps.filter(Boolean).map((p) => h("p", p)))));
  function start() { gen++; over = helped = false; count = 0; track = new Track("normal", g.fen); board.clearBadges(); board.arrows([]); draw(); analyst().get(g.fen, "normal"); plain(`Trait aux ${g.side === "w" ? "Blancs" : "Noirs"} : ${goalText(g).toLowerCase()}`, g.text[0], g.goal === "win" ? `Une bonne exécution prend environ ${plural(g.max, "coup")}.` : "Un seul coup faux suffit à perdre. Je t'arrête dès que la nulle n'est plus tenue."); tools(); }
  const tools = () => swap(nav, iconBtn("undo", "Reprendre", () => { if (!track.ply) return; gen++; over = false; track.pop(track.turn === g.side ? 2 : 1); count = Math.max(0, count - 1); board.clearBadges(); board.arrows([]); swap(card); draw(); }), iconBtn("bulb", "Indice", async () => { const f = track.chess.fen(), l = await analyst().get(f, "normal"); if (!l?.[0] || over || f !== track.chess.fen()) return; helped = true; const u = l[0].uci, m = new Track("normal", f).push({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); board.arrows([[m.from, m.to]]); plain(`Indice : ${san(m.san)}`, ...reasons(f, m.san, g.side), "Compare avec la méthode ci-dessous."); }), h("button", { onclick: start }, "Recommencer"));
  async function user(m) {
    const t = ++gen, before = track.chess.fen(); board.clearBadges(); board.arrows([]); track.push(m.san); moveSound(m); count++; draw(); const c = track.chess, i = track.ply - 1;
    if (c.isCheckmate()) return end(true, "Échec et mat."); if (c.isGameOver()) return end(g.goal === "draw", c.isStalemate() ? "Pat : l'adversaire n'a aucun coup légal et n'est pas en échec. La partie est nulle." : "Partie nulle.");
    const v = await track.verdict(i); if (!alive || t !== gen || !v) return;
    const p = winPct(v.score),
      // Une nulle théorique est évaluée près de 0 ; les mats élémentaires valent au moins +2 même à faible profondeur.
      lost = g.goal === "win" ? p < 60 && v.winBefore >= 60 : p < 25 && v.winBefore >= 25, kind = lost ? "blunder" : v.loss > 5 ? v.kind : v.isBest ? "best" : "good"; board.badge(v.to, kind);
    if (lost) { sound("blunder", 0.1); over = true; draw(); return verdictCard(card, { ...v, kind: "blunder" }, { ply: i, pov: g.side, blocks: [{ label: "Pourquoi ce coup est mauvais", text: [g.goal === "win" ? "Le gain a disparu : avec les meilleurs coups, la position est maintenant nulle." : "La nulle a disparu : avec les meilleurs coups, la position est maintenant perdue."] }, ...(v.best ? [{ label: `Il fallait jouer ${san(v.best.san)}`, text: [...reasons(before, v.best.san, g.side), `Suite : ${v.best.line}.`] }] : []), { label: "À retenir", text: [], rule: [L.retenir, null] }], actions: [["Reprendre ce coup", () => { gen++; over = false; track.pop(1); count--; board.clearBadges(); swap(card); draw(); }, ".primary"]] }); }
    plain(`${san(m.san)} : ${kind === "best" ? "le meilleur coup" : kind === "good" ? "le résultat est conservé" : "le résultat est conservé, mais il y avait plus rapide"}`, ...reasons(before, m.san, g.side), kind !== "best" && v.best ? `Stockfish préfère ${san(v.best.san)}.` : null);
    if (g.goal === "draw" && count >= g.max) return end(true, "La nulle est tenue.");
    const l = await track.lines(track.ply); if (!alive || t !== gen || !l?.length) return; await new Promise((r) => setTimeout(r, 350)); if (!alive || t !== gen) return;
    const u = l[0].uci, r = track.push({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); moveSound(r); draw();
    if (track.chess.isCheckmate()) return end(false, "Stockfish mate."); if (track.chess.isGameOver()) end(g.goal === "draw", "Partie nulle.");
  }
  function end(ok, why) { over = true; draw(); sound(ok ? "win" : "lose", 0.3); const alone = ok && !helped; if (alone) { S.endgames[g.id] = (S.endgames[g.id] ?? 0) + 1; save(); tally("endgames"); } const next = order[noOf(g)]; plain(ok ? "Objectif atteint" : "Objectif manqué", `${why} ${plural(count, "coup")}${g.goal === "win" && ok && count > g.max ? `, contre ${g.max} environ avec la méthode. Refais-la plus vite.` : "."}`, ok && helped ? "Tu as utilisé un indice : recommence sans aide pour valider l'exercice." : null, `À retenir : ${L.retenir}`); swap(nav, h("button" + (alone ? "" : ".primary"), { onclick: start }, "Recommencer"), alone && next ? h("button.primary", { onclick: () => go("finales", next.id) }, "Finale suivante") : h("button", { onclick: () => go("finales", g.id) }, "Relire la leçon")); }
  start();
  return () => { alive = false; gen++; document.body.classList.remove("in-game"); analyst().cancel(); board.destroy(); };
}
