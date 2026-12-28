// Page « Bulletin » : notes par matière, travail conseillé, évolution de l'Elo et sauvegarde.
import { add, copy, dialog, fmt, fold, h, plural, svg, toast } from "../dom.ts";
import { dayKey, restore, S } from "../store.ts";
import { go } from "../router.ts";
import { guideHead } from "../guide.ts";
import { accuracyOf, phaseStats, type Phase } from "../games.ts";
import { formatMark, markOf } from "../puzzles.ts";
import { MENU, type MenuIcon } from "../menu-icons.ts";
import { iconOf } from "../sections.ts";
import { dueMistakes, streak } from "../today.ts";
import { choices, lower, percent, section, titled, type Card } from "../components/common.ts";
import { lineChart, sparkline } from "../components/charts.ts";
import { levelChooser } from "./setup.ts";
import { band } from "../../core/elo.ts";
import { isSave } from "../../core/state.ts";
import { ENDGAMES } from "../../data/endgames.ts";
import { LESSONS } from "../../data/lessons.ts";
import { CHAPTERS } from "../../data/tactics.ts";

const PHASES: Record<Phase, { name: string; page: string; work: string }> = {
  ouverture: { name: "ouverture", page: "ouvertures", work: "Travailler les ouvertures" },
  milieu: { name: "milieu de partie", page: "tactique", work: "Travailler la tactique" },
  finale: { name: "finale", page: "finales", work: "Travailler les finales" },
};
/** Nombre de coups à partir duquel la moyenne d'une phase a un sens. */
const MIN_MOVES = 5;
/** Trois ouvertures suffisent pour jouer : la note maximale est atteinte avec 15 lignes sues. */
const LINES_FOR_FULL_MARK = 15;

interface Subject { name: string; page: string; mark: number | null; basis: string; rule: string }
const mean = (list: number[]): number | null => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const remark = (mark: number | null): string =>
  mark === null ? "Pas encore évalué." : mark >= 16 ? "Acquis." : mark >= 12 ? "En bonne voie." : mark >= 8 ? "À consolider." : "À travailler en priorité.";

/** Notes sur 20. Une matière sans donnée n'entre pas dans la moyenne. */
export function subjects(): Subject[] {
  const accuracies = S.games.flatMap((g) => (g.color ? [accuracyOf(g, g.color)] : [])).filter((a): a is number => a !== null).slice(0, 10), accuracy = mean(accuracies);
  const known = Object.values(S.lines).filter((c) => c.box > 0).length, total = LESSONS.reduce((n, l) => n + l.lines.length, 0);
  const [ok, tried] = CHAPTERS.reduce(([a, b], c) => [a + (S.themes[c.id]?.[0] ?? 0), b + (S.themes[c.id]?.[1] ?? 0)], [0, 0]);
  const won = ENDGAMES.filter((g) => S.endgames[g.id]).length;
  return [
    { name: "Parties", page: "parties", mark: accuracy === null ? null : accuracy / 5, basis: accuracy === null ? "Aucune partie analysée" : `Précision moyenne ${Math.round(accuracy)} % sur ${plural(accuracies.length, "partie")}`, rule: "Précision moyenne de tes 10 dernières parties, divisée par 5." },
    { name: "Ouvertures", page: "ouvertures", mark: known ? Math.min(20, (20 * known) / LINES_FOR_FULL_MARK) : null, basis: `${plural(known, "ligne sue", "lignes sues")} sur ${total}`, rule: `20 × lignes sues / ${LINES_FOR_FULL_MARK}. Quinze lignes couvrent une ouverture avec les Blancs et deux défenses.` },
    { name: "Tactique", page: "tactique", mark: tried ? (20 * ok) / tried : null, basis: tried ? `${ok} réussites sur ${tried} essais, tous thèmes confondus` : "Aucun exercice fait", rule: "20 × réussites / essais. Un exercice qui contient deux thèmes compte pour les deux." },
    { name: "Finales", page: "finales", mark: won ? (20 * won) / ENDGAMES.length : null, basis: `${won} réussie${won > 1 ? "s" : ""} sur ${ENDGAMES.length}`, rule: `20 × finales réussies sans indice / ${ENDGAMES.length}.` },
  ];
}

