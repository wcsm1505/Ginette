// Écran « Ouvertures » : cours commentés, entraînement espacé et explorateur.
import { h, add, swap, plural, svg, ICON, fmt } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { moveSound } from "./sound.js";
import { LESSONS } from "../../data/lessons.js";
import { NOTES } from "../../data/opening-notes.js";
import { parseLine } from "../core/lesson-parse.js";
import { noted } from "../core/speech.js";
import { prose, san, numbered } from "../core/notation.js";
import { review, isDue, intervalDays } from "../core/srs.js";
import { openingBook } from "../core/openings.js";
import { characterById } from "../core/characters.js";
import { analyst } from "../engine/stockfish.js";
import { Chess } from "../../vendor/chess.js";
import { evalBar, iconBtn, mini, sect, ol, ul } from "./parts.js";
import { whiteScore } from "./annotate.js";
import { scene } from "./scene.js";
import { talker, fold } from "./speak.js";
import { guideHead, options } from "./guide-view.js";
import { dueLines, nextLine } from "./today.js";
import { go } from "./router.js";

const START = new Chess().fen(), key = (L, i) => `${L.id}:${i}`, card = (L, i) => S.lines[key(L, i)], LEVEL = ["", "Débutant", "Intermédiaire", "Avancé"], TEACHER = characterById("clara");
/** Explication d'un coup : commentaire du cours, sinon note rédigée pour cette position. */
export const noteOf = (s) => (s.comment ? prose(s.comment) : prose(NOTES[s.fen.split(" ").slice(0, 4).join(" ")] ?? ""));
const FAMILY_WHY = { "Bases": "Les règles communes à toutes les ouvertures, et les pièges des premiers coups. À faire en premier.", "1. e4 e5": "Tu joues 1. e4 et les Noirs répondent 1… e5. Le centre s'ouvre vite, les pièces se développent facilement.", "1. d4": "Tu joues 1. d4. Le pion est protégé par la dame, le centre reste souvent fermé plus longtemps.", "Flanc": "Tu contrôles le centre à distance, avec un pion latéral.", "Contre 1. e4": "Tu as les Noirs et les Blancs ont joué 1. e4. Choisis une seule de ces défenses.", "Contre 1. d4": "Tu as les Noirs et les Blancs ont joué 1. d4. Choisis une seule de ces défenses." };
const endFen = (v) => parseLine(v.pgn).at(-1).fen, known = (L) => L.lines.filter((_, i) => (card(L, i)?.box ?? 0) >= 1).length;
export function openingsView(root, param) {
  if (param === "explorateur") return explorer(root);
  if (param === "revision") { const d = dueLines()[0]; return d ? line(root, d.L, d.i, "drill", true) : (go("ouvertures"), null); }
  // Paramètre : <cours>[-<ligne>-<mode>] ; l'identifiant du cours peut contenir un tiret (gambit-dame).
  const L = LESSONS.find((x) => param === x.id || param?.startsWith(x.id + "-"));
  if (!L) return index(root);
  const [i, mode] = param.slice(L.id.length + 1).split("-");
  return i && L.lines[i] ? line(root, L, +i, mode === "drill" ? "drill" : "learn") : course(root, L);
}
function index(root) {
  const n = dueLines().length, x = nextLine(), v = x.L.lines[x.i], groups = new Map(); for (const L of LESSONS) groups.set(L.family, [...(groups.get(L.family) ?? []), L]);
  const guide = guideHead("ouvertures", { image: "ouvertures", advice: n ? `${n > 1 ? `${n} lignes sont` : "Une ligne est"} à réviser. Commence par là.` : null });
  add(root, [guide.el, options([
    n ? { fen: endFen(dueLines()[0].L.lines[dueLines()[0].i]), side: dueLines()[0].L.side, title: `Réviser ${plural(n, "ligne")}`, sub: "De mémoire", go: () => go("ouvertures", "revision") } : null,
    { fen: endFen(v), side: v.side ?? x.L.side, title: v.name, sub: `Apprendre · ${x.L.name}`, go: () => go("ouvertures", `${x.L.id}-${x.i}-learn`) },
    { fen: START, title: "Explorateur", sub: "Joue librement, je te donne le nom et les chiffres", go: () => go("ouvertures", "explorateur") }]),
    [...groups].map(([f, list]) => h("section.sect", h("h2", f), h("div.tiles", list.map((L) => h("button.tile" + (known(L) === L.lines.length ? ".did" : ""), { onclick: () => go("ouvertures", L.id) }, mini(parseLine(L.lines[f === "Bases" ? 3 : 0].pgn)[5].fen, L.side), h("b", L.name), h("small", known(L) ? `${known(L)} sur ${L.lines.length}` : LEVEL[L.level])))))),
    fold("Méthode : quoi apprendre, et dans quel ordre", sect("Les cinq objectifs d'une ouverture", ol(["Contrôler le centre : les cases d4, e4, d5 et e5.", "Développer les cavaliers et les fous, une pièce par coup.", "Mettre le roi en sécurité par le roque, en général avant le dixième coup.", "Ne pas sortir la dame trop tôt : chaque attaque contre elle fait perdre un coup.", "Relier les tours : plus aucune pièce entre elles sur la première rangée."])),
      sect("Comment travailler", ol(["Commence par les principes.", "Choisis une ouverture avec les Blancs, une défense contre 1. e4 et une contre 1. d4. Trois chapitres suffisent. Tu hésites ? Italienne, Caro-Kann et Slave.", "Apprends une ligne avec la Duchesse, puis rejoue-la de mémoire.", "Reviens quand l'application le demande : les révisions s'espacent de 1 jour à plusieurs mois."])),
      sect("Les familles", h("dl.expl", Object.entries(FAMILY_WHY).map(([k, w]) => h("div", h("dt", k), h("dd", w))))))]);
  return guide.destroy;
}
/** Page d'une ouverture : la Duchesse la présente, chaque ligne mène à l'échiquier. */
function course(root, L) {
  const talk = talker(TEACHER.id, { cls: ".teacher", size: 84, name: TEACHER.name }), state = (i) => { const c = card(L, i); return !c ? "nouvelle" : isDue(c) ? "à réviser" : `sue, révision dans ${plural(Math.max(1, Math.ceil((c.due - Date.now()) / 864e5)), "jour")}`; };
  add(root, [h("header.course", h("button.back", { onclick: () => go("ouvertures") }, svg(ICON.prev), "Ouvertures"), h("h1", L.name), talk.el),
    options(L.lines.map((v, i) => { const side = v.side ?? L.side, c = card(L, i); return { fen: endFen(v), side, title: v.name, sub: [v.trap ? "piège" : null, side !== L.side ? `avec les ${side === "w" ? "Blancs" : "Noirs"}` : null, state(i)].filter(Boolean).join(" · "), go: () => go("ouvertures", `${L.id}-${i}-${c ? "drill" : "learn"}`) }; })),
    fold("Plans et idées", ul(L.ideas.map(prose))), fold("Pour qui", h("p", L.why))]);
  talk.say([L.summary, "Choisis une ligne. Je joue l'autre camp."]); return () => talk.stop();
}
/** Une ligne : apprise avec la Duchesse, flèche à l'appui, ou rejouée de mémoire. */
function line(root, L, i, mode, session = false) {
  const v = L.lines[i], side = v.side ?? L.side, steps = parseLine(v.pgn), learn = mode === "learn", home = [L.name, () => go("ouvertures", L.id)], next = L.lines.findIndex((_, n) => n > i && !S.lines[key(L, n)]);
  const left = () => dueLines().filter((d) => !(d.L === L && d.i === i)).length, again = ["Rejouer de mémoire", () => go("ouvertures", `${L.id}-${i}-drill`), ".primary"];
  return scene(root, { who: TEACHER.id, name: TEACHER.name, back: home, title: v.name, fen: START, side, steps, guide: learn, other: "Mais cette ligne étudie un autre plan.",
    intro: learn ? [`Tu as les ${side === "w" ? "Blancs" : "Noirs"}. Suis les flèches, je t'explique chaque coup.`] : ["De mémoire, cette fois. Sans flèches."],
    say: (s) => (learn ? noted(noteOf(s), s.color === side ? "tu" : "je", s.color) : s.color === side || !s.glyph.includes("?") ? "" : `${san(s.san)}. Punis-moi.`),
    onDone: learn ? undefined : (clean) => { const k = key(L, i); S.lines[k] = review(S.lines[k], clean); if (!clean && !S.lines[k].box) S.lines[k].box = 0; save(); tally("lines"); },
    outro: (clean) => (learn ? ["Fin de la ligne. Rejoue-la de mémoire : c'est ce qui la fixe."] : clean ? [`Ligne sue sans faute ! On la revoit dans ${plural(intervalDays(S.lines[key(L, i)]), "jour")}.`] : ["Tu y es presque. Recommence tout de suite, pendant qu'elle est fraîche."]),
    done: (clean) => (learn ? [again] : !clean ? [] : session && left() ? [[`Suivante (${left()})`, () => go("ouvertures", "revision"), ".primary"]] : next > 0 ? [["Ligne suivante", () => go("ouvertures", `${L.id}-${next}-learn`), ".primary"]] : [["Retour", home[1], ".primary"]]),
    aside: [learn ? h("button.link", { onclick: again[1] }, "Je la connais déjà : rejouer de mémoire") : h("button.link", { onclick: () => go("ouvertures", `${L.id}-${i}-learn`) }, "Revoir la ligne avec les explications"), fold("Les coups", h("p.line", numbered(steps.map((s) => s.san), 0)))] }).destroy;
}
function explorer(root) {
  const c = new Chess(), board = new Board({ orientation: "w", onMove: (m) => play(m.san) }), bar = evalBar(), head = h("div.result"), table = h("div"), search = h("input", { type: "search", id: "open-search", placeholder: "Chercher une ouverture : Najdorf, B90…", oninput: () => find() }), found = h("ul.found"); let alive = true, book = null;
  root.append(h("section.game.trainer", h("div.col-board", h("div.crumb", h("button.back", { onclick: () => go("ouvertures") }, svg(ICON.prev), "Ouvertures"), h("b", "Explorateur")), h("div.board-row", bar.el, h("div.holder", board.el)), h("div.tools", iconBtn("first", "Début", () => { c.reset(); draw(); }), iconBtn("prev", "Précédent", () => { c.undo(); draw(); }), iconBtn("flip", "Tourner", () => { board.flip(); bar.flip(board.orientation); }))), h("aside.col-side", search, found, head, table)));
  document.body.classList.add("in-game");
  const play = (s) => { moveSound(c.move(s)); draw(); };
  const keys = (e) => { if (e.key === "ArrowLeft" && e.target.tagName !== "INPUT") { c.undo(); draw(); } }; addEventListener("keydown", keys);
  function find() {
    const q = search.value.trim().toLowerCase(); swap(found); if (q.length < 2 || !book) return;
    const norm = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), hits = book.names.filter((n) => norm(n.slice(0, 3).join(" ")).includes(norm(q))).sort((x, y) => x[1].length - y[1].length).slice(0, 12);
    swap(found, hits.length ? hits.map((n) => h("li", h("button.link", { onclick: () => load(n) }, `${n[1]} · ${n[0]}`))) : h("li.sub", "Aucune ouverture de ce nom."));
  }
  function load(n) { c.reset(); for (const s of n[3].split(" ")) c.move(s); swap(found); search.value = ""; draw(); }
  async function draw() {
    const fen = c.fen(), hist = c.history({ verbose: true }), last = hist.at(-1); board.set({ fen, lastMove: last && [last.from, last.to], movable: "both" }); board.arrows([]); board.clearBadges();
    book ??= await openingBook(); if (!alive || !book || fen !== c.fen()) return;
    const fens = [START, ...hist.map((m) => m.after)], n = book.nameOf(fens), here = book.info(fen); if (last && here?.theory) board.badge(last.to, "book", { quiet: true });
    swap(head, h("h2", n ? n[1] : "Position de départ"), h("p", n ? `${n[0]} · ${n[2]}` : "Joue un coup ou choisis une suite ci-dessous."), hist.length ? h("p.line", numbered(hist.map((m) => m.san), 0)) : null, h("p.sub", here?.n ? `${here.n.toLocaleString("fr-FR")} parties dans l'échantillon.` : "Position absente de l'échantillon."));
    const rows = c.moves({ verbose: true }).map((m) => ({ m, i: book.info(m.after) })).filter((r) => r.i).sort((a, b) => b.i.n - a.i.n), tot = rows.reduce((a, r) => a + r.i.n, 0) || 1;
    swap(table, rows.length ? h("table.explore", h("thead", h("tr", h("th", "Coup"), h("th", "Fréquence"), h("th", "Blancs / nulle / Noirs"))), h("tbody", rows.slice(0, 14).map(({ m, i }) => { const nm = i.name, w = (100 * i.w) / (i.n || 1), b = (100 * i.b) / (i.n || 1); return h("tr", { onclick: () => play(m.san), title: `${Math.round(w)} % / ${Math.round(100 - w - b)} % / ${Math.round(b)} %` }, h("td", h("button.link", san(m.san)), nm && nm[1] !== n?.[1] ? h("small", nm[1].startsWith(n?.[1] ?? "·") ? nm[1].slice(n[1].length).replace(/^[\s:,]+/, "") : nm[1]) : null), h("td", i.n ? fmt((100 * i.n) / tot, i.n / tot < 0.1 ? 1 : 0) + " %" : "—"), h("td", i.n >= 10 ? h("span.wdb", { style: { "--w": w, "--b": b } }, h("i"), h("u"), h("s")) : h("small", "trop peu de parties"))); }))) : h("p.sub", "Fin de la théorie connue."));
    const l = await analyst().get(fen, "normal"); if (alive && l?.length && fen === c.fen()) { bar.set(whiteScore(l, fen)); board.arrows([[l[0].uci.slice(0, 2), l[0].uci.slice(2, 4)]]); }
  }
  draw();
  return () => { alive = false; removeEventListener("keydown", keys); document.body.classList.remove("in-game"); analyst().cancel(); board.destroy(); };
}
