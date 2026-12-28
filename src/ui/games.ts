// Parties enregistrées : ajout, verdicts, erreurs à retravailler et mesures par phase de jeu.
import { Chess } from "chess.js";
import { S, save } from "./store.ts";
import { contentOf, type GameRecord } from "../core/archive.ts";
import { characterById } from "../core/characters.ts";
import { isError } from "../core/classify.ts";
import { inline } from "../core/names.ts";
import type { Track } from "../engine/track.ts";
import type { Color } from "../types.ts";

const MAX_GAMES = 200;
const MAX_MISTAKES = 250;

export const newId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

export function addGame(game: GameRecord): GameRecord {
  S.games.unshift(game);
  S.games.length = Math.min(S.games.length, MAX_GAMES);
  save();
  return game;
}

/** Range les verdicts d'une partie entièrement analysée et note les erreurs du joueur. */
export function saveAnalysis(game: GameRecord, track: Track): void {
  const verdicts = track.verdicts.filter((v) => !!v);
  if (!track.ply || verdicts.length !== track.ply) return;
  game.k = verdicts.map((v) => v.kind);
  game.l = verdicts.map((v) => +v.loss.toFixed(1));
  game.acc = [track.accuracy("w"), track.accuracy("b")].map((a) => (a === null ? null : +a.toFixed(1))) as [number | null, number | null];
  const wins = Array.from({ length: track.ply + 1 }, (_, i) => track.whiteWin(i));
  if (wins.every((w) => w !== null)) game.w = wins.map((w) => Math.round(w));
  if (game.color) verdicts.forEach((v, ply) => {
    if (v.color !== game.color || !isError(v.kind) || !v.best || S.mistakes.some((m) => m.fen === v.fenBefore)) return;
    S.mistakes.unshift({ fen: v.fenBefore, best: v.best.uci, san: v.best.san, played: v.san, kind: v.kind, text: v.text, line: v.best.line, gid: game.id, ply, box: 0, due: 0 });
  });
  S.mistakes.length = Math.min(S.mistakes.length, MAX_MISTAKES);
  save();
}

export const accuracyOf = (game: GameRecord, color: Color): number | null => game.acc?.[color === "w" ? 0 : 1] ?? null;
export const plies = (game: GameRecord): number => contentOf(game).moves.length;

export interface Side { id: string | null; name: string; elo: string | null }
/** Identité de chaque camp, d'après le PGN. */
export function sidesOf(game: GameRecord): Record<Color, Side> {
  const { tags } = contentOf(game);
  const side = (color: Color): Side => {
    const mine = game.color === color, name = tags[color === "w" ? "White" : "Black"], elo = tags[color === "w" ? "WhiteElo" : "BlackElo"];
    return { id: mine ? "me" : game.color ? game.opp : null, name: mine ? "Toi" : name && name !== "?" ? name : color === "w" ? "Blancs" : "Noirs", elo: elo && elo !== "?" ? elo : null };
  };
  return { w: side("w"), b: side("b") };
}
/** « Victoire contre le Dodo ». */
export function titleOf(game: GameRecord): string {
  const sides = sidesOf(game);
  if (!game.color) return `${sides.w.name} – ${sides.b.name}`;
  const result = game.res === undefined ? "Partie" : game.res === 1 ? "Victoire" : game.res === 0 ? "Défaite" : "Nulle";
  return `${result} contre ${inline((game.opp && characterById(game.opp)?.name) || sides[game.color === "w" ? "b" : "w"].name)}`;
}

export type Phase = "ouverture" | "milieu" | "finale";
export interface PhaseStat { loss: number; moves: number; errors: number }
const RECENT = 30;
const phaseOf = (fen: string, ply: number): Phase =>
  fen.split(" ")[0].replace(/[^nbrq]/gi, "").length <= 6 ? "finale" : ply < 20 ? "ouverture" : "milieu";

/** Points perdus par le joueur dans chaque phase, sur ses dernières parties analysées. */
export function phaseStats(): Record<Phase, PhaseStat> {
  const stat = (): PhaseStat => ({ loss: 0, moves: 0, errors: 0 });
  const out: Record<Phase, PhaseStat> = { ouverture: stat(), milieu: stat(), finale: stat() };
  for (const game of S.games.slice(0, RECENT)) {
    if (!game.k || !game.l || !game.color) continue;
    const chess = new Chess(contentOf(game).start ?? undefined);
    for (const [ply, move] of contentOf(game).moves.entries()) {
      const kind = game.k[ply], mine = chess.turn() === game.color, phase = out[phaseOf(chess.fen(), ply)];
      chess.move(move);
      if (!mine || kind === "book" || kind === "forced") continue;
      phase.loss += game.l[ply] ?? 0;
      phase.moves++;
      if (isError(kind)) phase.errors++;
    }
  }
  return out;
}
