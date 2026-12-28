// Fait jouer un personnage dans le navigateur.
import { Engine } from "./stockfish.ts";
import { asset } from "../asset.ts";
import { pickMove } from "../core/opponent.ts";
let worker = null, engine = null, seq = 0; const waiting = new Map();
function maia(level, fens) {
  if (!worker) {
    worker = new Worker(new URL("./maia-worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => { waiting.get(data.id)?.(data); waiting.delete(data.id); };
    worker.onerror = () => { for (const f of waiting.values()) f({ error: "worker" }); waiting.clear(); };
  }
  return new Promise((ok) => { waiting.set(++seq, ok); worker.postMessage({ id: seq, level, fens, url: asset(`vendor/maia/maia-${level}.pb.gz`) }); });
}
/** Précharge ce dont le personnage a besoin. */
export function warm(ch) { if (ch.net) maia(ch.net, null); if (ch.nodes) engine ??= new Engine(); }
export function cancelOpponent() { engine?.cancel(); }
/** Probabilités humaines brutes pour l'explorateur d'ouvertures. */
export async function humanLogits(level, fens) { const r = await maia(level, fens); return r.error ? null : r.logits; }

/** @returns coup chess.js choisi, ou null si la recherche a été annulée */
export async function chooseMove(ch, chess, fens, history) {
  const legal = chess.moves({ verbose: true }), fen = chess.fen();
  const [net, lines] = await Promise.all([
    ch.net && legal.length > 1 ? maia(ch.net, fens.slice(-8)) : null,
    ch.nodes && legal.length > 1 ? (engine ??= new Engine()).analyse(fen, "nodes " + ch.nodes, { multipv: ch.multipv }) : [],
  ]);
  if (lines === null) return null;
  // Réseau indisponible (premier chargement sans connexion) : Stockfish bridé prend le relais.
  if (net?.error && !ch.nodes) {
    const l = await (engine ??= new Engine()).analyse(fen, "nodes 1500", { multipv: 10 }); if (l === null) return null;
    return pickMove({ ...ch, tau: 70 }, { legal, us: chess.turn(), logits: null, scores: new Map(l.map((x) => [x.uci, x.score])), history });
  }
  return pickMove(ch, { legal, us: chess.turn(), logits: net?.logits ?? null, scores: lines.length ? new Map(lines.map((l) => [l.uci, l.score])) : null, history });
}
