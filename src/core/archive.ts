// Parties enregistrées dans le navigateur : le PGN fait foi, les verdicts de l'analyse sont rangés à côté.
import { pgnDate, pgnResult, readPgn, scoreOf, writePgn, type PgnGame } from "./pgn.ts";
import type { Color, Kind } from "../types.ts";

export interface GameRecord {
  id: string;
  /** Fin de la partie, en ms. */
  date: number;
  /** Personnage affronté, ou null pour une partie importée. */
  opp: string | null;
  /** Camp du joueur, ou null s'il n'a pas joué cette partie. */
  color: Color | null;
  /** Points du joueur : 1, 0,5 ou 0. */
  res?: number;
  /** Fin de partie en français : « Échec et mat », « Abandon »… */
  why: string;
  /** Elo du joueur avant et après. */
  elo?: [before: number, after: number];
  pgn: string;
  /** Verdict et perte de chaque coup, puis précision des Blancs et des Noirs. */
  k?: Kind[];
  l?: number[];
  acc?: [white: number | null, black: number | null];
  /** Espérance de gain des Blancs après chaque demi-coup, à partir de la position de départ, en %. */
  w?: number[];
}

export interface NewGame extends Omit<GameRecord, "pgn"> {
  moves: string[];
  clocks?: (number | null)[];
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  control?: string;
}

/** Cadence au format PGN : « 180+2 » en secondes, « - » sans pendule. */
export const timeControlTag = (id: string | undefined): string => {
  const m = id?.match(/^(\d+)\+(\d+)$/);
  return !m ? "-" : +m[2] ? `${+m[1] * 60}+${m[2]}` : String(+m[1] * 60);
};

export function toRecord({ moves, clocks, white, black, whiteElo, blackElo, control, ...game }: NewGame): GameRecord {
  const tags: Record<string, string> = {
    Event: game.opp ? "Partie contre un personnage" : "Partie importée",
    Site: "Ginette",
    Date: pgnDate(game.date),
    Round: "-",
    White: white,
    Black: black,
    Result: pgnResult(game.res, game.color ?? "w"),
  };
  if (whiteElo) tags.WhiteElo = String(whiteElo);
  if (blackElo) tags.BlackElo = String(blackElo);
  tags.TimeControl = timeControlTag(control);
  if (game.why) tags.Termination = game.why;
  return { ...game, pgn: writePgn({ tags, moves, clocks }) };
}

const parsed = new WeakMap<GameRecord, PgnGame>();
/** Contenu du PGN d'une partie, lu une seule fois. */
export function contentOf(game: GameRecord): PgnGame {
  let p = parsed.get(game);
  if (!p) parsed.set(game, (p = readPgn(game.pgn)));
  return p;
}

/** Partie d'un autre site, telle qu'elle a été écrite. `color` : camp du joueur. */
export function fromImport(game: PgnGame, color: Color | null, id: string, date: number): GameRecord {
  const res = color ? scoreOf(game.tags.Result, color) : undefined;
  return { id, date, opp: null, color, ...(res === undefined ? {} : { res }), why: "Partie importée", pgn: writePgn(game) };
}

/** Fichier contenant toutes les parties, de la plus récente à la plus ancienne. */
export const exportAll = (games: GameRecord[]): string => games.map((g) => g.pgn.trimEnd()).join("\n\n") + "\n";

/** Partie de la première version : liste de coups, sans PGN. */
interface LegacyGame extends Omit<GameRecord, "pgn" | "color" | "why"> {
  moves: string[];
  color?: Color | null;
  why?: string;
  white?: string;
  black?: string;
}
const isLegacy = (g: GameRecord | LegacyGame): g is LegacyGame => !("pgn" in g) && Array.isArray((g as LegacyGame).moves);

/** Convertit les parties de la première version ; `nameOf` et `eloOf` décrivent un personnage. */
export function migrateGames(games: (GameRecord | LegacyGame)[], nameOf: (id: string) => string | undefined, eloOf: (id: string) => number | undefined): GameRecord[] {
  return games.map((g) => {
    if (!isLegacy(g)) return g;
    const { white, black, ...rest } = g, color = g.color ?? null, bot = g.opp ? nameOf(g.opp) : undefined;
    const names: Record<Color, string> = { w: white ?? "?", b: black ?? "?" }, elos: Partial<Record<Color, number>> = {};
    if (color && bot && g.opp) {
      const them: Color = color === "w" ? "b" : "w";
      names[color] = "Toi"; names[them] = bot;
      elos[color] = g.elo?.[0]; elos[them] = eloOf(g.opp);
    }
    return toRecord({ ...rest, opp: bot ? g.opp : null, color, why: g.why ?? "", white: names.w, black: names.b, whiteElo: elos.w, blackElo: elos.b });
  });
}
