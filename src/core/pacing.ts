// Temps de réflexion affiché par un personnage, en millisecondes.
import type { TimeControl } from "./clock.ts";

const MAX_THINK = 5000;

/**
 * Sans pendule : environ une seconde. Avec pendule : une part du temps restant plus une part de l'incrément,
 * pour que le personnage ne tombe pas au temps de lui-même. `random` est compris entre 0 et 1.
 */
export function thinkTime(control: TimeControl, remaining: number, random: number): number {
  if (!control.base) return 450 + 550 * random;
  const budget = remaining / 35 + control.inc * 600;
  return Math.min(MAX_THINK, budget) * (0.4 + 0.9 * random);
}
