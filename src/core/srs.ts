// Répétition espacée (boîtes de Leitner) : une réponse juste espace la révision, une erreur la ramène au lendemain.
const DAYS = [0, 1, 3, 7, 16, 35, 80, 180], DAY = 864e5;
export interface Card { box: number; due: number; seen: number; fails: number }
type Seen = Partial<Card> | null | undefined;
export function review(card: Seen, ok: boolean, now = Date.now()): Card {
  const box = ok ? Math.min((card?.box ?? 0) + 1, DAYS.length - 1) : Math.min(card?.box ?? 0, 1);
  return { box, due: ok ? now + DAYS[box] * DAY : now, seen: (card?.seen ?? 0) + 1, fails: (card?.fails ?? 0) + (ok ? 0 : 1) };
}
export const isDue = (card: Seen, now = Date.now()): boolean => !!card && (card.due ?? 0) <= now;
export const intervalDays = (card: Seen): number => DAYS[card?.box ?? 0];
