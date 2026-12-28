// Données du joueur : forme, valeurs de départ, et lecture d'une sauvegarde de n'importe quelle version.
import { migrateGames, type GameRecord } from "./archive.ts";
import { characterById } from "./characters.ts";
import { eloOf } from "./levels.ts";
import type { ClockLog } from "./clock.ts";
import type { Card } from "./srs.ts";
import type { Color, Kind, Level } from "../types.ts";

/**
 * guide : coups notés en direct, arrêt après une gaffe, barre d'évaluation.
 * amical : coups notés en direct. defi : aucune aide, l'analyse vient après.
 */
export type Mode = "guide" | "amical" | "defi";

export interface Settings {
  sound: boolean;
  voices: boolean;
  haptics: boolean;
  /** Noter aussi les coups du personnage. */
  opponentBadges: boolean;
  french: boolean;
  level: Level;
  /** Barre de navigation réduite aux icônes. */
  compactNav: boolean;
}

/** Position où le joueur s'est trompé, à retrouver plus tard. */
export interface Mistake extends Partial<Card> {
  fen: string;
  best: string;
  san: string;
  played: string;
  kind: Kind;
  text: string[];
  line: string;
  gid: string;
  ply: number;
}

export interface CurrentGame {
  opp: string;
  color: Color;
  moves: string[];
  mode: Mode;
  control: string;
  clocks?: ClockLog;
  /** Indice, reprise ou réponse demandés : la partie ne compte plus pour l'Elo. */
  helped: boolean;
  /** Demi-coup du dernier indice, pour donner le coup complet au second appel. */
  hint?: number;
  /** Demi-coups dont la réponse a été dévoilée. */
  shown?: number[];
  at: number;
}

export interface Choice {
  opp: string | null;
  color: Color | "r";
  mode: Mode;
  control: string;
}

export type Activity = "games" | "puzzles" | "lines" | "endgames" | "classics" | "daily";

export interface State {
  version: 2;
  elo: number;
  eloGames: number;
  eloLog: [date: number, elo: number][];
  /** Le joueur a indiqué son niveau. */
  setup: boolean;
  puzzleElo: number;
  puzzleCount: number;
  puzzleOk: number;
  puzzleSeen: string[];
  puzzleLog: [date: number, elo: number][];
  themes: Record<string, [ok: number, tried: number]>;
  settings: Settings;
  choice: Choice;
  games: GameRecord[];
  mistakes: Mistake[];
  lines: Record<string, Card>;
  endgames: Record<string, number>;
  classics: Record<string, [done: number, clean: number]>;
  seen: Record<string, number>;
  versus: Record<string, [won: number, drawn: number, lost: number]>;
  current: CurrentGame | null;
  days: Record<string, Partial<Record<Activity, number>>>;
}

export const freshState = (): State => ({
  version: 2,
  elo: 800, eloGames: 0, eloLog: [], setup: false,
  puzzleElo: 800, puzzleCount: 0, puzzleOk: 0, puzzleSeen: [], puzzleLog: [], themes: {},
  settings: { sound: true, voices: true, haptics: true, opponentBadges: true, french: true, level: "normal", compactNav: false },
  choice: { opp: null, color: "w", mode: "guide", control: "libre" },
  games: [], mistakes: [], lines: {}, endgames: {}, classics: {}, seen: {}, versus: {}, current: null, days: {},
});

/** Champs de la première version qui ont changé de place. */
interface LegacyState {
  settings?: { live?: boolean; pause?: boolean };
  lastOpponent?: string;
  lastColor?: Color | "r";
}
type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === "object" && x !== null && !Array.isArray(x);
const sameShape = (a: unknown, b: unknown): boolean => typeof a === typeof b && Array.isArray(a) === Array.isArray(b);

/** Recopie dans `target` les champs de `source` qui ont le type attendu. */
function merge<T extends object>(target: T, source: unknown): T {
  if (!isObject(source)) return target;
  for (const key of Object.keys(target) as (keyof T & string)[]) {
    if (source[key] !== undefined && source[key] !== null && sameShape(source[key], target[key])) target[key] = source[key] as T[typeof key];
  }
  return target;
}

const modeOf = ({ live, pause }: { live?: boolean; pause?: boolean }): Mode => (live === false ? "defi" : pause === false ? "amical" : "guide");

function readCurrent(raw: unknown, mode: Mode): CurrentGame | null {
  if (!isObject(raw) || typeof raw.opp !== "string" || !characterById(raw.opp) || !Array.isArray(raw.moves)) return null;
  const legacy = raw as { live?: boolean };
  return {
    ...(raw as unknown as CurrentGame),
    mode: (raw.mode as Mode | undefined) ?? (legacy.live === false ? "defi" : mode),
    control: typeof raw.control === "string" ? raw.control : "libre",
  };
}

/** Vrai si l'objet ressemble à une sauvegarde de l'application. */
export const isSave = (raw: unknown): boolean => isObject(raw) && typeof raw.elo === "number" && Array.isArray(raw.games);

/** Lit une sauvegarde, quelle que soit sa version. Les parties de la première version sont converties en PGN. */
export function readState(raw: unknown): State {
  const state = freshState();
  if (!isObject(raw)) return state;
  const legacy = raw as LegacyState, { settings, choice } = state;
  merge(state, { ...raw, version: 2, settings: undefined, choice: undefined, current: undefined });
  state.settings = merge(settings, raw.settings);
  const mode = modeOf(legacy.settings ?? {});
  state.choice = isObject(raw.choice)
    ? { ...choice, ...(raw.choice as Partial<Choice>) }
    : { ...choice, opp: legacy.lastOpponent ?? null, color: legacy.lastColor ?? "w", mode };
  state.current = readCurrent(raw.current, mode);
  state.games = migrateGames(state.games, (id) => characterById(id)?.name, eloOf);
  return state;
}