// ---------- Cartes de niveau ----------
const MONTH = 30 * 864e5, WORK_DAYS = 14;
interface Stat { icon: MenuIcon; label: string; value: string; page: string; series: number[]; delta?: number }
/** Niveau et variation sur trente jours. */
function levelStat(icon: MenuIcon, label: string, page: string, level: number, log: [date: number, elo: number][]): Stat {
  const recent = log.filter(([date]) => date > Date.now() - MONTH), series = [...recent.map(([, elo]) => elo), level];
  return { icon, label, page, value: String(level), series, delta: level - series[0] };
}
function stats(): Stat[] {
  const accuracies = S.games.slice(0, 20).flatMap((g) => (g.color ? [accuracyOf(g, g.color)] : [])).filter((a): a is number => a !== null).reverse();
  const work = Array.from({ length: WORK_DAYS }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (WORK_DAYS - 1 - i));
    return Object.values(S.days[dayKey(date)] ?? {}).reduce((a, b) => a + b, 0);
  });
  const average = mean(accuracies);
  return [
    levelStat(iconOf("progres"), "Elo", "jouer", S.elo, S.eloLog), levelStat(iconOf("tactique"), "Tactique", "tactique", S.puzzleElo, S.puzzleLog),
    { icon: iconOf("parties"), label: "Précision", page: "parties", value: percent(average), series: accuracies.length ? accuracies : [0] },
    { icon: "flame", label: "Série", page: "accueil", value: plural(streak(), "jour"), series: work },
  ];
}
const statCard = ({ icon, label, value, page, series, delta }: Stat): HTMLElement =>
  h("a.stat", { href: "#" + page }, svg(MENU[icon]), h("span.stat-text", h("small", label), h("b", value)),
    delta ? h("span.delta", { title: "Sur trente jours" }, `${delta > 0 ? "↑" : "↓"} ${Math.abs(delta)}`) : null, sparkline(series));

interface PhaseRow { phase: Phase; perMove: number; moves: number; errors: number }
/** Trois conseils au plus, du plus urgent au moins urgent. */
function advice(rows: PhaseRow[]): Card[] {
  const due = dueMistakes().length, worst = [...rows].sort((a, b) => b.perMove - a.perMove)[0];
  const weakest = CHAPTERS.filter((c) => (S.themes[c.id]?.[1] ?? 0) >= 4).sort((a, b) => markOf(a.id)! - markOf(b.id)!)[0], mark = weakest && markOf(weakest.id)!;
  const list: Card[] = [];
  if (due) list.push({ title: `Revoir ${plural(due, "position")}`, icon: iconOf("tactique-erreurs"), sub: "Les fautes de tes propres parties", go: () => go("tactique", "erreurs") });
  if (worst) list.push({ title: PHASES[worst.phase].work, icon: iconOf(PHASES[worst.phase].page), sub: `Tu perds ${fmt(worst.perMove, 1)} points par coup en ${PHASES[worst.phase].name}`, go: () => go(PHASES[worst.phase].page) });
  if (weakest && mark < 16) list.push({ title: `Relire : ${lower(weakest.name)}`, icon: "lessons", sub: `${formatMark(mark)} / 20, ton chapitre le moins réussi`, go: () => go("tactique", weakest.id) });
  if (!S.games.length) list.push({ title: "Jouer une partie", icon: iconOf("jouer"), sub: "Je mesurerai ensuite où tu perds des points", go: () => go("jouer") });
  if (!S.puzzleCount) list.push({ title: "Méthode de calcul", icon: "lessons", sub: "Le premier chapitre de tactique", go: () => go("tactique", "methode") });
  if (!list.length) list.push({ title: "Exercices mélangés", icon: iconOf("tactique-melange"), sub: "Rien d'urgent. Dix positions pour vérifier.", go: () => go("tactique", "melange") });
  return list.slice(0, 3);
}

