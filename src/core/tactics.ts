// Détection de motifs concrets : échanges (SEE), pièces en prise, sacrifices, fourchettes, clouages.
import { Chess } from "chess.js";
import type { Color, Move, PieceSymbol, Square } from "../types.ts";

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const PIECE_FR: Record<PieceSymbol, string> = { p: "le pion", n: "le cavalier", b: "le fou", r: "la tour", q: "la dame", k: "le roi" };
const other = (c: Color): Color => (c === "w" ? "b" : "w");

/** Copie de la position avec le trait donné à `color` (ou null si la position devient illégale). */
export function withTurn(fen: string, color: Color): Chess | null {
  const f = fen.split(" ");
  if (f[1] !== color) { f[1] = color; f[3] = "-"; }
  try { return new Chess(f.join(" ")); } catch { return null; }
}

// Captures légales, par le générateur interne de chess.js (sans notation, donc beaucoup plus rapide).
// Le trait étant parfois inversé artificiellement, un roi peut être « prenable » : ces coups sont exclus.
/** Coup interne de chess.js : cases numérotées de 0 à 127 (représentation 0x88). */
interface RawMove { color: Color; from: number; to: number; piece: PieceSymbol; captured?: PieceSymbol; promotion?: PieceSymbol; flags: number }
interface Internals { _moves(o: { legal: boolean }): RawMove[]; _makeMove(m: RawMove): void; _undoMove(): void }
const raw = (chess: Chess): Internals => chess as unknown as Internals;

const name = (i: number): Square => ("abcdefgh"[i & 15] + (8 - (i >> 4))) as Square;
const captures = (chess: Chess) => raw(chess)._moves({ legal: true }).filter((m): m is RawMove & { captured: PieceSymbol } => !!m.captured && m.captured !== "k");

/**
 * Gain matériel maximal du camp au trait sur la case `to` (évaluation statique des échanges).
 * On joue réellement les captures légales : les clouages sont donc pris en compte.
 */
function exchange(chess: Chess, to: number): number {
  const caps = captures(chess).filter((m) => m.to === to);
  if (!caps.length) return 0;
  const m = caps.reduce((a, b) => (VALUE[b.piece] < VALUE[a.piece] || (VALUE[b.piece] === VALUE[a.piece] && b.promotion === "q") ? b : a));
  const gain = VALUE[m.captured] + (m.promotion ? VALUE[m.promotion] - 1 : 0);
  raw(chess)._makeMove(m);
  const reply = exchange(chess, to);
  raw(chess)._undoMove();
  return Math.max(0, gain - reply);
}

export const see = (chess: Chess, sq: Square): number => exchange(chess, sq.charCodeAt(0) - 97 + (8 - +sq[1]) * 16);

export interface Loss { square: Square; type: PieceSymbol; loss: number }
/** Pièces de `color` que l'adversaire peut gagner par échanges : [{ square, type, loss }], perte décroissante. */
export function hanging(fen: string, color: Color): Loss[] {
  const c = withTurn(fen, other(color));
  if (!c) return [];
  const out: Loss[] = [];
  for (const [to, type] of new Map(captures(c).filter((m) => !(m.flags & 8)).map((m) => [m.to, m.captured] as const))) {
    const loss = exchange(c, to);
    if (loss > 0) out.push({ square: name(to), type, loss });
  }
  return out.sort((a, b) => b.loss - a.loss);
}

export function material(fen: string): Record<Color, number> {
  let w = 0, b = 0;
  for (const c of fen.split(" ")[0]) {
    const v = VALUE[c.toLowerCase() as PieceSymbol];
    if (!v || v === 100) continue;
    if (c === c.toLowerCase()) b += v; else w += v;
  }
  return { w, b };
}
const balance = (fen: string, color: Color): number => { const m = material(fen); return color === "w" ? m.w - m.b : m.b - m.w; };

/**
 * Sacrifice : après le coup, l'adversaire peut gagner par échanges au moins 2 points de matériel net
 * (une pièce contre un pion, ou la qualité), et cette perte n'existait pas déjà avant le coup.
 */
