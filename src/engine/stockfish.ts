// Client Stockfish pour le navigateur : une file d'attente de recherches dans un Web Worker.
import { asset } from "../asset.ts";
import type { Line } from "../types.ts";
import { InfoCollector } from "./uci-parse.ts";


export interface SearchOptions {
  multipv?: number;
  /** Appelée à chaque progression de la recherche. */
  onInfo?: ((lines: Line[]) => void) | null;
  /** Passe devant les recherches en attente. */
  urgent?: boolean;
}
interface Search {
  fen: string;
  go: string;
  multipv: number;
  onInfo?: ((lines: Line[]) => void) | null;
  ok: (lines: Line[] | null) => void;
  info: InfoCollector;
  cancelled?: boolean;
}

export class Engine {
  failed: string | null = null;
  private queue: Search[] = [];
  private busy: Search | null = null;
  private ready = false;
  private multipv = 1;
  private readonly w: Worker;

  constructor(hash = 32) {
    this.w = new Worker(asset("vendor/stockfish/stockfish-19-lite-single.js"));
    this.w.onmessage = (e) => this.#line(typeof e.data === "string" ? e.data : "");
    this.w.onerror = (e) => { this.failed = e.message || "erreur"; this.busy?.ok([]); this.queue.splice(0).forEach((t) => t.ok([])); this.busy = null; };
    this.w.postMessage("uci"); this.w.postMessage("setoption name Hash value " + hash); this.w.postMessage("isready");
  }
  #line(l: string): void {
    if (l.startsWith("readyok")) { this.ready = true; this.#next(); return; }
    const t = this.busy; if (!t) return;
    t.info.feed(l);
    if (t.onInfo && l.startsWith("info depth")) t.onInfo(t.info.result());
    if (l.startsWith("bestmove")) { this.busy = null; t.ok(t.cancelled ? null : t.info.result()); this.#next(); }
  }
  #next(): void {
    if (!this.ready || this.busy || !this.queue.length) return;
    const t = this.queue.shift()!;
    this.busy = t;
    if (t.multipv !== this.multipv) { this.w.postMessage("setoption name MultiPV value " + t.multipv); this.multipv = t.multipv; }
    this.w.postMessage("position fen " + t.fen);
    this.w.postMessage("go " + t.go);
  }
  /** Renvoie les lignes [{ uci, score, depth, pv }] (point de vue du trait), ou null si annulé. */
  analyse(fen: string, go: string, { multipv = 1, onInfo, urgent = false }: SearchOptions = {}): Promise<Line[] | null> {
    if (this.failed) return Promise.resolve([]);
    return new Promise((ok) => {
      const t: Search = { fen, go, multipv, onInfo, ok, info: new InfoCollector() };
      if (urgent) this.queue.unshift(t); else this.queue.push(t);
      this.#next();
    });
  }
  /** Annule tout : la recherche en cours s'arrête, les promesses en attente valent null. */
  cancel(): void {
    this.queue.splice(0).forEach((t) => t.ok(null));
    if (this.busy) { this.busy.cancelled = true; this.busy.onInfo = null; this.w.postMessage("stop"); }
  }
}

export type Level = "fast" | "normal" | "deep";
export const LEVELS: Record<Level, { label: string; go: string }> = {
  fast: { label: "Rapide", go: "depth 12 movetime 350" },
  normal: { label: "Normale", go: "depth 16 movetime 900" },
  deep: { label: "Profonde", go: "depth 20 movetime 2500" },
};

/** Analyse avec cache : une position n'est calculée qu'une fois par niveau de précision. */
export class Analyst {
  private readonly engine = new Engine();
  private readonly cache = new Map<string, Promise<Line[] | null>>();

  get(fen: string, level: Level = "normal", opts: SearchOptions = {}): Promise<Line[] | null> {
    const key = level + "|" + fen;
    let p = this.cache.get(key);
    if (!p) {
      if (this.cache.size > 600) this.cache.delete(this.cache.keys().next().value!);
      p = this.engine.analyse(fen, LEVELS[level].go, { multipv: 3, ...opts }).then((r) => { if (!r) this.cache.delete(key); return r; });
      this.cache.set(key, p);
    }
    return p;
  }
  cancel(): void { this.engine.cancel(); }
}
let shared: Analyst | null = null;
export const analyst = (): Analyst => (shared ??= new Analyst());
