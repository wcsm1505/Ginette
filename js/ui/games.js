// Parties enregistrées, verdicts compacts et positions d'erreurs à retravailler.
import { S, save } from "./store.js";
import { isError } from "../core/classify.js";
const MAX_GAMES = 80, MAX_MISTAKES = 250;
export const phase = (fen, ply) => { const heavy = fen.split(" ")[0].replace(/[^nbrqNBRQ]/g, "").length; return heavy <= 6 ? "finale" : ply < 20 ? "ouverture" : "milieu"; };
/** Enregistre (ou complète) une partie ; `track` contient les verdicts calculés. */
export function recordGame(rec, track) {
  let g = S.games.find((x) => x.id === rec.id);
  if (!g) { S.games.unshift(rec); g = rec; S.games.length = Math.min(S.games.length, MAX_GAMES); }
  if (track && track.verdicts.filter(Boolean).length === track.ply) {
    g.k = track.verdicts.map((v) => v.kind); g.l = track.verdicts.map((v) => +v.loss.toFixed(1)); g.acc = [track.accuracy("w"), track.accuracy("b")].map((x) => (x === null ? null : +x.toFixed(1)));
    if (g.color) for (const [i, v] of track.verdicts.entries()) {
      if (v.color !== g.color || !isError(v.kind) || !v.best || S.mistakes.some((m) => m.fen === v.fenBefore)) continue;
      S.mistakes.unshift({ fen: v.fenBefore, best: v.best.uci, san: v.best.san, played: v.san, kind: v.kind, text: v.text, line: v.best.line, gid: g.id, ply: i, box: 0, due: 0 });
    }
    S.mistakes.length = Math.min(S.mistakes.length, MAX_MISTAKES);
  }
  save(); return g;
}
/** Répartition des pertes du joueur par phase de jeu : { ouverture:[perte, coups, erreurs], … } */
export function phaseStats(fensOf) {
  const out = { ouverture: [0, 0, 0], milieu: [0, 0, 0], finale: [0, 0, 0] };
  for (const g of S.games.slice(0, 30)) {
    if (!g.k || !g.color) continue; const fens = fensOf(g);
    g.k.forEach((k, i) => { if ((i % 2 === 0 ? "w" : "b") !== g.color || k === "book" || k === "forced") return; const p = out[phase(fens[i], i)]; p[0] += g.l[i]; p[1]++; if (isError(k)) p[2]++; });
  }
  return out;
}
