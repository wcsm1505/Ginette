// Section « Tactique » : programme des chapitres et leçon de chacun, avec la Reine rouge.
import { add, fold, h, plural } from "../dom.ts";
import { S } from "../store.ts";
import { go } from "../router.ts";
import { guideHead } from "../guide.ts";
import { formatMark, markOf } from "../puzzles.ts";
import { dueMistakes, exampleOf, nextChapter, SERIES } from "../today.ts";
import { iconOf } from "../sections.ts";
import { bullets, cards, lower, section, steps } from "../components/common.ts";
import { openScene, spoken } from "./scene.ts";
import { openTrainer } from "./trainer.ts";
import { PROF } from "../../core/characters.ts";
import { replay } from "../../core/lesson-parse.ts";
import { prose } from "../../core/notation.ts";
import { written } from "../../core/speech.ts";
import { whyGood, whyReply } from "../../core/teach.ts";
import { CHAPTERS, PARTS, chapterNo, type Chapter } from "../../data/tactics.ts";
import type { Color } from "../../types.ts";

export function tacticsPage(root: HTMLElement, param: string | null): () => void {
  if (param === "erreurs") return openTrainer(root, { mistakes: true });
  if (param === "jour") return openTrainer(root, { daily: true });
  if (param === "melange") return openTrainer(root, {});
  const [id, mode] = (param ?? "").split("-"), chapter = CHAPTERS.find((c) => c.id === id);
  if (!chapter) return programme(root);
  return mode === "exercices" ? openTrainer(root, { chapter }) : lesson(root, chapter);
}

function programme(root: HTMLElement): () => void {
  const chapter = nextChapter(), mistakes = dueMistakes(), tried = !!S.themes[chapter.id]?.[1], { fen, side } = exampleOf(chapter.id), [first] = mistakes, n = mistakes.length;
  const guide = guideHead("tactique", n ? `${n > 1 ? `${n} de tes erreurs reviennent aujourd'hui. Rejoue-les` : "Une de tes erreurs revient aujourd'hui. Rejoue-la"} d'abord.` : null);
  const row = (c: Chapter): HTMLElement => {
    const mark = markOf(c.id);
    return h("li", h("button", { onclick: () => go("tactique", c.id) }, h("span.n", String(chapterNo(c.id) + 1)), h("b", c.name),
      h("span.meter", { style: { "--v": (mark ?? 0) / 20 } }, h("i")), h("span.mark-20", mark === null ? "" : `${formatMark(mark)} / 20`)));
  };
  add(root, [guide.el,
    cards([
      n ? { title: "Mes erreurs", icon: iconOf("tactique-erreurs"), sub: `${plural(n, "position")} de tes parties`, fen: first.fen, side: first.fen.split(" ")[1] as Color, go: () => go("tactique", "erreurs") } : null,
      { title: chapter.name, icon: "lessons", sub: `Chapitre ${chapterNo(chapter.id) + 1}, ${tried ? "exercices" : "leçon"}`, fen, side, go: () => go("tactique", tried ? chapter.id + "-exercices" : chapter.id) },
      { title: "Exercices mélangés", icon: iconOf("tactique-melange"), sub: "Dix positions, sans savoir quoi chercher", image: "tactique", go: () => go("tactique", "melange") },
    ]),
    PARTS.map((part) => section(part.name.replace(/^.*? partie\. /, ""), h("ol.chapters", CHAPTERS.filter((c) => c.part === part.id).map(row)))),
    fold("Méthode : comment travailler",
      steps(["Ouvre un chapitre : la Reine rouge pose un exemple sur l'échiquier et l'explique.", `Fais un contrôle de ${SERIES} exercices. Chaque exercice réussi sans aide vaut 2 points, soit une note sur 20.`, "Calcule toute la suite dans ta tête avant de toucher une pièce.", "Passe au chapitre suivant à partir de 14/20. En dessous, refais un contrôle le lendemain."]),
      h("dl.defs", PARTS.map((p) => h("div", h("dt", p.name), h("dd", p.why)))))]);
  return guide.destroy;
}

/** L'exemple du chapitre se joue sur l'échiquier. */
function lesson(root: HTMLElement, chapter: Chapter): () => void {
  const index = chapterNo(chapter.id), next = CHAPTERS[index + 1], { fen, before, side, sans } = exampleOf(chapter.id);
  const train = (): void => go("tactique", chapter.id === "methode" ? "melange" : chapter.id + "-exercices");
  return openScene(root, {
    teacher: PROF, back: { label: "Tactique", go: () => go("tactique") }, title: chapter.name, icon: "lessons", max: 150,
    fen, last: before, side, steps: replay(fen, sans),
    intro: [prose(chapter.def), `${prose(chapter.note)} À toi de jouer.`],
    say: (s, i) => s.color === side
      ? spoken(whyGood(s.before, s.san, { pov: side, rest: sans.slice(i + 1) }).filter((t) => !written(t)).slice(0, 2), s, side)
      : spoken([whyReply(s.before, s.san, { pov: side })], s, side),
    outro: [`À retenir : ${lower(prose(chapter.retenir))}`, "Maintenant, dix positions de vraies parties."],
    next: () => [{ label: "Dix exercices", primary: true, run: train }],
    extras: [
      h("button.wide-button", { onclick: train }, "Passer aux exercices"),
      fold("Comment le reconnaître", bullets(chapter.voir.map(prose))), fold("Méthode", steps(chapter.methode.map(prose))), fold("Erreurs fréquentes", bullets(chapter.pieges.map(prose))),
      next ? h("a.button", { href: `#tactique-${next.id}` }, `Chapitre ${index + 2} : ${lower(next.name)}`) : null,
    ],
  });
}
