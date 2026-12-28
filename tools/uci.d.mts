import type { Line } from "../src/types.ts";

/** Pilote UCI minimal pour Stockfish (WASM) sous Node. */
export class Engine {
  constructor(hash?: number);
  /** `go` : commande de recherche, par exemple « depth 14 ». Lignes triées par rang. */
  analyse(fen: string, go: string, multipv?: number): Promise<Line[]>;
  quit(): void;
}
