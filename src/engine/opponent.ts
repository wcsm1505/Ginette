// Fait jouer un personnage dans le navigateur.
import { Engine } from "./stockfish.ts";
import { asset } from "../asset.ts";
import type { Chess } from "chess.js";
import type { Character, Move } from "../types.ts";
import type { MaiaReply, MaiaRequest } from "./maia-worker.ts";
import { pickMove } from "../core/opponent.ts";
let worker: Worker | null = null, engine: Engine | null = null, seq = 0;
const waiting = new Map<number, (reply: MaiaReply) => void>();
function maia(level: number, fens: string[] | null): Promise<MaiaReply> {
  if (!worker) {
    worker = new Worker(new URL("./maia-worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<MaiaReply>) => { waiting.get(data.id)?.(data); waiting.delete(data.id); };
    worker.onerror = () => { for (const f of waiting.values()) f({ id: 0, error: "worker" }); waiting.clear(); };
  }
  const target = worker, request: MaiaRequest = { id: ++seq, level, fens, url: asset(`vendor/maia/maia-${level}.pb.gz`) };
  return new Promise((ok) => { waiting.set(request.id, ok); target.postMessage(request); });
}
/** Précharge ce dont le personnage a besoin. */
export function warm(ch: Character): void { if (ch.net) maia(ch.net, null); if (ch.nodes) engine ??= new Engine(); }
export function cancelOpponent(): void { engine?.cancel(); }
/** Probabilités humaines brutes pour l'explorateur d'ouvertures. */
export async function humanLogits(level: number, fens: string[]): Promise<Float32Array | null> { return (await maia(level, fens)).logits ?? null; }

/** @returns coup chess.js choisi, ou null si la recherche a été annulée */
export async function chooseMove(ch: Character, chess: Chess, fens: string[], history: string[]): Promise<Move | null> {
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
