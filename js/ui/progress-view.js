// Écran « Progrès » : niveau, points faibles mesurés, parties et sauvegarde.
import { h, add, plural, fmt, dialog, toast, copy } from "./dom.js";
import { S, save, replaceAll, today } from "./store.js";
import { band } from "../core/elo.js";
import { characterById } from "../core/characters.js";
import { CLASSES } from "../core/classify.js";
import { pageHead, eloOf } from "./parts.js";
import { avatar } from "./avatars.js";
import { lineChart } from "./chart.js";
import { phaseStats } from "./games.js";
import { Chess } from "../../vendor/chess.js";
import { THEMES } from "../../data/themes.js";
import { resultText, importPanel } from "./review.js";
import { isDue } from "../core/srs.js";
import { levelCard } from "./play.js";
import { go } from "./router.js";

const fensOf = (g) => { const c = new Chess(), f = [c.fen()]; for (const m of g.moves) { c.move(m); f.push(c.fen()); } return f; };
const PHASE = { ouverture: ["ouverture", "ouvertures", "Ouvrir les cours"], milieu: ["milieu de partie", "tactique", "Faire des problèmes"], finale: ["finale", "finales", "Travailler les finales"] };
export function progressView(root) {
  const d = S.days[today()] ?? {}, ph = phaseStats(fensOf), rows = Object.entries(ph).filter(([, v]) => v[1] >= 5).map(([k, v]) => [k, v[0] / v[1], v[1], v[2]]), worst = [...rows].sort((a, b) => b[1] - a[1])[0], due = S.mistakes.filter((m) => isDue(m)).length;
  const weak = Object.entries(S.themes).filter(([t, v]) => v[1] >= 4 && THEMES[t]).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])[0], max = Math.max(...rows.map((r) => r[1]), 1);
  const todo = [
    due ? [`Tu as ${plural(due, "position")} à revoir, issues de tes propres erreurs.`, "Revoir mes erreurs", () => go("tactique", "erreurs")] : null,
    worst ? [`C'est en ${PHASE[worst[0]][0]} que tu perds le plus : ${fmt(worst[1], 1)} points d'espérance de gain par coup.`, PHASE[worst[0]][2], () => go(PHASE[worst[0]][1])] : null,
    weak ? [`Thème le moins réussi : ${THEMES[weak[0]][0].toLowerCase()}, ${Math.round((100 * weak[1][0]) / weak[1][1])} % de réussite.`, "Travailler ce thème", () => go("tactique", weak[0])] : null,
    !S.games.length ? ["Joue une première partie : l'application mesurera ensuite où tu perds des points.", "Jouer", () => go("jouer")] : null].filter(Boolean);
  add(root, [pageHead("Progrès", "Ce que tu maîtrises et ce qu'il faut travailler.", { piece: "queen" }), h("section.scores", h("div", h("span.big", S.elo), h("small", `Elo estimé · ${band(S.elo)}`)), h("div", h("span.big", S.puzzleElo), h("small", `Niveau tactique · ${plural(S.puzzleCount, "problème")}`)), h("div", h("span.big", Object.values(S.lines).filter((c) => c.box > 0).length), h("small", "lignes d'ouverture sues")), h("div", h("span.big", Object.keys(S.endgames).length), h("small", "finales réussies"))),
    h("div.two", h("section.panel", h("h2", "À travailler maintenant"), h("ul.todo", todo.map(([t, l, f], i) => h("li", h("p", t), h("button" + (i ? "" : ".primary"), { onclick: f }, l))))), h("section.panel", h("h2", "Aujourd'hui"), h("ul.today", [["games", "partie", 1], ["puzzles", "problème", 10], ["lines", "ligne d'ouverture", 2, "lignes d'ouverture"]].map(([k, one, goal, many]) => h("li" + ((d[k] ?? 0) >= goal ? ".ok" : ""), h("b", `${d[k] ?? 0} / ${goal}`), " ", goal > 1 ? many ?? one + "s" : one))), h("p.sub", "Programme conseillé : une partie analysée, dix problèmes, deux lignes. Environ trente minutes."))),
    S.eloLog.length > 1 ? h("section.panel", h("h2", "Ton Elo après chaque partie"), lineChart(S.eloLog.slice(-60).map(([t, y]) => ({ y, label: new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) })), { name: "Elo" })) : null,
    rows.length ? h("section.panel", h("h2", "Perte moyenne par coup, selon la phase"), h("div.bars", rows.map(([k, v, n, e]) => h("div", h("span", PHASE[k][0].replace(/^./, (c) => c.toUpperCase())), h("span.bar", { style: { "--v": v / max } }, h("i")), h("span", `${fmt(v, 1)} points`), h("small", `${plural(n, "coup")}, ${plural(e, "erreur")}`)))), h("p.sub", "Points d'espérance de gain perdus par rapport au meilleur coup. Mesuré sur tes 30 dernières parties analysées.")) : null,
    h("section.panel", h("h2", "Parties"), S.games.length ? h("ul.games", S.games.slice(0, 40).map((g) => { const ch = characterById(g.opp), a = g.acc?.[g.color === "b" ? 1 : 0]; return h("li", h("button", { onclick: () => go("analyse", g.id) }, h("span.pic", { html: avatar(g.opp, 40) }), h("span", h("b", g.color ? `${resultText(g)} contre ${ch ? `${ch.name} (${eloOf(ch)})` : g.color === "w" ? g.black ?? "—" : g.white ?? "—"}` : `${g.white ?? "Blancs"} – ${g.black ?? "Noirs"}`), h("small", `${new Date(g.date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · ${plural(Math.ceil(g.moves.length / 2), "coup")}${a !== undefined && a !== null ? ` · précision ${Math.round(a)} %` : ""}${g.k && g.color ? ` · ${plural(g.k.filter((k, i) => k === "blunder" && (i % 2 ? "b" : "w") === g.color).length, "gaffe")}` : ""}`)))); })) : h("p.sub", "Aucune partie enregistrée."))]);
  importPanel(root);
  root.append(h("section.panel", h("h2", "Sauvegarde"), h("p", "Tes données restent sur cet appareil. Copie-les pour les transférer sur un autre appareil."), h("div.row", h("button", { onclick: () => copy(JSON.stringify(S), "Sauvegarde", "Sauvegarde copiée.") }, "Copier la sauvegarde"), h("button", { onclick: restore }, "Restaurer"), h("button", { onclick: () => { const box = h("div"); const dl = dialog("Modifier mon Elo", box); box.append(levelCard(() => { dl.close(); go("progres"); })); } }, "Modifier mon Elo"), h("button", { onclick: () => go("methode") }, "Méthode et sources"))));
}
function restore() {
  const ta = h("textarea", { rows: 7, id: "restore" }), err = h("p.err", { role: "alert" });
  const d = dialog("Restaurer une sauvegarde", h("div", h("p", "Colle le texte copié. Il remplace les données actuelles de cet appareil."), ta, err, h("button.primary", { onclick: () => { try { const o = JSON.parse(ta.value); if (typeof o.elo !== "number" || !Array.isArray(o.games)) throw 0; replaceAll(o); d.close(); go("progres"); toast("Sauvegarde restaurée."); } catch { err.textContent = "Ce texte n'est pas une sauvegarde valide."; } } }, "Restaurer")));
}
