// Écran « Bulletin » : notes par matière, points faibles mesurés, parties et sauvegarde.
import { h, add, plural, fmt, dialog, toast, copy } from "./dom.js";
import { S, replaceAll } from "./store.js";
import { band } from "../core/elo.js";
import { characterById } from "../core/characters.js";
import { sect } from "./parts.js";
import { fold } from "./speak.js";
import { guideHead, options } from "./guide-view.js";
import { lower1 } from "./today.js";
import { avatar } from "./avatars.js";
import { lineChart } from "./chart.js";
import { phaseStats } from "./games.js";
import { Chess } from "../../vendor/chess.js";
import { CHAPTERS } from "../../data/tactics.js";
import { LESSONS } from "../../data/lessons.js";
import { ENDGAMES } from "../../data/endgames.js";
import { markOf, mark } from "./tactics-view.js";
import { resultText, importPanel } from "./review.js";
import { isDue } from "../core/srs.js";
import { levelCard } from "./play.js";
import { go } from "./router.js";

const fensOf = (g) => { const c = new Chess(), f = [c.fen()]; for (const m of g.moves) { c.move(m); f.push(c.fen()); } return f; };
const PHASE = { ouverture: ["ouverture", "ouvertures", "Travailler les ouvertures"], milieu: ["milieu de partie", "tactique", "Travailler la tactique"], finale: ["finale", "finales", "Travailler les finales"] };
const appreciation = (n) => (n === null ? "Pas encore évalué." : n >= 16 ? "Acquis." : n >= 12 ? "En bonne voie." : n >= 8 ? "À consolider." : "À travailler en priorité.");
/** Notes sur 20, matière par matière. Une matière sans donnée n'entre pas dans la moyenne. */
export function grades() {
  const acc = S.games.filter((g) => g.color && g.acc).slice(0, 10).map((g) => g.acc[g.color === "b" ? 1 : 0]).filter((x) => x !== null && x !== undefined);
  const nL = LESSONS.reduce((a, L) => a + L.lines.length, 0), known = Object.values(S.lines).filter((c) => c.box > 0).length, th = CHAPTERS.map((c) => S.themes[c.id]).filter((s) => s?.[1]), ok = th.reduce((a, s) => a + s[0], 0), all = th.reduce((a, s) => a + s[1], 0), fin = Object.keys(S.endgames).filter((k) => ENDGAMES.some((g) => g.id === k)).length;
  // Trois ouvertures suffisent pour jouer : la note maximale est atteinte avec 15 lignes sues.
  return [
    ["Parties", acc.length ? acc.reduce((a, x) => a + x, 0) / acc.length / 5 : null, acc.length ? `Précision moyenne ${Math.round(acc.reduce((a, x) => a + x, 0) / acc.length)} % sur ${plural(acc.length, "partie")}` : "Aucune partie analysée", "jouer", "Précision moyenne de tes 10 dernières parties, divisée par 5."],
    ["Ouvertures", known ? Math.min(20, (20 * known) / 15) : null, `${plural(known, "ligne")} sue${known > 1 ? "s" : ""} sur ${nL}`, "ouvertures", "20 × lignes sues / 15. Quinze lignes couvrent une ouverture avec les Blancs et deux défenses."],
    ["Tactique", all ? (20 * ok) / all : null, all ? `${ok} réussites sur ${all} essais, tous thèmes confondus` : "Aucun exercice fait", "tactique", "20 × réussites / essais. Un exercice qui contient deux thèmes compte pour les deux."],
    ["Finales", fin ? (20 * fin) / ENDGAMES.length : null, `${fin} sur ${ENDGAMES.length} réussie${fin > 1 ? "s" : ""}`, "finales", "20 × finales réussies sans indice / 12."],
  ];
}
export function progressView(root) {
  const ph = phaseStats(fensOf), rows = Object.entries(ph).filter(([, v]) => v[1] >= 5).map(([k, v]) => [k, v[0] / v[1], v[1], v[2]]), worst = [...rows].sort((a, b) => b[1] - a[1])[0], due = S.mistakes.filter((m) => isDue(m)).length;
  const weak = CHAPTERS.filter((c) => S.themes[c.id]?.[1] >= 4).sort((a, b) => markOf(a.id) - markOf(b.id))[0], max = Math.max(...rows.map((r) => r[1]), 1), G = grades(), have = G.filter((g) => g[1] !== null), mean = have.length ? have.reduce((a, g) => a + g[1], 0) / have.length : null;
  const lc = (s) => s.replace(/^./, (x) => x.toLowerCase());
  const todo = [
    due ? [`Revoir ${plural(due, "position")}`, "Les fautes de tes propres parties", () => go("tactique", "erreurs")] : null,
    worst ? [`${PHASE[worst[0]][2]}`, `Tu perds ${fmt(worst[1], 1)} points par coup en ${PHASE[worst[0]][0]}`, () => go(PHASE[worst[0]][1])] : null,
    weak && markOf(weak.id) < 16 ? [`Relire : ${lc(weak.name)}`, `${mark(markOf(weak.id))} / 20, ton chapitre le moins réussi`, () => go("tactique", weak.id)] : null,
    !S.games.length ? ["Jouer une partie", "Je mesurerai ensuite où tu perds des points", () => go("jouer")] : null,
    !S.puzzleCount ? ["Méthode de calcul", "Le premier chapitre de tactique", () => go("tactique", "methode")] : null].filter(Boolean);
  if (!todo.length) todo.push(["Contrôle mélangé", "Rien d'urgent. Dix positions pour vérifier.", () => go("tactique", "melange")]);
  const guide = guideHead("progres", { image: "progres" });
  add(root, [guide.el,
    sect("Notes", h("table.bulletin", h("thead", h("tr", h("th", "Matière"), h("th", "Note"), h("th", "Appréciation"))), h("tbody", G.map(([n, x, , to]) => h("tr", h("td", h("a", { href: "#" + to }, n)), h("td", x === null ? "—" : `${mark(x)} / 20`), h("td", appreciation(x)))), h("tr.total", h("td", "Moyenne"), h("td", mean === null ? "—" : `${mark(mean)} / 20`), h("td", mean === null ? "" : appreciation(mean))))),
      h("p", `Elo estimé : `, h("b", S.elo), ` (${band(S.elo).toLowerCase()}). Niveau tactique : `, h("b", S.puzzleElo), ".")),
    sect("À travailler maintenant", options(todo.slice(0, 3).map(([title, sub, f]) => ({ title, sub, go: f })))),
    S.eloLog.length > 1 ? sect("Ton Elo", lineChart(S.eloLog.slice(-60).map(([t, y]) => ({ y, label: new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) })), { name: "Elo" })) : null,
    S.games.length ? sect("Parties", h("ul.games", S.games.slice(0, 40).map((g) => { const ch = characterById(g.opp), a = g.acc?.[g.color === "b" ? 1 : 0]; return h("li", h("button", { onclick: () => go("analyse", g.id) }, h("span.pic", { html: avatar(g.opp, 40) }), h("span", h("b", g.color ? `${resultText(g)} contre ${ch ? lower1(ch.name) : g.color === "w" ? g.black ?? "—" : g.white ?? "—"}` : `${g.white ?? "Blancs"} – ${g.black ?? "Noirs"}`), h("small", `${new Date(g.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · ${plural(Math.ceil(g.moves.length / 2), "coup")}${a !== undefined && a !== null ? ` · précision ${Math.round(a)} %` : ""}`)))); }))) : null,
    rows.length ? fold("Dans quelle phase tu perds des points", h("div.bars", rows.map(([k, v, n, e]) => h("div", h("span", PHASE[k][0].replace(/^./, (c) => c.toUpperCase())), h("span.bar", { style: { "--v": v / max } }, h("i")), h("span", `${fmt(v, 1)} points`), h("small", `${plural(n, "coup")}, ${plural(e, "erreur")}`)))), h("p.sub", "Points d'espérance de gain perdus par coup, en moyenne, par rapport au meilleur coup, sur tes 30 dernières parties analysées.")) : null,
    fold("Comment ces notes sont calculées", h("ul.ideas", G.map(([n, , t, , how]) => h("li", h("b", n + " : "), how, " ", t, ".")), h("li", h("b", "Moyenne : "), "moyenne simple des matières déjà évaluées."), h("li", h("b", "Elo : "), "il varie après chaque partie de K × (résultat − score attendu). Le niveau tactique suit la même règle, chaque exercice jouant le rôle d'un adversaire.")), h("p", h("a", { href: "#methode" }, "Méthode et sources"))),
    importFold(), fold("Sauvegarde et réglage de l'Elo", h("p", "Tes données restent sur cet appareil. Copie-les pour les transférer sur un autre."), h("div.row", h("button", { onclick: () => copy(JSON.stringify(S), "Sauvegarde", "Sauvegarde copiée.") }, "Copier la sauvegarde"), h("button", { onclick: restore }, "Restaurer"), h("button", { onclick: () => { const box = h("div"); const dl = dialog("Modifier mon Elo", box); box.append(levelCard(() => { dl.close(); go("progres"); })); } }, "Modifier mon Elo")))]);
  return guide.destroy;
}
const importFold = () => { const box = h("div"); importPanel(box, false); return fold("Analyser une partie Chess.com ou Lichess", box); };
function restore() {
  const ta = h("textarea", { rows: 7, id: "restore" }), err = h("p.err", { role: "alert" });
  const d = dialog("Restaurer une sauvegarde", h("div", h("p", "Colle le texte copié. Il remplace les données actuelles de cet appareil."), ta, err, h("button.primary", { onclick: () => { try { const o = JSON.parse(ta.value); if (typeof o.elo !== "number" || !Array.isArray(o.games)) throw 0; replaceAll(o); d.close(); go("progres"); toast("Sauvegarde restaurée."); } catch { err.textContent = "Ce texte n'est pas une sauvegarde valide."; } } }, "Restaurer")));
}
