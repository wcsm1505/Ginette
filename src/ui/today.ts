// État du jour : ce qui est à réviser, la prochaine étape de chaque matière et le programme proposé par le Lapin.
import { Chess } from "chess.js";
import { S, dayKey } from "./store.ts";
import { go } from "./router.ts";
import { iconOf } from "./sections.ts";
import type { Card } from "./components/common.ts";
import { lower } from "./components/common.ts";
import { isDue } from "../core/srs.ts";
import { characterById } from "../core/characters.ts";
import { eloOf, suggestedFor } from "../core/levels.ts";
import { parseLine } from "../core/lesson-parse.ts";
import { inline } from "../core/names.ts";
import { sanLine } from "../core/teach.ts";
import { parseUci } from "../core/uci.ts";
import { CHAPTERS, type Chapter } from "../data/tactics.ts";
import { EXAMPLES } from "../data/examples.ts";
import { LESSONS, type Lesson, type LessonLine } from "../data/lessons.ts";
import { ENDGAMES, type Endgame } from "../data/endgames.ts";
import { BOOKS, CLASSICS, MAXIMS, type Classic } from "../data/classics.ts";
import type { Mistake } from "../core/state.ts";
import type { Character, Color, Move } from "../types.ts";

const DAY = 864e5;
/** Un contrôle de tactique : dix exercices, deux points chacun. */
export const SERIES = 10;

// ---------- Tactique ----------
export const dueMistakes = (): Mistake[] => S.mistakes.filter((m) => isDue(m as Parameters<typeof isDue>[0]));
export function nextChapter(): Chapter {
  if (!S.puzzleCount) return CHAPTERS[0];
  return CHAPTERS.find((c) => c.id !== "methode" && (S.themes[c.id]?.[1] ?? 0) < SERIES) ?? CHAPTERS[1];
}
export interface Example { fen: string; before: Move; side: Color; sans: string[] }
/** Exemple d'un chapitre : position après le dernier coup adverse, solution, camp de l'élève. */
export function exampleOf(id: string): Example {
  const [start, line] = EXAMPLES[id], [first, ...solution] = line.split(" "), chess = new Chess(start);
  const before = chess.move(parseUci(first)), fen = chess.fen();
  return { fen, before, side: chess.turn(), sans: sanLine(fen, solution, 20) };
}

// ---------- Ouvertures ----------
export interface LineRef { lesson: Lesson; index: number; line: LessonLine; side: Color }
export const lineKey = (lesson: Lesson, index: number): string => `${lesson.id}:${index}`;
export const lineRef = (lesson: Lesson, index: number): LineRef => ({ lesson, index, line: lesson.lines[index], side: lesson.lines[index].side ?? lesson.side });
export const endOfLine = (line: LessonLine): string => parseLine(line.pgn).at(-1)!.fen;
const allLines = LESSONS.flatMap((lesson) => lesson.lines.map((_, i) => lineRef(lesson, i)));
const learnt = ({ lesson, index }: LineRef) => S.lines[lineKey(lesson, index)];
export const dueLines = (): LineRef[] => allLines.filter((ref) => isDue(learnt(ref)));
/** Première ligne jamais apprise, en commençant par l'ouverture déjà entamée. */
export function nextLine(): LineRef {
  const fresh = allLines.filter((ref) => !learnt(ref));
  const begun = fresh.find(({ lesson }) => lesson.lines.some((_, i) => S.lines[lineKey(lesson, i)]));
  return begun ?? fresh[0] ?? allLines[0];
}

