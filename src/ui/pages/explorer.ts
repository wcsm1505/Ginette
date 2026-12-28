// Explorateur d'ouvertures : nom, fréquence et résultats de chaque suite, avec l'avis du moteur.
import { Chess } from "chess.js";
import { fmt, h, isTyping, swap } from "../dom.ts";
import { go } from "../router.ts";
import { moveSound } from "../sound.ts";
import { iconOf } from "../sections.ts";
import { Table } from "../components/table.ts";
import { MoveList } from "../components/move-list.ts";
import { tool } from "../components/common.ts";
import { openingBook, type OpeningBook, type OpeningInfo, type OpeningName } from "../../core/openings.ts";
import { san } from "../../core/notation.ts";
import { parseUci } from "../../core/uci.ts";
import { analyst } from "../../engine/stockfish.ts";
import { whiteScore } from "../../engine/track.ts";
import type { Move } from "../../types.ts";

const MAX_ROWS = 14;
/** En dessous, les pourcentages de résultats n'ont pas de sens. */
const MIN_GAMES = 10;
const plain = (t: string): string => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

interface Row { move: Move; info: OpeningInfo }

export function openExplorer(root: HTMLElement): () => void {
  const chess = new Chess();
  let alive = true, book: OpeningBook | null = null;
  const table = new Table(root, { kind: "explorer", title: "Explorateur", icon: iconOf("ouvertures-explorateur"), back: { label: "Ouvertures", go: () => go("ouvertures") }, evaluation: true, onMove: (m) => play(m.san) });
  const { board, evalBar } = table, head = h("div.position"), suites = h("div"), found = h("ul.found"), moves = new MoveList((ply) => { while (chess.history().length > ply) chess.undo(); void draw(); });
  const search = h("input", { type: "search", placeholder: "Najdorf, B90…", "aria-label": "Chercher une ouverture", oninput: () => find() });
  table.body.append(search, found, head, moves.el, suites);
  const undo = (): void => { chess.undo(); void draw(); };
  swap(table.foot, tool("first", "Début", () => { chess.reset(); void draw(); }), tool("prev", "Précédent", undo), tool("flip", "Tourner l'échiquier", () => table.flip()));
  const onKey = (e: KeyboardEvent): void => { if (e.key === "ArrowLeft" && !isTyping(e)) undo(); };
  addEventListener("keydown", onKey);

  function play(move: string): void {
    moveSound(chess.move(move).san);
    void draw();
  }
  function find(): void {
    const query = plain(search.value.trim());
    if (query.length < 2 || !book) return void swap(found);
    const hits = book.names.filter(([eco, fr, en]) => plain(`${eco} ${fr} ${en}`).includes(query)).sort((a, b) => a[1].length - b[1].length).slice(0, 12);
    swap(found, hits.length ? hits.map((name) => h("li", h("button.link", { onclick: () => load(name) }, `${name[1]} · ${name[0]}`))) : h("li.sub", "Aucune ouverture de ce nom."));
  }
  function load(name: OpeningName): void {
    chess.reset();
    for (const move of name[3].split(" ")) chess.move(move);
    swap(found);
    search.value = "";
    void draw();
  }

  const row = ({ move, info }: Row, total: number, parent: string | undefined): HTMLElement => {
    const share = (100 * info.n) / total, white = (100 * info.w) / (info.n || 1), black = (100 * info.b) / (info.n || 1), name = info.name?.[1];
    const label = name && name !== parent ? (parent && name.startsWith(parent) ? name.slice(parent.length).replace(/^[\s:,]+/, "") : name) : null;
    return h("tr", { onclick: () => play(move.san), title: `Blancs ${Math.round(white)} %, nulles ${Math.round(100 - white - black)} %, Noirs ${Math.round(black)} %` },
      h("td", h("button.link", san(move.san)), label ? h("small", label) : null),
      h("td", info.n ? `${fmt(share, share < 10 ? 1 : 0)} %` : "—"),
      h("td", info.n >= MIN_GAMES ? h("span.wdb", { style: { "--w": white, "--b": black } }, h("i"), h("u"), h("s")) : h("small", "trop peu de parties")));
  };

  async function draw(): Promise<void> {
    const fen = chess.fen(), history = chess.history({ verbose: true }), last = history.at(-1);
    board.set({ fen, last, movable: "both" });
    board.arrows([]);
    board.clearBadges();
    moves.render({ moves: history, current: history.length });
    book ??= await openingBook();
    if (!alive || !book || fen !== chess.fen()) return;
    const known = book, name = known.nameOf([new Chess().fen(), ...history.map((m) => m.after)]), here = known.info(fen);
    if (last && here?.theory) board.badge(last.to, "book", { quiet: true });
    swap(head, h("h2", name?.[1] ?? "Position de départ"), h("p.sub", name ? `${name[0]} · ${name[2]}` : "Joue un coup ou choisis une suite."), h("p.sub", here?.n ? `${here.n.toLocaleString("fr-FR")} parties` : "Position absente de l'échantillon."));
    const rows = chess.moves({ verbose: true }).flatMap((move): Row[] => { const info = known.info(move.after); return info ? [{ move, info }] : []; }).sort((a, b) => b.info.n - a.info.n);
    const total = rows.reduce((sum, r) => sum + r.info.n, 0) || 1;
    swap(suites, rows.length ? h("table.explore", h("thead", h("tr", h("th", "Coup"), h("th", "Fréquence"), h("th", "Blancs, nulles, Noirs"))), h("tbody", rows.slice(0, MAX_ROWS).map((r) => row(r, total, name?.[1])))) : h("p.sub", "Fin de la théorie connue."));
    const lines = await analyst().get(fen, "normal");
    if (!alive || !lines?.length || fen !== chess.fen()) return;
    evalBar.set(whiteScore(lines, fen));
    const best = parseUci(lines[0].uci);
    board.arrows([[best.from, best.to]]);
  }
  void draw();
  return () => { alive = false; removeEventListener("keydown", onKey); table.destroy(); };
}
