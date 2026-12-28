// Section « Ouvertures » : cours de la Duchesse, lignes à rejouer de mémoire.
import { Chess } from "chess.js";
import { add, fold, h, plural } from "../dom.ts";
import { S, save, tally } from "../store.ts";
import { go } from "../router.ts";
import { guideHead } from "../guide.ts";
import { Talker } from "../talker.ts";
import { dueLines, endOfLine, lineKey, lineRef, nextLine, type LineRef } from "../today.ts";
import { iconOf } from "../sections.ts";
import { backLink, bullets, cards, section, steps, titled } from "../components/common.ts";
import { openScene } from "./scene.ts";
import { openExplorer } from "./explorer.ts";
import { characterById } from "../../core/characters.ts";
import { parseLine, type Step } from "../../core/lesson-parse.ts";
import { numbered, prose, san } from "../../core/notation.ts";
import { noted } from "../../core/speech.ts";
import { intervalDays, isDue, review } from "../../core/srs.ts";
import { LESSONS, type Lesson } from "../../data/lessons.ts";
import { NOTES } from "../../data/opening-notes.ts";
import type { Color } from "../../types.ts";

const START = new Chess().fen();
const TEACHER = characterById("clara")!;
const LEVEL = ["", "Débutant", "Intermédiaire", "Avancé"];
const FAMILY_WHY: Record<string, string> = {
  "Bases": "Les règles communes à toutes les ouvertures, et les pièges des premiers coups. À faire en premier.",
  "1. e4 e5": "Tu joues 1. e4 et les Noirs répondent 1… e5. Le centre s'ouvre vite, les pièces se développent facilement.",
  "1. d4": "Tu joues 1. d4. Le pion est protégé par la dame, le centre reste souvent fermé plus longtemps.",
  "Flanc": "Tu contrôles le centre à distance, avec un pion latéral.",
  "Contre 1. e4": "Tu as les Noirs et les Blancs ont joué 1. e4. Choisis une seule de ces défenses.",
  "Contre 1. d4": "Tu as les Noirs et les Blancs ont joué 1. d4. Choisis une seule de ces défenses.",
};
const sideName = (side: Color): string => (side === "w" ? "Blancs" : "Noirs");
/** Explication d'un coup : commentaire du cours, sinon note rédigée pour cette position. */
export const noteOf = (s: Pick<Step, "comment" | "fen">): string => prose(s.comment || (NOTES[s.fen.split(" ").slice(0, 4).join(" ")] ?? ""));
const knownLines = (lesson: Lesson): number => lesson.lines.filter((_, i) => (S.lines[lineKey(lesson, i)]?.box ?? 0) >= 1).length;

/** Paramètre : <cours>[-<ligne>-<mode>] ; l'identifiant d'un cours peut contenir un tiret. */
export function openingsPage(root: HTMLElement, param: string | null): (() => void) | null {
  if (param === "explorateur") return openExplorer(root);
  if (param === "revision") {
    const [due] = dueLines();
    if (due) return openLine(root, due, { learn: false, session: true });
    go("ouvertures");
    return null;
  }
  const lesson = LESSONS.find((l) => param === l.id || param?.startsWith(l.id + "-"));
  if (!lesson || !param) return index(root);
  const [line, mode] = param.slice(lesson.id.length + 1).split("-");
  return line && lesson.lines[+line] ? openLine(root, lineRef(lesson, +line), { learn: mode !== "drill" }) : course(root, lesson);
}

function index(root: HTMLElement): () => void {
  const due = dueLines(), next = nextLine(), families = new Map<string, Lesson[]>();
  for (const lesson of LESSONS) families.set(lesson.family, [...(families.get(lesson.family) ?? []), lesson]);
  const guide = guideHead("ouvertures", due.length ? `${due.length > 1 ? `${due.length} lignes sont` : "Une ligne est"} à réviser. Commence par là.` : null);
  const lessonCard = (lesson: Lesson) => {
    const known = knownLines(lesson), total = lesson.lines.length, sample = lesson.lines[lesson.family === "Bases" ? 3 : 0];
    return { title: lesson.name, sub: known ? `${known} sur ${plural(total, "ligne")}` : LEVEL[lesson.level], fen: parseLine(sample.pgn)[5].fen, side: lesson.side, done: known === total, go: () => go("ouvertures", lesson.id) };
  };
  add(root, [guide.el,
    cards([
      due.length ? { title: `Réviser ${plural(due.length, "ligne")}`, icon: iconOf("ouvertures-revision"), sub: "De mémoire", fen: endOfLine(due[0].line), side: due[0].side, go: () => go("ouvertures", "revision") } : null,
      { title: next.line.name, icon: "lessons", sub: `Apprendre · ${next.lesson.name}`, fen: endOfLine(next.line), side: next.side, go: () => go("ouvertures", `${next.lesson.id}-${next.index}-learn`) },
      { title: "Explorateur", icon: iconOf("ouvertures-explorateur"), sub: "Nom et statistiques de chaque position", fen: START, go: () => go("ouvertures", "explorateur") },
    ]),
    [...families].map(([family, lessons]) => section(family, cards(lessons.map(lessonCard)))),
    fold("Méthode : quoi apprendre, et dans quel ordre",
      section("Les cinq objectifs d'une ouverture", steps(["Contrôler le centre : les cases d4, e4, d5 et e5.", "Développer les cavaliers et les fous, une pièce par coup.", "Mettre le roi en sécurité par le roque, en général avant le dixième coup.", "Ne pas sortir la dame trop tôt : chaque attaque contre elle fait perdre un coup.", "Relier les tours : plus aucune pièce entre elles sur la première rangée."])),
      section("Comment travailler", steps(["Commence par les principes.", "Choisis une ouverture avec les Blancs, une défense contre 1. e4 et une contre 1. d4. Trois chapitres suffisent. Tu hésites ? Italienne, Caro-Kann et Slave.", "Apprends une ligne avec la Duchesse, puis rejoue-la de mémoire.", "Reviens quand l'application le demande : les révisions s'espacent de 1 jour à plusieurs mois."])),
      section("Les familles", h("dl.defs", Object.entries(FAMILY_WHY).map(([name, why]) => h("div", h("dt", name), h("dd", why))))))]);
  return guide.destroy;
}