// ---------- Finales et livres ----------
export const ENDGAME_ORDER: Endgame[] = [...ENDGAMES].sort((a, b) => a.level - b.level);
export const nextEndgame = (): Endgame => ENDGAME_ORDER.find((g) => !S.endgames[g.id]) ?? ENDGAME_ORDER[0];
export const nextClassic = (): Classic => CLASSICS.find((c) => !S.classics[c.id]) ?? CLASSICS[0];
/** Position de départ d'une leçon de livre, et dernier coup joué avant elle. */
export function classicStart(c: Classic): { fen: string; last: Move | null } {
  const chess = new Chess(c.fen ?? undefined);
  let last: Move | null = null;
  for (const s of (c.pre ?? "").split(" ").filter(Boolean)) last = chess.move(s);
  return { fen: chess.fen(), last };
}
export const maximOfDay = (): [text: string, book: string] => MAXIMS[Math.floor(Date.now() / DAY) % MAXIMS.length];

// ---------- Série ----------
/** Jours de travail consécutifs, jusqu'à aujourd'hui ou hier. */
export function streak(): number {
  const date = new Date();
  if (!S.days[dayKey(date)]) date.setDate(date.getDate() - 1);
  let n = 0;
  for (; S.days[dayKey(date)]; n++) date.setDate(date.getDate() - 1);
  return n;
}

// ---------- Programme ----------
export const suggested = (): Character => suggestedFor(S.elo);
const START = new Chess().fen();

function revision(): Card {
  const day = S.days[dayKey()] ?? {}, mistakes = dueMistakes(), lines = dueLines();
  if (mistakes.length) {
    const [m] = mistakes;
    return { title: mistakes.length > 1 ? `Revoir ${mistakes.length} erreurs` : "Revoir une erreur", sub: "de tes propres parties", fen: m.fen, side: m.fen.split(" ")[1] as Color, go: () => go("tactique", "erreurs") };
  }
  if (lines.length) {
    const [ref] = lines;
    return { title: lines.length > 1 ? `Réviser ${lines.length} lignes` : "Réviser une ligne", sub: "d'ouverture, de mémoire", fen: endOfLine(ref.line), side: ref.side, go: () => go("ouvertures", "revision") };
  }
  const c = nextClassic();
  return { title: c.name, sub: "un vieux livre", fen: classicStart(c).fen, side: c.side, done: !!day.classics, go: () => go("livres", c.id) };
}
export function exercises(): Card {
  const done = S.days[dayKey()]?.puzzles ?? 0, chapter = nextChapter(), { fen, side } = exampleOf(chapter.id), learn = chapter.id === "methode";
  const tried = !!S.themes[chapter.id]?.[1];
  return {
    title: learn ? "Apprendre à calculer" : `Dix exercices : ${lower(chapter.name)}`, sub: `${Math.min(done, SERIES)} sur ${SERIES} aujourd'hui`, fen, side, done: done >= SERIES,
    go: () => go("tactique", learn || !tried ? chapter.id : chapter.id + "-exercices"),
  };
}
function game(): Card {
  const current = S.current, foe = (current && characterById(current.opp)) || suggested();
  return {
    title: `${current ? "Finir contre" : "Jouer contre"} ${inline(foe.name)}`, sub: `niveau ${eloOf(foe.id)}`,
    fen: current ? positionOf(current.moves) : START, side: current?.color ?? "w",
    done: !current && !!S.days[dayKey()]?.games, go: () => go(current ? "partie" : "jouer"),
  };
}
export function positionOf(moves: string[], start?: string): string {
  const chess = new Chess(start);
  for (const m of moves) chess.move(m);
  return chess.fen();
}
/** Leçon proposée à l'accueil : une ligne à réviser, sinon le vieux livre suivant. */
export function nextLesson(): Card {
  const [ref] = dueLines();
  if (ref) return { title: ref.lesson.name, icon: iconOf("ouvertures-revision"), sub: `À réviser : ${lower(ref.line.name)}`, fen: endOfLine(ref.line), side: ref.side, go: () => go("ouvertures", "revision") };
  const c = nextClassic();
  return { title: c.name, icon: iconOf("livres"), sub: BOOKS[c.src[0]].author, fen: classicStart(c).fen, side: c.side, go: () => go("livres", c.id) };
}
/** Trois étapes, dans l'ordre conseillé. */
export const plan = (): Card[] => [revision(), exercises(), game()];
