// État du jour : ce qui est à réviser, la prochaine étape de chaque matière et le programme proposé par le Lapin.
import { S, today } from "./store.js";
import { isDue } from "../core/srs.js";
import { CHARACTERS, characterById } from "../core/characters.js";
import { CHAPTERS } from "../../data/tactics.js";
import { LESSONS } from "../../data/lessons.js";
import { ENDGAMES } from "../../data/endgames.js";
import { CLASSICS, MAXIMS } from "../../data/classics.js";
import { eloOf } from "./parts.js";
import { Chess } from "../../vendor/chess.js";
import { go } from "./router.js";

export const SERIES = 10; // un contrôle de tactique : dix exercices, deux points chacun
export const dueMistakes = () => S.mistakes.filter((m) => isDue(m));
export const dueLines = () => LESSONS.flatMap((L) => L.lines.map((v, i) => ({ L, i })).filter(({ i }) => isDue(S.lines[`${L.id}:${i}`])));
/** Première ligne d'ouverture jamais apprise, en commençant par l'ouverture déjà entamée. */
export const nextLine = () => { const open = (L) => L.lines.findIndex((_, i) => !S.lines[`${L.id}:${i}`]), begun = LESSONS.find((L) => open(L) > 0 && L.lines.some((_, i) => S.lines[`${L.id}:${i}`])), L = begun ?? LESSONS.find((x) => open(x) >= 0) ?? LESSONS[0]; return { L, i: Math.max(0, open(L)) }; };
export const nextChapter = () => (S.puzzleCount ? CHAPTERS.find((c) => c.id !== "methode" && !(S.themes[c.id]?.[1] >= SERIES)) ?? CHAPTERS[1] : CHAPTERS[0]);
export const endgameOrder = [...ENDGAMES].sort((a, b) => a.level - b.level);
export const nextEndgame = () => endgameOrder.find((g) => !S.endgames[g.id]) ?? endgameOrder[0];
export const nextClassic = () => CLASSICS.find((c) => !S.classics[c.id]) ?? CLASSICS[0];
/** Position de départ d'une leçon de livre et dernier coup joué avant elle. */
export function opening(c) { const g = new Chess(c.fen ?? undefined); let m = null; for (const s of (c.pre ?? "").split(" ").filter(Boolean)) m = g.move(s); return { fen: g.fen(), last: m && [m.from, m.to] }; }
export const maxim = () => MAXIMS[Math.floor(Date.now() / 864e5) % MAXIMS.length];
/** Adversaire le plus proche du niveau du joueur, un peu au-dessus. */
export const suggested = () => [...CHARACTERS].sort((a, b) => Math.abs(eloOf(a) - S.elo - 40) - Math.abs(eloOf(b) - S.elo - 40))[0];
const lower = (t) => t.replace(/^./, (x) => x.toLowerCase());
/** Programme du jour : trois étapes au plus, dans l'ordre conseillé. */
export function plan() {
  const d = S.days[today()] ?? {}, m = dueMistakes().length, l = dueLines().length, foe = S.current ? characterById(S.current.opp) : suggested(), ch = nextChapter(), c = nextClassic(), out = [];
  if (m) out.push({ title: `Revoir ${m > 1 ? `${m} erreurs` : "une erreur"}`, sub: "de tes propres parties", done: false, go: () => go("tactique", "erreurs") });
  else if (l) out.push({ title: `Réviser ${l > 1 ? `${l} lignes` : "une ligne"}`, sub: "d'ouverture, de mémoire", done: false, go: () => go("ouvertures", "revision") });
  else out.push({ title: c.name, sub: "un vieux livre", done: (d.classics ?? 0) > 0, go: () => go("livres", c.id) });
  out.push({ title: ch.id === "methode" ? "Apprendre à calculer" : `Dix exercices : ${lower(ch.name)}`, sub: `tactique, ${Math.min(d.puzzles ?? 0, SERIES)} sur ${SERIES} aujourd'hui`, done: (d.puzzles ?? 0) >= SERIES, go: () => (ch.id === "methode" || !S.themes[ch.id]?.[1] ? go("tactique", ch.id) : go("tactique", ch.id + "-exercices")) });
  out.push({ title: `${S.current ? "Finir la partie contre" : "Une partie contre"} ${lower1(foe.name)}`, sub: `niveau ${eloOf(foe)}`, done: !S.current && (d.games ?? 0) > 0, go: () => (S.current ? go("jouer", "partie") : go("jouer")) });
  return out;
}
/** « Le Dodo » -> « le Dodo » dans une phrase. */
export const lower1 = (n) => n.replace(/^(Le|La) /, (x) => x.toLowerCase());
/** « Le Dodo » -> « du Dodo », « La Duchesse » -> « de la Duchesse ». */
export const of = (n) => n.replace(/^Le /, "du ").replace(/^La /, "de la ").replace(/^(?!du |de la )/, /^[AEIOUÉH]/.test(n) ? "d'" : "de ");
