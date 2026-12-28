// Écran « Finales » : chaque finale est une démonstration jouée avec Humpty Dumpty, puis un exercice contre Stockfish.
import { h, add, swap, plural } from "./dom.js";
import { S, save, tally } from "./store.js";
import { moveSound, sound } from "./sound.js";
import { ENDGAMES } from "../../data/endgames.js";
import { ENDGAME_LESSONS } from "../../data/endgame-lessons.js";
import { analyst } from "../engine/stockfish.js";
import { winPct } from "../core/evaluation.js";
import { parseLine } from "../core/lesson-parse.js";
import { characterById } from "../core/characters.js";
import { purpose, whyReply, endgameWhy } from "../core/teach.js";
import { voiced, written } from "../core/speech.js";
import { san } from "../core/notation.js";
import { Track } from "./annotate.js";
import { iconBtn, mini, sect, ol, ul } from "./parts.js";
import { stage, scene, spoken } from "./scene.js";
import { fold } from "./speak.js";
import { guideHead, options } from "./guide-view.js";
import { endgameOrder as order, nextEndgame } from "./today.js";
import { go } from "./router.js";
/** Raisons de finale d'abord ; les effets généraux complètent quand elles manquent. */
const reasons = (fen, sanMove, pov) => { const a = endgameWhy(fen, sanMove, { pov }), b = purpose(fen, sanMove, { pov }), key = b.filter((t) => /échec|Prend|Attaque|abri|interpose/i.test(t)); return [...a, ...(a.length || key.length ? key : b)].filter((t) => !written(t)).slice(0, 3); };
const LEVEL = ["", "Finales essentielles", "Finales utiles", "Finales avancées"], goalText = (g) => (g.goal === "win" ? "Gagner" : `Tenir la nulle pendant ${g.max} coups`), TEACHER = characterById("ravi"), noOf = (g) => order.indexOf(g) + 1;
const lower = (t) => t.replace(/^\p{Lu}(?=\p{Ll}|')/u, (x) => x.toLowerCase());

export function endgamesView(root, param) {
  const play = param?.endsWith("-exercice"), g = ENDGAMES.find((x) => x.id === (play ? param.slice(0, -9) : param));
  if (g) return play ? exercise(root, g) : lesson(root, g);
  const n = nextEndgame(), done = Object.keys(S.endgames).length, again = done ? [...order].filter((x) => S.endgames[x.id]).sort((a, b) => S.endgames[a.id] - S.endgames[b.id])[0] : null, guide = guideHead("finales", { image: "finales" });
  add(root, [guide.el, options([{ fen: n.fen, side: n.side, title: n.name, sub: done ? "Finale suivante" : "La première à savoir", go: () => go("finales", n.id) }, again && again !== n ? { fen: again.fen, side: again.side, title: again.name, sub: "Refaire l'exercice, contre Stockfish", go: () => go("finales", again.id + "-exercice") } : null]),
    [1, 2, 3].map((l) => h("section.sect", h("h2", LEVEL[l]), h("div.tiles", order.filter((x) => x.level === l).map((x) => h("button.tile" + (S.endgames[x.id] ? ".did" : ""), { onclick: () => go("finales", x.id) }, mini(x.fen, x.side), h("b", x.name), h("small", x.goal === "win" ? "gagner" : "tenir la nulle")))))),
    fold("Méthode : pourquoi étudier les finales", sect("Pourquoi", ul(["Tu sais à l'avance si un échange de pièces mène à une position gagnée, nulle ou perdue.", "Avec peu de pièces, chaque coup compte : une seule imprécision transforme un gain en nulle.", "Le roi devient une pièce active : c'est une façon de jouer différente du milieu de partie."])),
      sect("Comment travailler", ol(["Joue la démonstration avec Humpty Dumpty.", "Fais l'exercice : même position, contre Stockfish, qui joue les meilleurs coups.", "Refais-le jusqu'à réussir sans indice, dans le nombre de coups indiqué."])))]);
  return guide.destroy;
}
const folds = (g, L) => [fold("Méthode", ol(g.text)), fold("Erreurs fréquentes", ul(L.pieges)), fold("À quoi ça sert", h("p", L.why))];
function lesson(root, g) {
  const L = ENDGAME_LESSONS[g.id], steps = parseLine(L.demo, g.fen), train = ["Faire l'exercice", () => go("finales", g.id + "-exercice"), ".primary"];
  return scene(root, { who: TEACHER.id, name: TEACHER.name, back: ["Finales", () => go("finales")], title: g.name, fen: g.fen, side: g.side, steps, guide: true,
    intro: [`Tu as les ${g.side === "w" ? "Blancs" : "Noirs"}. ${g.goal === "win" ? "Cette position se gagne toujours." : "Cette position est nulle, si tu joues juste."} Suis les flèches.`],
    say: (s) => s.comment || (s.color === g.side ? spoken(reasons(s.before, s.san, g.side).slice(0, 1), s, g.side) : ""),
    outro: [`À retenir : ${lower(L.retenir)}`, "À toi, sans flèches. Stockfish joue contre toi."], done: () => [train],
    aside: [h("button.link", { onclick: train[1] }, "Passer à l'exercice"), ...folds(g, L)] }).destroy;
}
function exercise(root, g) {
  let track = new Track("normal", g.fen), alive = true, over = false, gen = 0, count = 0, helped = false; const L = ENDGAME_LESSONS[g.id], foe = g.side === "w" ? "b" : "w";
  const st = stage(root, { who: TEACHER.id, name: TEACHER.name, back: ["Leçon", () => go("finales", g.id)], title: g.name, side: g.side }), { board, talk, nav, q } = st;
  board.onMove = user; st.aside.append(...folds(g, L));
  const say = (t, actions, mood) => talk.say(t, { actions, mood }), tu = (a) => a.map((t) => voiced(t, { speaker: foe, actor: "tu" }));
  const draw = () => { const m = track.moves.at(-1); board.set({ fen: track.chess.fen(), lastMove: m && [m.from, m.to], movable: !over && track.turn === g.side ? g.side : null }); st.stat.textContent = `Coup ${count}${g.goal === "win" ? "" : " / " + g.max}`; };
  function start() { gen++; over = helped = false; count = 0; track = new Track("normal", g.fen); board.clearBadges(); board.arrows([]); q.clear(); draw(); analyst().get(g.fen, "normal"); say([g.goal === "win" ? `Gagne en ${plural(g.max, "coup")} environ. Stockfish se défend.` : `Tiens la nulle pendant ${plural(g.max, "coup")}. Je t'arrête si elle s'échappe.`]); tools(); }
  const undo = (n) => { gen++; over = false; track.pop(n); count = Math.max(0, count - 1); board.clearBadges(); board.arrows([]); q.clear(); draw(); tools(); say("La position est revenue. À toi."); };
  const tools = () => swap(nav, [iconBtn("undo", "Reprendre", () => track.ply && undo(track.turn === g.side ? 2 : 1)), iconBtn("bulb", "Indice", async () => { const f = track.chess.fen(), l = await analyst().get(f, "normal"); if (!l?.[0] || over || f !== track.chess.fen()) return; helped = true; const u = l[0].uci, m = new Track("normal", f).push({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); board.arrows([[m.from, m.to]]); say(`Joue ${san(m.san)}. ${tu(reasons(f, m.san, g.side))[0] ?? ""}`); }), h("button", { onclick: start }, "Recommencer")]);
  async function user(m) {
    const t = ++gen, before = track.chess.fen(); board.clearBadges(); board.arrows([]); track.push(m.san); moveSound(m); count++; draw(); const c = track.chess, i = track.ply - 1;
    if (c.isCheckmate()) return end(true, "Échec et mat."); if (c.isGameOver()) return end(g.goal === "draw", c.isStalemate() ? "Pat : l'adversaire n'a aucun coup légal et n'est pas en échec. La partie est nulle." : "Partie nulle.");
    q.wait(); const v = await track.verdict(i); if (!alive || t !== gen || !v) return;
    const p = winPct(v.score),
      // Une nulle théorique est évaluée près de 0 ; les mats élémentaires valent au moins +2 même à faible profondeur.
      lost = g.goal === "win" ? p < 60 && v.winBefore >= 60 : p < 25 && v.winBefore >= 25, kind = lost ? "blunder" : v.loss > 5 ? v.kind : v.isBest ? "best" : "good"; board.badge(v.to, kind);
    if (lost) q.raw(0, "blunder", `${san(m.san)}, le résultat change`); else if (kind === "best") q.raw(100, "best", `${san(m.san)}, le meilleur coup`); else q.set(v, san(m.san));
    if (lost) { sound("blunder", 0.1); over = true; draw(); return say([g.goal === "win" ? "Aïe ! Le gain vient de tomber du mur. Maintenant, c'est nulle." : "Aïe ! La nulle est tombée du mur. Maintenant, c'est perdu.", v.best ? `Il fallait jouer ${san(v.best.san)}. ${tu(reasons(before, v.best.san, g.side)).slice(0, 2).join(" ")}` : null, `À retenir : ${lower(L.retenir)}`], [["Reprendre ce coup", () => undo(1), ".primary"]], "shout"); }
    const why = tu(reasons(before, m.san, g.side))[0]; if (kind !== "best" && v.loss > 5 && v.best) say(`Ça tient, mais ${san(v.best.san)} allait plus vite.`); else if (why) say(why); else talk.hush();
    if (g.goal === "draw" && count >= g.max) return end(true, "La nulle est tenue.");
    const l = await track.lines(track.ply); if (!alive || t !== gen || !l?.length) return; await new Promise((r) => setTimeout(r, 350)); if (!alive || t !== gen) return;
    const u = l[0].uci, r = track.push({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); moveSound(r); draw();
    if (track.chess.isCheckmate()) return end(false, "Stockfish mate."); if (track.chess.isGameOver()) end(g.goal === "draw", "Partie nulle.");
  }
  function end(ok, why) {
    over = true; draw(); sound(ok ? "win" : "lose", 0.3); const alone = ok && !helped, next = order[noOf(g)]; if (alone) { S.endgames[g.id] = (S.endgames[g.id] ?? 0) + 1; save(); tally("endgames"); }
    say([`${why} ${plural(count, "coup")}${g.goal === "win" && ok && count > g.max ? `, contre ${g.max} environ avec la méthode.` : "."}`, ok && helped ? "Tu as pris un indice. Refais-la sans aide pour la valider." : null, ok ? null : `À retenir : ${lower(L.retenir)}`], [...(alone && next ? [[next.name, () => go("finales", next.id), ".primary"]] : []), ["Recommencer", start, alone ? "" : ".primary"]]);
  }
  start();
  return () => { alive = false; gen++; st.destroy(); };
}