function markTable(list: Subject[]): HTMLElement {
  const average = mean(list.flatMap((s) => (s.mark === null ? [] : [s.mark]))), cell = (mark: number | null): string => (mark === null ? "—" : `${formatMark(mark)} / 20`);
  return h("table.bulletin",
    h("thead", h("tr", h("th", "Matière"), h("th", "Note"), h("th", "Appréciation"))),
    h("tbody", list.map((s) => h("tr", h("td", h("a", { href: "#" + s.page }, titled("span", iconOf(s.page), s.name))), h("td", cell(s.mark)), h("td", remark(s.mark)))),
      h("tr.total", h("td", "Moyenne"), h("td", cell(average)), h("td", average === null ? "" : remark(average)))));
}
function phaseBars(rows: PhaseRow[]): HTMLElement {
  const max = Math.max(1, ...rows.map((r) => r.perMove));
  return h("div.bars", rows.map((r) => h("div", titled("b", iconOf(PHASES[r.phase].page), PHASES[r.phase].name.replace(/^./, (c) => c.toUpperCase())), h("span.bar", { style: { "--v": r.perMove / max } }, h("i")),
    h("span", `${fmt(r.perMove, 1)} points`), h("small", `${plural(r.moves, "coup")}, ${plural(r.errors, "erreur")}`))));
}

function changeLevel(): void {
  const box = dialog("Modifier mon Elo", levelChooser(() => { box.close(); go("progres"); }));
}
function openRestore(): void {
  const text = h("textarea", { rows: 7, "aria-label": "Sauvegarde" }), error = h("p.error", { role: "alert" });
  const run = (): void => {
    let raw: unknown;
    try {
      raw = JSON.parse(text.value);
    } catch {
      raw = null;
    }
    if (!isSave(raw)) {
      error.textContent = "Ce texte n'est pas une sauvegarde valide.";
      return;
    }
    restore(raw);
    box.close();
    go("progres");
    toast("Sauvegarde restaurée.");
  };
  const box = dialog("Restaurer une sauvegarde", h("div.settings", h("p", "Colle le texte copié. Il remplace les données actuelles de cet appareil."), text, error, h("button.primary", { onclick: run }, "Restaurer")));
}

export function progressPage(root: HTMLElement): () => void {
  const list = subjects(), guide = guideHead("progres");
  const rows = Object.entries(phaseStats()).filter(([, s]) => s.moves >= MIN_MOVES).map(([phase, s]): PhaseRow => ({ phase: phase as Phase, perMove: s.loss / s.moves, moves: s.moves, errors: s.errors }));
  const curve = S.eloLog.slice(-60).map(([time, y]) => ({ y, label: new Date(time).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) }));
  add(root, [guide.el, h("section.stats", { "aria-label": "Niveaux" }, stats().map(statCard)),
    h("div.columns",
      section("Notes", markTable(list), h("p", "Elo estimé : ", h("b", String(S.elo)), ` (${band(S.elo).toLowerCase()}). Niveau tactique : `, h("b", String(S.puzzleElo)), ".")),
      section("À travailler maintenant", choices(advice(rows)))),
    curve.length > 1 ? section("Ton Elo", lineChart(curve, "Elo")) : null,
    rows.length ? section("Où tu perds des points", phaseBars(rows), h("p.sub", "Espérance de gain perdue par coup, en moyenne, sur tes 30 dernières parties analysées. 0 : tu joues toujours le meilleur coup.")) : null,
    fold("Comment ces notes sont calculées",
      h("ul.ideas", list.map((s) => h("li", h("b", s.name + " : "), s.rule, " ", s.basis, ".")),
        h("li", h("b", "Moyenne : "), "moyenne simple des matières déjà évaluées."),
        h("li", h("b", "Elo : "), "il varie après chaque partie de K × (résultat − score attendu). Le niveau tactique suit la même règle, chaque exercice jouant le rôle d'un adversaire.")),
      h("div.row", h("a.button", { href: "#methode" }, "Méthode et sources"))),
    fold("Sauvegarde et réglage de l'Elo", h("p", "Tes données restent sur cet appareil. Copie-les pour les transférer sur un autre."),
      h("div.row", h("button", { onclick: () => void copy(JSON.stringify(S), "Sauvegarde", "Sauvegarde copiée.") }, "Copier la sauvegarde"), h("button", { onclick: openRestore }, "Restaurer"), h("button", { onclick: changeLevel }, "Modifier mon Elo")))]);
  return guide.destroy;
}
