// Écran « Vieux livres » : leçons jouées, tirées d'ouvrages du domaine public. La Chenille les présente.
import { h } from "./dom.js";
import { S, save, tally } from "./store.js";
import { CLASSICS, SHELVES, BOOKS } from "../../data/classics.js";
import { CATERPILLAR } from "../core/characters.js";
import { parseLine } from "../core/lesson-parse.js";
import { prose } from "../core/notation.js";
import { purpose } from "../core/teach.js";
import { scene, spoken } from "./scene.js";
import { fold } from "./speak.js";
import { mini } from "./parts.js";
import { guideHead, options } from "./guide-view.js";
import { opening, nextClassic, maxim } from "./today.js";
import { go } from "./router.js";

const source = (c) => { const b = BOOKS[c.src[0]]; return `${b.author}, ${b.title} (${b.year}), ${c.src[1]}`; };
export function livresView(root, id) {
  const c = CLASSICS.find((x) => x.id === id); if (c) return lesson(root, c);
  const n = nextClassic(), [m, who] = maxim(), done = CLASSICS.filter((x) => S.classics[x.id]).length;
  const guide = guideHead("livres", { image: "chenille-grand" });
  root.append(guide.el, options([{ fen: opening(n).fen, side: n.side, title: n.name, sub: done ? "Leçon suivante" : "Première leçon", go: () => go("livres", n.id) }]),
    h("blockquote.maxim", h("p", `« ${m} »`), h("cite", `${BOOKS[who].author}, ${BOOKS[who].title}`)),
    SHELVES.map((s) => h("section.sect", h("h2", s.name), h("div.tiles", CLASSICS.filter((x) => x.part === s.id).map((x) => h("button.tile" + (S.classics[x.id] ? ".did" : ""), { onclick: () => go("livres", x.id) }, mini(opening(x).fen, x.side), h("b", x.name)))))),
    fold("Les livres", h("ul.ideas", Object.values(BOOKS).map((b) => h("li", h("b", `${b.author}, ${b.title}`), `, ${b.year}. ${b.note}`)), h("li", "Les positions et les coups viennent de ces ouvrages, tous dans le domaine public. Les explications sont rédigées pour Ginette, et chaque coup a été contrôlé avec Stockfish."))));
  return guide.destroy;
}
function lesson(root, c) {
  const { fen, last } = opening(c), steps = parseLine(c.pgn, fen).map((s) => ({ ...s, comment: prose(s.comment) })), k = CLASSICS.indexOf(c), next = CLASSICS[k + 1];
  const st = scene(root, { who: CATERPILLAR.id, name: CATERPILLAR.name, back: ["Livres", () => go("livres")], title: c.name, fen, last, side: c.side, steps, intro: c.intro.map(prose), outro: [`À retenir : ${prose(c.keep).replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())}`],
    say: (s) => s.comment || (s.color === c.side ? spoken(purpose(s.before, s.san, { pov: c.side }).slice(0, 1), s, c.side) : ""),
    onDone: (clean) => { const e = (S.classics[c.id] ??= [0, 0]); e[0]++; if (clean) e[1]++; save(); tally("classics"); },
    done: () => (next ? [[next.name, () => go("livres", next.id), ".primary"]] : [["Tous les livres", () => go("livres"), ".primary"]]) });
  st.aside.append(h("p.source", source(c)));
  return () => st.destroy();
}

