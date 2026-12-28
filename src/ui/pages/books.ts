// Section « Vieux livres » : leçons jouées, tirées d'ouvrages du domaine public. La Chenille les présente.
import { add, fold, h } from "../dom.ts";
import { S, save, tally } from "../store.ts";
import { go } from "../router.ts";
import { guideHead } from "../guide.ts";
import { classicStart, maximOfDay, nextClassic } from "../today.ts";
import { iconOf } from "../sections.ts";
import { cards, lower, section, titled, type Card } from "../components/common.ts";
import { openScene, spoken } from "./scene.ts";
import { CATERPILLAR } from "../../core/characters.ts";
import { parseLine } from "../../core/lesson-parse.ts";
import { prose } from "../../core/notation.ts";
import { purpose } from "../../core/teach.ts";
import { BOOKS, CLASSICS, SHELVES, type Classic } from "../../data/classics.ts";

export function booksPage(root: HTMLElement, id: string | null): () => void {
  const classic = CLASSICS.find((c) => c.id === id);
  return classic ? lesson(root, classic) : index(root, id);
}

/** `shelf` : rayon à montrer en premier. */
function index(root: HTMLElement, shelf: string | null): () => void {
  const next = nextClassic(), [maxim, author] = maximOfDay(), guide = guideHead("livres"), started = CLASSICS.some((c) => S.classics[c.id]);
  const card = (c: Classic): Card => ({ title: c.name, sub: BOOKS[c.src[0]].author, fen: classicStart(c).fen, side: c.side, done: !!S.classics[c.id], go: () => go("livres", c.id) });
  const shelves = SHELVES.map(({ id, name }) => ({ id, el: section(titled("h2", iconOf("livres-" + id), name), cards(CLASSICS.filter((c) => c.part === id).map(card))) }));
  add(root, [guide.el,
    h("div.lead-row", cards([{ ...card(next), icon: iconOf("livres-" + next.part), sub: started ? "Leçon suivante" : "Première leçon" }]), h("blockquote.maxim", h("p", `« ${maxim} »`), h("cite", `${BOOKS[author].author}, ${BOOKS[author].title}`))),
    shelves.map(({ el }) => el),
    fold("Les livres", h("ul.ideas", Object.values(BOOKS).map((b) => h("li", h("b", `${b.author}, ${b.title}`), `, ${b.year}. ${b.note}`)), h("li", "Les positions et les coups viennent de ces ouvrages, tous dans le domaine public. Les explications sont rédigées pour Ginette, et chaque coup a été contrôlé avec Stockfish.")))]);
  shelves.find(({ id }) => id === shelf)?.el.scrollIntoView();
  return guide.destroy;
}

function lesson(root: HTMLElement, c: Classic): () => void {
  const { fen, last } = classicStart(c), next = CLASSICS[CLASSICS.indexOf(c) + 1], [bookId, place] = c.src, book = BOOKS[bookId];
  return openScene(root, {
    teacher: CATERPILLAR, back: { label: "Vieux livres", go: () => go("livres") }, title: c.name, icon: iconOf("livres-" + c.part), fen, last, side: c.side, loss: c.loss ?? {},
    steps: parseLine(c.pgn, fen).map((s) => ({ ...s, comment: prose(s.comment) })),
    intro: c.intro.map(prose), outro: [`À retenir : ${lower(prose(c.keep))}`],
    say: (s) => s.comment || (s.color === c.side ? spoken(purpose(s.before, s.san, { pov: c.side }).slice(0, 1), s, c.side) : ""),
    onDone: (clean) => {
      const score = (S.classics[c.id] ??= [0, 0]);
      score[0]++;
      if (clean) score[1]++;
      save();
      tally("classics");
    },
    next: () => [next ? { label: next.name, primary: true, run: () => go("livres", next.id) } : { label: "Tous les livres", primary: true, run: () => go("livres") }],
    extras: h("p.source", `${book.author}, ${book.title} (${book.year}), ${place}`),
  });
}
