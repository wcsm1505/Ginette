// Lecture et écriture du format PGN (Portable Game Notation), lisible par Lichess, Chess.com et ChessBase.
import { Chess } from "chess.js";
import type { Color } from "../types.ts";

export type PgnResult = "1-0" | "0-1" | "1/2-1/2" | "*";
export interface PgnGame {
  tags: Record<string, string>;
  /** Coups en SAN anglaise. */
  moves: string[];
  /** Temps restant du joueur après chaque coup, en ms (commentaires [%clk]). */
  clocks: (number | null)[];
  /** Position de départ si ce n'est pas la position initiale. */
  start: string | null;
}

const ROSTER = ["Event", "Site", "Date", "Round", "White", "Black", "Result"];
const UNKNOWN: Record<string, string> = { Date: "????.??.??", Result: "*" };

export const pgnDate = (ms: number): string => {
  const d = new Date(ms);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join(".");
};

/** `score` : points du camp `color` (1, 0,5 ou 0), absent si la partie n'est pas finie. */
export function pgnResult(score: number | undefined, color: Color): PgnResult {
  if (score === undefined) return "*";
  if (score === 0.5) return "1/2-1/2";
  return (score === 1) === (color === "w") ? "1-0" : "0-1";
}
/** Points de `color` d'après le résultat écrit, ou undefined si la partie n'est pas finie. */
export function scoreOf(result: string | undefined, color: Color): number | undefined {
  if (result === "1/2-1/2") return 0.5;
  if (result === "1-0" || result === "0-1") return (result === "1-0") === (color === "w") ? 1 : 0;
  return undefined;
}

const clockTag = (ms: number): string => {
  const s = ms / 1000, h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return `[%clk ${h}:${String(m).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}]`;
};
const readClock = (comment: string): number | null => {
  const m = comment.match(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/);
  return m ? Math.round((+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000) : null;
};

// chess.js ne lit pas les guillemets échappés (\") que le format autorise dans une balise : ils deviennent des apostrophes.
const tagValue = (v: string): string => v.replace(/["\\]/g, "'").replace(/\s+/g, " ");
const readable = (text: string): string => text.replace(/^[ \t]*\[\w+ ".*\][ \t]*$/gm, (line) => line.replace(/\\["\\]/g, "'"));

export function writePgn({ tags, moves, clocks = [], start = null }: Partial<PgnGame> & Pick<PgnGame, "tags" | "moves">): string {
  const all: Record<string, string> = { ...tags };
  if (start) { all.SetUp = "1"; all.FEN = start; }
  const names = [...ROSTER, ...Object.keys(all).filter((k) => !ROSTER.includes(k))];
  const head = names.map((k) => `[${k} "${tagValue(all[k] ?? UNKNOWN[k] ?? "?")}"]`).join("\n");

  const first = (start ?? "").split(" "), offset = start ? (+first[5] - 1) * 2 + (first[1] === "b" ? 1 : 0) : 0;
  const words: string[] = [];
  moves.forEach((san, i) => {
    const ply = offset + i, clock = clocks[i], afterComment = i > 0 && clocks[i - 1] != null;
    if (ply % 2 === 0) words.push(`${ply / 2 + 1}.`);
    else if (i === 0 || afterComment) words.push(`${(ply - 1) / 2 + 1}...`);
    words.push(san);
    if (clock != null) words.push(`{${clockTag(clock)}}`);
  });
  words.push(all.Result ?? "*");

  // Le format impose des lignes de moins de 80 caractères.
  const lines = [""];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last && last.length + w.length + 1 > 79) lines.push(w);
    else lines[lines.length - 1] = last ? `${last} ${w}` : w;
  }
  return `${head}\n\n${lines.join("\n")}\n`;
}

/** Lit une partie ; lève une erreur si le texte n'est pas un PGN valide. */
export function readPgn(text: string): PgnGame {
  const chess = new Chess();
  chess.loadPgn(readable(text.trim()));
  const history = chess.history({ verbose: true }), tags = { ...chess.getHeaders() };
  const comments = new Map(chess.getComments().map((c) => [c.fen, c.comment ?? ""]));
  const start = tags.FEN ?? null;
  delete tags.FEN; delete tags.SetUp;
  return { tags, moves: history.map((m) => m.san), clocks: history.map((m) => readClock(comments.get(m.after) ?? "")), start };
}

/** Sépare un fichier qui contient plusieurs parties : une nouvelle partie commence par des balises après une ligne vide. */
export const splitPgn = (text: string): string[] =>
  text.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "").split(/\n[ \t]*\n(?=[ \t]*\[\w+ ")/).map((x) => x.trim()).filter(Boolean);

/** Lit toutes les parties d'un fichier ; `errors` compte celles qui sont illisibles. */
export function readAll(text: string): { games: PgnGame[]; errors: number } {
  const games: PgnGame[] = [];
  let errors = 0;
  for (const part of splitPgn(text)) {
    try {
      const game = readPgn(part);
      if (game.moves.length) games.push(game); else errors++;
    } catch { errors++; }
  }
  return { games, errors };
}
