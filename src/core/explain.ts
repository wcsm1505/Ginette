// Explications factuelles d'un coup : uniquement des énoncés vérifiés sur la position.
import { Chess } from "chess.js";
import type { BestMove, Color, Move, Rating, Score } from "../types.ts";
import { hanging, pvSwing, motifs, PIECE_FR, VALUE } from "./tactics.ts";
import { san, numbered } from "./notation.ts";

const COLOR: Record<Color, string> = { w: "Blancs", b: "Noirs" };
const pts = (n: number): string => (n > 1 ? `${n} points` : `${n} point`);
const pct = (x: number): string => Math.round(x) + "\u00a0%";
const plyOf = (fen: string): number => { const f = fen.split(" "); return (+f[5] - 1) * 2 + (f[1] === "b" ? 1 : 0); };
const list = (a: string[]): string => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1]);

function tryMove(fen: string, uci: string): { move: Move; fen: string } | null {
  const c = new Chess(fen);
  try { return { move: c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }), fen: c.fen() }; } catch { return null; }
}
function effect(fenAfter: string, move: Move): string | null {
  const m = motifs(fenAfter, move);
  if (m.mate) return "donne échec et mat";
  if (m.fork.length >= 2) return `attaque en même temps ${list(m.fork.slice(0, 3).map((p) => `${PIECE_FR[p.type]} ${p.square}`))} (fourchette)`;
  if (m.pin) return `cloue ${PIECE_FR[m.pin.pinned.type]} ${m.pin.pinned.square} sur ${PIECE_FR[m.pin.behind.type]}`;
  return null;
}

export interface ExplainInput {
  r: Rating;
  fenBefore: string;
  fenAfter: string;
  move: Move;
  bestPv?: string[];
  /** Meilleure suite adverse après le coup. */
  reply?: { score: Score; pv: string[] } | null;
  opening?: string | null;
}
export function explain({ r, fenBefore, fenAfter, move, bestPv = [], reply = null, opening = null }: ExplainInput): { text: string[]; best: BestMove | null } {
  const text: string[] = [], us = move.color, them: Color = us === "w" ? "b" : "w";
  const bestM = r.bestUci && !r.isBest ? tryMove(fenBefore, r.bestUci) : null;
  const best = bestM ? { san: bestM.move.san, uci: r.bestUci, line: numbered(pvSwing(fenBefore, bestPv, us, 6).sans, plyOf(fenBefore)) } : null;

  if (r.kind === "book") { text.push(opening ? `${opening}.` : "Position connue de la théorie des ouvertures."); return { text, best: null }; }
  if (r.kind === "forced") { text.push("Un seul coup légal dans cette position."); return { text, best: null }; }

  if (["inaccuracy", "mistake", "miss", "blunder"].includes(r.kind)) {
    // 1. Ce que le coup permet.
    const mateFor = reply?.score.mate ?? 0;
    if (mateFor > 0) text.push(`Permet un mat en ${mateFor}${reply?.pv[0] ? ` à partir de ${san(tryMove(fenAfter, reply.pv[0])?.move.san ?? "")}` : ""}.`);
    else if (reply?.pv.length) {
      const s = pvSwing(fenAfter, reply.pv, them), first = tryMove(fenAfter, reply.pv[0]);
      const hung = hanging(fenAfter, us)[0];
      if (s.swing >= 2 && first) {
        const how = hung && first.move.to === hung.square ? `${PIECE_FR[hung.type]} ${hung.square} est en prise` : effect(first.fen, first.move);
        text.push(`Après ${numbered(s.sans.slice(0, 5), plyOf(fenAfter))}, les ${COLOR[them]} gagnent ${pts(s.swing)} de matériel${how ? ` : ${hung && first.move.to === hung.square ? how : `${san(first.move.san)} ${how}`}` : ""}.`);
      } else if (first) text.push(`La réponse ${san(first.move.san)} ${r.winAfter >= 52 ? `annule une partie de l'avantage des ${COLOR[us]}` : `donne l'avantage aux ${COLOR[them]}`}, sans gain matériel immédiat.`);
    }
    // 2. Ce que le coup manque.
    if (best && bestM) {
      const s = pvSwing(fenBefore, bestPv, us), e = effect(bestM.fen, bestM.move);
      const mateIn = r.bestMate ?? 0;
      if (mateIn > 0) text.push(mateIn === 1 ? `${san(best.san)} donnait mat immédiatement.` : `${san(best.san)} forçait le mat en ${mateIn}.`);
      else if (s.swing >= 2) text.push(`${san(best.san)} gagnait ${pts(s.swing)} de matériel${e ? ` : le coup ${e}` : ""}.`);
      else text.push(`${san(best.san)} était plus précis${e ? ` : le coup ${e}` : ""}.`);
    }
    text.push(`Espérance de gain des ${COLOR[us]} : ${pct(r.winBefore)}\u00a0→\u00a0${pct(r.winAfter)}.`);
    return { text, best };
  }

  const e = effect(fenAfter, move);
  if (r.kind === "brilliant") {
    text.push(`Sacrifice correct : ${pts(r.sacrifice ?? 0)} de matériel offerts, et l'espérance de gain des ${COLOR[us]} reste à ${pct(r.winAfter)}.`);
    if (e) text.push(`Le coup ${e}.`);
  } else if (r.kind === "great") {
    text.push(`Seul coup qui tient l'évaluation : la deuxième option perd ${Math.round(r.gap ?? 0)} points d'espérance de gain.`);
    if (e) text.push(`Le coup ${e}.`);
  } else {
    if (e) text.push(`Le coup ${e}.`);
    else if (move.captured) {
      const lost = hanging(fenAfter, us).find((h) => h.square === move.to), net = VALUE[move.captured] - (lost ? VALUE[move.piece] : 0);
      if (net > 0) text.push(`Gagne ${PIECE_FR[move.captured]} (${pts(net)}).`);
    }
    if (r.kind === "best") text.push("Premier choix de Stockfish.");
    else if (best) text.push(`Perte : ${r.loss.toFixed(1).replace(".", ",")} point${r.loss >= 2 ? "s" : ""} d'espérance de gain. ${san(best.san)} était un peu plus précis.`);
  }
  return { text, best };
}
