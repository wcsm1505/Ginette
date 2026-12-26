// Écran « Ouvertures » : cours commentés, entraînement espacé et explorateur.
import { h, swap, plural, toast, svg, ICON, fmt } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { moveSound, sound } from "./sound.js";
import { LESSONS } from "../../data/lessons.js";
import { parseLine } from "../core/lesson-parse.js";
import { prose, san, moveLabel, numbered } from "../core/notation.js";
import { review, isDue, intervalDays } from "../core/srs.js";
import { openingBook } from "../core/openings.js";
import { analyst } from "../engine/stockfish.js";
import { Chess } from "../../vendor/chess.js";
import { formatScore } from "../core/evaluation.js";
import { pageHead, evalBar, iconBtn } from "./parts.js";
import { whiteScore } from "./annotate.js";
import { go } from "./router.js";

const START = new Chess().fen(), key = (L, i) => `${L.id}:${i}`, card = (L, i) => S.lines[key(L, i)], LEVEL = ["", "Débutant", "Intermédiaire", "Avancé"];
const due = () => LESSONS.flatMap((L) => L.lines.map((v, i) => ({ L, i })).filter(({ i }) => isDue(card(L, i))));
export function openingsView(root, param) {
  if (param === "explorateur") return explorer(root);
  if (param === "revision") { const d = due()[0]; return d ? trainer(root, d.L, d.i, "drill", true) : (go("ouvertures"), null); }
  // Paramètre : <cours>[-<ligne>-<mode>] ; l'identifiant du cours peut contenir un tiret (gambit-dame).
  const L = LESSONS.find((x) => param === x.id || param?.startsWith(x.id + "-"));
  if (!L) return index(root);
  const [line, mode] = param.slice(L.id.length + 1).split("-");
  return line && L.lines[line] ? trainer(root, L, +line, mode === "drill" ? "drill" : "learn") : lesson(root, L);
}
function index(root) {
  const n = due().length, groups = new Map(); for (const L of LESSONS) groups.set(L.family, [...(groups.get(L.family) ?? []), L]);
  root.append(pageHead("Ouvertures", `${LESSONS.length} cours, ${LESSONS.reduce((a, L) => a + L.lines.length, 0)} lignes. Chaque coup enseigné a été contrôlé par Stockfish 19.`, { piece: "pawn" }, h("div.row", n ? h("button.primary", { onclick: () => go("ouvertures", "revision") }, `Réviser ${plural(n, "ligne")}`) : null, h("button", { onclick: () => go("ouvertures", "explorateur") }, "Ouvrir l'explorateur"))));
  for (const [f, list] of groups) root.append(h("section.group", h("h2", f), h("div.lessons", list.map((L) => {
    const known = L.lines.filter((_, i) => (card(L, i)?.box ?? 0) >= 1).length, fen = parseLine(L.lines[f === "Bases" ? 3 : 0].pgn)[Math.min(5, 99)].fen;
    return h("button.lesson", { onclick: () => go("ouvertures", L.id) }, mini(fen, L.side), h("span.lt", h("b", L.name), h("span.sub", `${L.side === "w" ? "Avec les Blancs" : "Avec les Noirs"} · ${LEVEL[L.level]}`), h("span.desc", L.summary), h("span.meter", { style: { "--v": known / L.lines.length } }, h("i"), h("small", `${known} / ${L.lines.length} lignes sues`))));
  }))));
}
/** Diagramme statique léger. */
export function mini(fen, side = "w") {
  const rows = fen.split(" ")[0].split("/"), el = h("span.mini.cg-wrap"), N = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
  rows.forEach((r, y) => { let x = 0; for (const c of r) { if (+c) { x += +c; continue; } const X = side === "w" ? x : 7 - x, Y = side === "w" ? y : 7 - y; el.append(h(`piece.${N[c.toLowerCase()]}.${c === c.toLowerCase() ? "black" : "white"}`, { style: { left: X * 12.5 + "%", top: Y * 12.5 + "%" } })); x++; } });
  return el;
}
function lesson(root, L) {
  root.append(pageHead(L.name, L.summary, { piece: "pawn", back: h("button.back", { onclick: () => go("ouvertures") }, svg(ICON.prev), "Ouvertures") }),
    h("div.two", h("section.panel", h("h2", "Plans et idées"), h("ul.ideas", L.ideas.map((t) => h("li", prose(t)))), h("p.sub", h("b", "Pour qui : "), L.why)),
      h("section.panel", h("h2", "Lignes"), h("ol.linelist", L.lines.map((v, i) => { const c = card(L, i), side = v.side ?? L.side, steps = parseLine(v.pgn);
        return h("li", h("div", h("b", v.name), h("span.sub", [v.trap ? "Piège" : null, side !== L.side ? `vu avec les ${side === "w" ? "Blancs" : "Noirs"}` : null, plural(Math.ceil(steps.length / 2), "coup"), c ? (isDue(c) ? "à réviser" : `sue, révision dans ${plural(Math.max(1, Math.ceil((c.due - Date.now()) / 864e5)), "jour")}`) : "nouvelle"].filter(Boolean).join(" · ")), h("span.line", numbered(steps.slice(0, 8).map((s) => s.san), 0), " …")),
          h("div.row", h("button" + (c ? "" : ".primary"), { onclick: () => go("ouvertures", `${L.id}-${i}-learn`) }, "Apprendre"), h("button" + (c ? ".primary" : ""), { onclick: () => go("ouvertures", `${L.id}-${i}-drill`) }, "S'entraîner"))); })))));
}
function trainer(root, L, i, mode, session = false) {
  const v = L.lines[i], side = v.side ?? L.side, steps = parseLine(v.pgn); let at = 0, errors = 0, tries = 0, alive = true, done = false;
  const board = new Board({ orientation: side, onMove: played }), card = h("div.verdict-slot", { "aria-live": "polite" }), bar = h("div.dots"), nav = h("div.tools");
  root.append(h("section.game.trainer", h("div.col-board", h("div.crumb", h("button.back", { onclick: () => go("ouvertures", L.id) }, svg(ICON.prev), L.name), h("b", v.name)), h("div.board-row.nobar", h("div.holder", board.el)), bar), h("aside.col-side", h("div.seg", { role: "tablist" }, [["learn", "Apprendre"], ["drill", "S'entraîner"]].map(([k, l]) => h("button", { role: "tab", "aria-selected": String(mode === k), "aria-checked": String(mode === k), onclick: () => k !== mode && go("ouvertures", `${L.id}-${i}-${k}`) }, l))), card, nav)));
  document.body.classList.add("in-game");
  const keys = (e) => { if (mode === "learn") { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); } }; addEventListener("keydown", keys);
  const fenAt = (k) => (k ? steps[k - 1].fen : START), fr = (s) => moveLabel(s.ply, s.san) + s.glyph;
  const pos = (movable) => { const s = steps[at - 1]; board.set({ fen: fenAt(at), lastMove: s && [s.from, s.to], movable }); swap(bar, steps.map((s, k) => h("i" + (k < at ? ".on" : "") + (s.color === side ? ".me" : "")))); };
  const kindOf = (s) => (s.glyph.startsWith("??") ? "blunder" : s.glyph === "?" ? "mistake" : s.glyph === "?!" ? "inaccuracy" : s.glyph === "!!" ? "brilliant" : s.glyph === "!" ? "great" : v.trap ? "best" : "book");
  function step(d) {
    const to = Math.max(0, Math.min(steps.length, at + d)); if (to === at) return; if (d > 0) moveSound(steps[at]); at = to; pos(null); board.clearBadges();
    const s = steps[at - 1], n = steps[at]; if (s && (s.comment || s.glyph)) board.badge(s.to, kindOf(s));
    board.arrows(n ? [[n.from, n.to, n.color === side ? "best" : "plan"]] : []); text();
  }
  function text() {
    const s = steps[at - 1];
    swap(card, h("div.verdict.plain", h("div.vt", h("h3", s ? fr(s) : v.name), h("p", s ? (s.comment ? prose(s.comment) : s.color === side ? "Coup de la ligne." : "Réponse adverse.") : `${steps.length} demi-coups. Avance avec la flèche : le prochain coup est indiqué sur l'échiquier.`), at === steps.length ? h("p", h("b", "Fin de la ligne. "), "Rejoue-la maintenant de mémoire pour la fixer.") : null)));
    swap(nav, iconBtn("first", "Début", () => step(-99)), iconBtn("prev", "Précédent", () => step(-1)), at === steps.length ? h("button.primary", { onclick: () => go("ouvertures", `${L.id}-${i}-drill`) }, "S'entraîner") : iconBtn("next", "Suivant", () => step(1), ".primary"));
  }
  function ask() {
    if (!alive) return; const s = steps[at]; tries = 0;
    if (!s) return end();
    if (s.color !== side) { pos(null); setTimeout(() => { if (!alive) return; moveSound(s); at++; pos(null); if (s.glyph.includes("?")) board.badge(s.to, kindOf(s)); say(s); ask(); }, at ? 520 : 350); return; }
    pos(side); swap(nav, h("button", { onclick: () => { errors++; board.arrows([[s.from, s.to]]); } }, "Montrer le coup"));
    if (!at) swap(card, h("div.verdict.plain", h("div.vt", h("h3", v.name), h("p", "Joue les coups de la ligne de mémoire. L'adversaire répond automatiquement."))));
  }
  const say = (s) => s.comment && swap(card, h("div.verdict.plain", h("div.vt", h("h3", fr(s)), h("p", prose(s.comment)))));
  function played(m) {
    const s = steps[at]; if (!s || done) return;
    if (m.san === s.san) { moveSound(m); board.arrows([]); board.clearBadges(); at++; pos(null); board.badge(s.to, kindOf(s)); say(s); ask(); return; }
    errors++; tries++; sound("miss"); const c = new Chess(fenAt(at)); c.move(m.san); board.set({ fen: c.fen(), lastMove: [m.from, m.to] }); board.badge(m.to, "miss");
    swap(card, h("div.verdict", { style: { "--c": "#ee6b55" } }, h("div.vt", h("h3", `${san(m.san)} n'est pas le coup de cette ligne`), h("p", tries > 1 ? `Le coup attendu est ${san(s.san)}.` : "Essaie encore."))));
    setTimeout(() => { if (!alive) return; board.clearBadges(); pos(side); if (tries > 1) board.arrows([[s.from, s.to]]); }, 900);
  }
  function end() {
    done = true; const k = key(L, i), ok = errors === 0; S.lines[k] = review(S.lines[k], ok); if (!ok && !S.lines[k].box) S.lines[k].box = 0; save(); tally("lines"); sound(ok ? "win" : "book"); pos(null);
    const next = L.lines.findIndex((_, n) => n > i && !S.lines[key(L, n)]), left = due().filter((d) => !(d.L === L && d.i === i)).length;
    swap(card, h("div.verdict.plain", h("div.vt", h("h3", ok ? "Ligne sue sans faute" : `Ligne terminée, ${plural(errors, "erreur")}`), h("p", ok ? `Prochaine révision dans ${plural(intervalDays(S.lines[k]), "jour")}.` : "Elle reste à réviser. Recommence-la tout de suite pour la fixer."), steps.at(-1).comment ? h("p", prose(steps.at(-1).comment)) : null)));
    swap(nav, h("button" + (ok ? "" : ".primary"), { onclick: () => { at = 0; errors = 0; done = false; board.clearBadges(); board.arrows([]); ask(); } }, "Recommencer"), session && left ? h("button.primary", { onclick: () => go("ouvertures", "revision") }, `Suivante (${left})`) : next > 0 ? h("button" + (ok ? ".primary" : ""), { onclick: () => go("ouvertures", `${L.id}-${next}-learn`) }, "Ligne suivante") : h("button", { onclick: () => go("ouvertures", L.id) }, "Retour au cours"));
  }
  if (mode === "learn") { pos(null); board.arrows([[steps[0].from, steps[0].to, steps[0].color === side ? "best" : "plan"]]); text(); } else ask();
  return () => { alive = false; removeEventListener("keydown", keys); document.body.classList.remove("in-game"); board.destroy(); };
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
