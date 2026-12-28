// Problèmes tactiques : chargement, choix selon le niveau, notes par chapitre.
import { dayKey, S, save, tally } from "./store.ts";
import { fmt } from "./dom.ts";
import { asset } from "../asset.ts";
import { update } from "../core/elo.ts";

export interface Puzzle {
  id: string;
  /** Position avant le dernier coup adverse. */
  fen: string;
  /** Coup adverse, puis solution, en notation UCI. */
  moves: string[];
  elo: number;
  themes: string[];
}
interface PuzzleFile {
  themes: string[];
  puzzles: [id: string, fen: string, moves: string, elo: number, themes: number[]][];
}

let loading: Promise<Puzzle[] | null> | null = null;
/** Tous les problèmes, ou null si le fichier n'a pas pu être chargé. */
export function loadPuzzles(): Promise<Puzzle[] | null> {
  loading ??= fetch(asset("data/puzzles.json"))
    .then((r) => r.json())
    .then((file: PuzzleFile) => file.puzzles.map(([id, fen, moves, elo, themes]) => ({ id, fen, moves: moves.split(" "), elo, themes: themes.map((t) => file.themes[t]) })))
    .catch(() => { loading = null; return null; });
  return loading;
}

const NEAREST = 12;
/** Problème au niveau du joueur, jamais vu si possible. */
export function choosePuzzle(all: Puzzle[], { theme, exclude, example }: { theme?: string; exclude: string[]; example?: string }): Puzzle {
  const seen = new Set(S.puzzleSeen), goal = S.puzzleElo + Math.random() * 160 - 90;
  const pool = all.filter((p) => (!theme || p.themes.includes(theme)) && !exclude.includes(p.id));
  const fresh = pool.filter((p) => !seen.has(p.id) && p.id !== example);
  const near = [...(fresh.length ? fresh : pool)].sort((a, b) => Math.abs(a.elo - goal) - Math.abs(b.elo - goal)).slice(0, NEAREST);
  return near[Math.floor(Math.random() * near.length)];
}

/** Niveaux du problème du jour, le même pour tout le monde. */
const DAILY_LEVELS = [900, 1300] as const;
export function dailyPuzzle(all: Puzzle[], date = new Date()): Puzzle {
  const pool = all.filter((p) => p.elo >= DAILY_LEVELS[0] && p.elo <= DAILY_LEVELS[1]);
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5;
  // 7919 est premier : deux jours voisins donnent des problèmes éloignés dans le fichier.
  return pool[(day * 7919) % pool.length];
}
export const dailySolved = (): boolean => !!S.days[dayKey()]?.daily;

const MAX_SEEN = 3000, MAX_LOG = 300;
/** Enregistre un essai : niveau tactique et note de chaque thème. */
export function scorePuzzle(puzzle: Puzzle, ok: boolean): void {
  S.puzzleElo = update(S.puzzleElo, puzzle.elo, ok ? 1 : 0, S.puzzleCount);
  S.puzzleCount++;
  S.puzzleLog.push([Date.now(), S.puzzleElo]);
  if (S.puzzleLog.length > MAX_LOG) S.puzzleLog.shift();
  if (ok) S.puzzleOk++;
  S.puzzleSeen.push(puzzle.id);
  if (S.puzzleSeen.length > MAX_SEEN) S.puzzleSeen.splice(0, 500);
  for (const theme of puzzle.themes) {
    const score = (S.themes[theme] ??= [0, 0]);
    if (ok) score[0]++;
    score[1]++;
  }
  save();
  tally("puzzles");
}

/** Note d'un chapitre sur 20 : 20 × réussites / essais, ou null sans essai. */
export function markOf(id: string): number | null {
  const [ok, tried] = S.themes[id] ?? [0, 0];
  return tried ? (20 * ok) / tried : null;
}
export const formatMark = (mark: number): string => fmt(mark, Number.isInteger(Math.round(mark * 10) / 10) ? 0 : 1);
