// Niveau mesuré des personnages, et catégories affichées dans le choix de l'adversaire.
import { CALIBRATION } from "../data/calibration.ts";
import { CHARACTERS } from "./characters.ts";
import type { Character } from "../types.ts";

const measured = CALIBRATION.elo as unknown as Record<string, [elo: number, error: number | null]>;

export const eloOf = (id: string): number => measured[id]?.[0] ?? 1500;
export const eloError = (id: string): number | null => measured[id]?.[1] ?? null;

/** Personnages du plus faible au plus fort. */
export const LADDER: Character[] = [...CHARACTERS].sort((a, b) => eloOf(a.id) - eloOf(b.id));

export interface LevelGroup {
  name: string;
  range: string;
  characters: Character[];
}

const between = (min: number, max: number): Character[] =>
  LADDER.filter((c) => eloOf(c.id) >= min && eloOf(c.id) < max);

export const LEVEL_GROUPS: LevelGroup[] = [
  { name: "Découverte", range: "moins de 600", characters: between(-Infinity, 600) },
  { name: "Débutant", range: "600 à 1000", characters: between(600, 1000) },
  { name: "Intermédiaire", range: "1000 à 1400", characters: between(1000, 1400) },
  { name: "Club", range: "1400 à 1800", characters: between(1400, 1800) },
  { name: "Club confirmé", range: "1800 à 2100", characters: between(1800, 2100) },
  { name: "Expert et maître", range: "plus de 2100", characters: between(2100, Infinity) },
];

/** Adversaire conseillé : le plus proche de 40 points au-dessus du joueur. */
export const suggestedFor = (elo: number): Character =>
  LADDER.reduce((best, c) => (Math.abs(eloOf(c.id) - elo - 40) < Math.abs(eloOf(best.id) - elo - 40) ? c : best));
