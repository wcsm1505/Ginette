// Codage d'une position en 112 plans 8x8 (format « classique » de Leela) et décodage de la policy.
import type { Color, Move } from "../types.ts";
const PIECE: Record<string, number> = { p: 0, n: 1, b: 2, r: 3, q: 4, k: 5 };

const placement = (fen: string): string => fen.split(" ")[0];

// Écrit les 12 plans de pièces d'une position, vue du camp `us`, à partir du plan `base`.
function writeBoard(x: Float32Array, base: number, fen: string, us: string): void {
  let r = 7, f = 0;
  for (const c of placement(fen)) {
    if (c === "/") { r--; f = 0; continue; }
    if (c >= "1" && c <= "8") { f += +c; continue; }
    const low = c.toLowerCase(), white = c !== low;
    const plane = PIECE[low] + ((white ? "w" : "b") === us ? 0 : 6);
    x[(base + plane) * 64 + (us === "w" ? r : 7 - r) * 8 + f] = 1;
    f++;
  }
}

/**
 * @param fens positions de la partie, de la plus ancienne à l'actuelle (la dernière est analysée)
 */
export function encode(fens: string[]): Float32Array {
  const x = new Float32Array(112 * 64);
  const cur = fens[fens.length - 1], [, us, castle, , half] = cur.split(" ");
  const seen = fens.map((f) => f.split(" ").slice(0, 4).join(" "));
  const startsAtInitial = placement(fens[0]) === "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
  for (let i = 0; i < 8; i++) {
    let j = fens.length - 1 - i;
    if (j < 0) { if (startsAtInitial) break; j = 0; } // historique incomplet : on répète la plus ancienne
    writeBoard(x, i * 13, fens[j], us);
    if (seen.indexOf(seen[j]) < j) x.fill(1, (i * 13 + 12) * 64, (i * 13 + 13) * 64);
  }
  const all = (p: number, v: number) => x.fill(v, p * 64, p * 64 + 64);
  const mine = us === "w" ? ["Q", "K", "q", "k"] : ["q", "k", "Q", "K"];
  mine.forEach((c, k) => { if (castle.includes(c)) all(104 + k, 1); });
  if (us === "b") all(108, 1);
  all(109, +half || 0);
  all(111, 1);
  return x;
}

// Plans de sortie : 0-55 déplacements en ligne (8 directions x 7 distances), 56-63 cavalier,
// 64-72 promotions en tour/fou/dame (la promotion en cavalier utilise le plan de déplacement).
const DIRS = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

/** Indice (plan x 64 + case de départ) d'un coup UCI. Roque : chez Leela, « le roi prend sa tour ». */
export function policyIndex(uci: string, us: Color, isCastle: boolean): number {
  const file = (c: string) => c.charCodeAt(0) - 97, rank = (c: string) => (us === "w" ? +c - 1 : 8 - +c);
  const f0 = file(uci[0]), r0 = rank(uci[1]), r1 = rank(uci[3]);
  let f1 = file(uci[2]);
  if (isCastle) f1 = f1 === 6 ? 7 : 0;
  const df = f1 - f0, dr = r1 - r0, promo = uci[4];
  let plane: number;
  if (promo && promo !== "n") plane = 64 + (df + 1) * 3 + "rbq".indexOf(promo);
  else {
    const k = KNIGHT.findIndex(([a, b]) => a === df && b === dr);
    if (k >= 0) plane = 56 + k;
    else {
      const steps = Math.max(Math.abs(df), Math.abs(dr));
      plane = DIRS.findIndex(([a, b]) => a * steps === df && b * steps === dr) * 7 + steps - 1;
    }
  }
  return plane * 64 + r0 * 8 + f0;
}

/** Probabilités humaines des coups légaux. */
export function movePriors(logits: Float32Array, moves: Move[], us: Color, temperature = 1): number[] {
  const l = moves.map((m) => logits[policyIndex(m.from + m.to + (m.promotion || ""), us, /[kq]/.test(m.flags))] / temperature);
  const max = Math.max(...l), e = l.map((v) => Math.exp(v - max)), sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}
