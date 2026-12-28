// Page « Parties » : archive au format PGN, import et export.
import { add, download, h, plural, svg, toast } from "../dom.ts";
import { S } from "../store.ts";
import { go } from "../router.ts";
import { ICON } from "../icons.ts";
import { portrait } from "../avatars.ts";
import { guideHead } from "../guide.ts";
import { accuracyOf, addGame, newId, plies, sidesOf } from "../games.ts";
import { percent, section } from "../components/common.ts";
import { contentOf, exportAll, fromImport, type GameRecord } from "../../core/archive.ts";
import { readAll } from "../../core/pgn.ts";
import type { Color } from "../../types.ts";

const day = (ms: number): string => new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
/** « 180+2 » -> « 3 | 2 » ; vide sans pendule. */
export function controlLabel(tag: string | undefined): string {
  const [, base, inc] = tag?.match(/^(\d+)(?:\+(\d+))?$/) ?? [];
  return base ? `${+base / 60}${inc ? ` | ${inc}` : " min"}` : "";
}

function row(game: GameRecord): HTMLElement {
  const sides = sidesOf(game), { tags } = contentOf(game), result = tags.Result;
  const side = (color: Color): HTMLElement => h("span.side", portrait(sides[color].id), h("b", sides[color].name), sides[color].elo ? h("span.elo", `(${sides[color].elo})`) : null);
  const outcome = game.res === undefined ? "" : game.res === 1 ? "won" : game.res === 0 ? "lost" : "drawn", label = { won: "Victoire", lost: "Défaite", drawn: "Nulle", "": "" }[outcome];
  const control = controlLabel(tags.TimeControl), accuracy = (color: Color): HTMLElement => h("span", percent(accuracyOf(game, color)));
  return h("tr", { onclick: () => go("analyse", game.id) },
    h("td.pace", svg(ICON[control ? "clock" : "infinite"]), h("small", control || "Libre")),
    h("td.players", side("w"), side("b")),
    h("td.outcome", h("span.scores", h("span", result === "1-0" ? "1" : result === "0-1" ? "0" : result === "*" ? "–" : "½"), h("span", result === "0-1" ? "1" : result === "1-0" ? "0" : result === "*" ? "–" : "½")), h("i", { className: outcome, title: label, "aria-label": label }, { won: "+", lost: "−", drawn: "=", "": "" }[outcome])),
    h("td.accuracy", accuracy("w"), accuracy("b")),
    h("td.count", String(Math.ceil(plies(game) / 2))),
    h("td.when", day(game.date)),
    h("td.open", h("a.button", { href: `#analyse-${game.id}` }, "Revoir")));
}
export const gamesTable = (games: GameRecord[]): HTMLElement =>
  h("table.games", h("thead", h("tr", h("th.pace"), h("th", "Joueurs"), h("th", "Résultat"), h("th", "Précision"), h("th.count", "Coups"), h("th.when", "Date"), h("th.open"))), h("tbody", games.map(row)));

/** Import d'un ou plusieurs PGN, collés ou lus dans un fichier. */
function importer(): HTMLElement {
  const text = h("textarea", { rows: 6, placeholder: "1. e4 e5 2. Nf3 Nc6 …", "aria-label": "PGN" }), error = h("p.error", { role: "alert" });
  const side = h("select", { "aria-label": "Mon camp" }, h("option", { value: "w" }, "Je joue les Blancs"), h("option", { value: "b" }, "Je joue les Noirs"), h("option", { value: "" }, "Je n'ai pas joué cette partie"));
  const file = h("input", { type: "file", accept: ".pgn,text/plain", hidden: true, onchange: () => { void file.files?.[0]?.text().then((t) => { text.value = t; }); } });
  const run = (): void => {
    const { games, errors } = readAll(text.value), valid = games.filter((g) => g.moves.length);
    if (!valid.length) {
      error.textContent = "Ce texte n'est pas un PGN lisible. Vérifie qu'il contient la liste des coups.";
      return;
    }
    const added = valid.map((g) => addGame(fromImport(g, (side.value || null) as Color | null, newId(), Date.now())));
    if (errors) toast(`${plural(errors, "partie illisible", "parties illisibles")}, ${plural(added.length, "importée")}.`);
    if (added.length === 1) go("analyse", added[0].id);
    else go("parties");
  };
  return h("div.importer", h("p", "Colle le PGN d'une partie Chess.com ou Lichess (bouton « Partager », puis « PGN »), ou ouvre un fichier."), text,
    h("div.row", side, h("button", { onclick: () => file.click() }, "Ouvrir un fichier"), h("button.primary", { onclick: run }, "Importer")), file, error);
}

const PAGE = 30;
export function gamesPage(root: HTMLElement): () => void {
  const guide = guideHead("parties"), list = h("div.table-scroll"), { games } = S;
  let shown = PAGE;
  const draw = (): void => {
    list.replaceChildren(gamesTable(games.slice(0, shown)));
    if (shown < games.length) list.append(h("button.wide-button", { onclick: () => { shown += PAGE; draw(); } }, "Afficher plus"));
  };
  if (games.length) draw();
  else list.append(h("p.empty", "Aucune partie pour l'instant. ", h("a", { href: "#jouer" }, "Jouer une partie")));
  add(root, [guide.el, list,
    games.length ? h("div.row", h("button", { onclick: () => download("ginette.pgn", exportAll(games)) }, svg(ICON.save), "Tout enregistrer en PGN")) : null,
    section("Analyser une autre partie", importer())]);
  return guide.destroy;
}