/** Une ouverture : la Duchesse la présente, chaque ligne mène à l'échiquier. */
function course(root: HTMLElement, lesson: Lesson): () => void {
  const talker = new Talker(TEACHER.id, { name: TEACHER.name });
  const stateOf = (i: number): string => {
    const card = S.lines[lineKey(lesson, i)];
    if (!card) return "nouvelle";
    return isDue(card) ? "à réviser" : `sue, révision dans ${plural(Math.max(1, Math.ceil((card.due - Date.now()) / 864e5)), "jour")}`;
  };
  const lineCard = (_: unknown, i: number) => {
    const { line, side } = lineRef(lesson, i), card = S.lines[lineKey(lesson, i)];
    const sub = [line.trap && "piège", side !== lesson.side && `avec les ${sideName(side)}`, stateOf(i)].filter(Boolean).join(" · ");
    return { title: line.name, sub, fen: endOfLine(line), side, done: (card?.box ?? 0) >= 1, go: () => go("ouvertures", `${lesson.id}-${i}-${card ? "drill" : "learn"}`) };
  };
  add(root, [h("header.guide", backLink("Ouvertures", "ouvertures"), titled("h1", "lessons", lesson.name), talker.el),
    cards(lesson.lines.map(lineCard)), fold("Plans et idées", bullets(lesson.ideas.map(prose))), fold("Pour qui", h("p", lesson.why))]);
  talker.say([lesson.summary, "Choisis une ligne. Je joue l'autre camp."]);
  return () => talker.stop();
}

/** Une ligne : apprise avec la Duchesse, flèche à l'appui, ou rejouée de mémoire. */
function openLine(root: HTMLElement, { lesson, index, line, side }: LineRef, { learn, session = false }: { learn: boolean; session?: boolean }): () => void {
  const key = lineKey(lesson, index), moves = parseLine(line.pgn), home = (): void => go("ouvertures", lesson.id);
  const drill = (): void => go("ouvertures", `${lesson.id}-${index}-drill`), relearn = (): void => go("ouvertures", `${lesson.id}-${index}-learn`);
  const nextNew = lesson.lines.findIndex((_, i) => i > index && !S.lines[lineKey(lesson, i)]);
  return openScene(root, {
    teacher: TEACHER, back: { label: lesson.name, go: home }, title: line.name, icon: learn ? "lessons" : iconOf("ouvertures-revision"), fen: START, side, steps: moves, guided: learn,
    other: "Mais cette ligne étudie un autre plan.",
    intro: [learn ? `Tu as les ${sideName(side)}. Suis les flèches, je t'explique chaque coup.` : "De mémoire, cette fois. Sans flèches."],
    say: (s) => {
      if (learn) return noted(noteOf(s), s.color === side ? "tu" : "je", s.color);
      return s.color !== side && s.glyph.includes("?") ? `${san(s.san)}. Punis-moi.` : "";
    },
    onDone: learn ? undefined : (clean) => {
      S.lines[key] = review(S.lines[key], clean);
      save();
      tally("lines");
    },
    outro: (clean) => {
      if (learn) return ["Fin de la ligne. Rejoue-la de mémoire : c'est ce qui la fixe."];
      return [clean ? `Ligne sue sans faute ! On la revoit dans ${plural(intervalDays(S.lines[key]), "jour")}.` : "Tu y es presque. Recommence tout de suite, pendant qu'elle est fraîche."];
    },
    next: (clean) => {
      if (learn) return [{ label: "Rejouer de mémoire", primary: true, run: drill }];
      if (!clean) return [];
      const left = dueLines().length;
      if (session && left) return [{ label: `Suivante (${left})`, primary: true, run: () => go("ouvertures", "revision") }];
      return [nextNew > 0 ? { label: "Ligne suivante", primary: true, run: () => go("ouvertures", `${lesson.id}-${nextNew}-learn`) } : { label: "Retour", primary: true, run: home }];
    },
    extras: [
      h("button.wide-button", { onclick: learn ? drill : relearn }, learn ? "Rejouer de mémoire" : "Revoir avec les explications"),
      fold("Les coups", h("p.line", numbered(moves.map((s) => s.san), 0))),
    ],
  });
}