export function offered(fenBefore: string, move: Move, fenAfter: string): { square: Square; type: PieceSymbol; net: number } | null {
  const us = move.color, gained = (move.captured ? VALUE[move.captured] : 0) + (move.promotion ? VALUE[move.promotion] - 1 : 0);
  const now = hanging(fenAfter, us).filter((h) => h.type !== "p")[0];
  if (!now) return null;
  const net = now.loss - gained;
  if (net < 2) return null;
  // Pièce déjà perdue avant de jouer : la laisser en prise n'est pas un sacrifice choisi, sauf si
  // elle pouvait être sauvée. On exige que la pièce offerte soit celle jouée, ou une nouvelle perte.
  if (now.square !== move.to) {
    // Le camp était en échec : une autre pièce perdue pendant qu'il le pare n'est pas offerte volontairement.
    if (new Chess(fenBefore).isCheck()) return null;
    const before = hanging(fenBefore, us).find((h) => h.square === now.square);
    if (before && before.loss >= now.loss) return null;
  }
  return { square: now.square, type: now.type, net };
}
export const sacrificeValue = (fenBefore: string, move: Move, fenAfter: string): number => offered(fenBefore, move, fenAfter)?.net ?? 0;

/** Bilan matériel d'une variante (coups UCI) pour `color`, mesuré en position calme. */
export function pvSwing(fen: string, pv: string[], color: Color, maxPly = 8): { swing: number; sans: string[]; mate: boolean } {
  const c = new Chess(fen), start = balance(fen, color), sans: string[] = [];
  let last = start, quietAt = 0;
  for (let i = 0; i < Math.min(pv.length, maxPly); i++) {
    let m: Move;
    try { m = c.move({ from: pv[i].slice(0, 2), to: pv[i].slice(2, 4), promotion: pv[i][4] }); } catch { break; }
    sans.push(m.san);
    if (!m.captured && !m.promotion) { last = balance(c.fen(), color); quietAt = i; }
  }
  if (c.isCheckmate()) return { swing: 0, sans, mate: true };
  return { swing: last - start, sans: sans.slice(0, Math.max(quietAt + 1, 1)), mate: false };
}

export interface Placed { square: Square; type: PieceSymbol; color: Color }
export interface Pin { pinned: Placed; behind: Placed }
export interface Motifs { fork: Placed[]; pin: Pin | null; check: boolean; mate: boolean }
/** Motifs créés par un coup : fourchette, clouage, pièce attaquée, échec, etc. */
export function motifs(fenAfter: string, move: Move): Motifs {
  const us = move.color, them = other(us), out: Motifs = { fork: [], pin: null, check: false, mate: false };
  const c = new Chess(fenAfter);
  out.check = c.isCheck(); out.mate = c.isCheckmate();
  const hung = new Set(hanging(fenAfter, them).map((h) => h.square));
  // Cibles attaquées par la pièce jouée : le roi, une pièce de plus grande valeur, ou une pièce gagnable.
  const board = c.board().flat().filter((p): p is Placed => p?.color === them);
  for (const p of board) {
    if (!c.attackers(p.square, us).includes(move.to)) continue;
    if (p.type === "k" || VALUE[p.type] > VALUE[move.promotion || move.piece] || (hung.has(p.square) && p.type !== "p")) out.fork.push(p);
  }
  if (out.fork.length < 2 || hanging(fenAfter, us).some((h) => h.square === move.to)) out.fork = [];
  if ("brq".includes(move.promotion || move.piece)) out.pin = findPin(c, move.to, them);
  return out;
}

function findPin(c: Chess, from: Square, them: Color): Pin | null {
  const type = c.get(from)?.type, dirs: [number, number][] = [];
  if (type !== "r") dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  if (type !== "b") dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  const f = from.charCodeAt(0) - 97, r = +from[1] - 1;
  for (const [df, dr] of dirs) {
    let first: Placed | null = null;
    for (let i = 1; i < 8; i++) {
      const x = f + df * i, y = r + dr * i;
      if (x < 0 || y < 0 || x > 7 || y > 7) break;
      const sq = (String.fromCharCode(97 + x) + (y + 1)) as Square, p = c.get(sq);
      if (!p) continue;
      if (p.color !== them) break;
      if (!first) { if (p.type === "k" || p.type === "p") break; first = { ...p, square: sq }; continue; }
      if (p.type === "k" || VALUE[p.type] > VALUE[first.type] + 1) return { pinned: first, behind: { ...p, square: sq } };
      break;
    }
  }
  return null;
}
