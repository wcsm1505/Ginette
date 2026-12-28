// Répétition espacée (boîtes de Leitner) : une réponse juste espace la révision, une erreur la ramène au lendemain.
const DAYS = [0, 1, 3, 7, 16, 35, 80, 180], DAY = 864e5;
export function review(card, ok, now = Date.now()) {
  const box = ok ? Math.min((card?.box ?? 0) + 1, DAYS.length - 1) : Math.min(card?.box ?? 0, 1);
  return { box, due: ok ? now + DAYS[box] * DAY : now, seen: (card?.seen ?? 0) + 1, fails: (card?.fails ?? 0) + (ok ? 0 : 1) };
}
export const isDue = (card, now = Date.now()) => !!card && card.due <= now;
export const intervalDays = (card) => DAYS[card?.box ?? 0];
