// Conversion évaluation -> probabilité de gain -> précision.
// Formules publiées par Lichess (lichess.org/page/accuracy), ajustées sur des parties réelles.

/** Un score est { cp } ou { mate } ; toujours du point de vue du camp au trait, sauf mention contraire. */
export const MATE_CP = 10000;

export function toCp(score) {
  if (score.mate !== undefined && score.mate !== null) return score.mate > 0 ? MATE_CP - score.mate * 10 : -MATE_CP - score.mate * 10;
  return score.cp;
}
/** Espérance de gain en % (0-100). */
export function winPct(score) {
  if (score.mate !== undefined && score.mate !== null) return score.mate > 0 ? 100 : 0;
  const cp = Math.max(-1500, Math.min(1500, score.cp));
  return 100 / (1 + Math.exp(-0.00368208 * cp));
}
export const negate = (s) => (s.mate !== undefined && s.mate !== null ? { mate: -s.mate } : { cp: -s.cp });

/** Précision d'un coup (0-100) en fonction de la perte d'espérance de gain, en points de %. */
export function moveAccuracy(loss) {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669));
}
/** Précision d'une partie : moyenne arithmétique et moyenne harmonique combinées (les gaffes pèsent plus). */
export function gameAccuracy(accs) {
  if (!accs.length) return null;
  const mean = accs.reduce((a, b) => a + b, 0) / accs.length;
  const harm = accs.length / accs.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
  return (mean + harm) / 2;
}
export function formatScore(score, whiteToMove = true) {
  const s = whiteToMove ? score : negate(score);
  if (s.mate !== undefined && s.mate !== null) return (s.mate >= 0 ? "+" : "−") + "M" + Math.abs(s.mate);
  const v = s.cp / 100;
  return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(Math.abs(v) >= 10 ? 0 : 1).replace(".", ",");
}
