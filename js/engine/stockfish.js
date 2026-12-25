// Client Stockfish pour le navigateur : une file d'attente de recherches dans un Web Worker.
import { InfoCollector } from "./uci-parse.js";
const URL_SF = new URL("../../vendor/stockfish/stockfish-19-lite-single.js", import.meta.url);

export class Engine {
  constructor(hash = 32) {
    this.queue = []; this.busy = null; this.multipv = 1;
    this.w = new Worker(URL_SF);
    this.w.onmessage = (e) => this.#line(typeof e.data === "string" ? e.data : "");
    this.w.onerror = (e) => { this.failed = e.message || "erreur"; this.busy?.ok([]); this.queue.splice(0).forEach((t) => t.ok([])); this.busy = null; };
    this.booting = new Promise((ok) => { this.onBoot = ok; });
    this.w.postMessage("uci"); this.w.postMessage("setoption name Hash value " + hash); this.w.postMessage("isready");
  }
  #line(l) {
    if (l.startsWith("readyok")) { this.ready = true; this.onBoot(); this.#next(); return; }
    const t = this.busy; if (!t) return;
    t.info.feed(l);
    if (t.onInfo && l.startsWith("info depth")) t.onInfo(t.info.result());
    if (l.startsWith("bestmove")) { this.busy = null; t.ok(t.cancelled ? null : t.info.result()); this.#next(); }
  }
  #next() {
    if (!this.ready || this.busy || !this.queue.length) return;
    const t = this.busy = this.queue.shift();
    if (t.multipv !== this.multipv) { this.w.postMessage("setoption name MultiPV value " + t.multipv); this.multipv = t.multipv; }
    this.w.postMessage("position fen " + t.fen);
    this.w.postMessage("go " + t.go);
  }
  /** Renvoie les lignes [{ uci, score, depth, pv }] (point de vue du trait), ou null si annulé. */
  analyse(fen, go, { multipv = 1, onInfo, urgent = false } = {}) {
    if (this.failed) return Promise.resolve([]);
    return new Promise((ok) => {
      const t = { fen, go, multipv, onInfo, ok, info: new InfoCollector() };
      urgent ? this.queue.unshift(t) : this.queue.push(t);
      this.#next();
    });
  }
  /** Annule tout : la recherche en cours s'arrête, les promesses en attente valent null. */
  cancel() {
    this.queue.splice(0).forEach((t) => t.ok(null));
    if (this.busy) { this.busy.cancelled = true; this.busy.onInfo = null; this.w.postMessage("stop"); }
  }
}

export const LEVELS = {
  fast: { label: "Rapide", go: "depth 12 movetime 350" },
  normal: { label: "Normale", go: "depth 16 movetime 900" },
  deep: { label: "Profonde", go: "depth 20 movetime 2500" },
};

/** Analyse avec cache : une position n'est calculée qu'une fois par niveau de précision. */
export class Analyst {
  constructor() { this.engine = new Engine(); this.cache = new Map(); }
  get(fen, level = "normal", opts = {}) {
    const key = level + "|" + fen;
    if (!this.cache.has(key)) {
      if (this.cache.size > 600) this.cache.delete(this.cache.keys().next().value);
      const p = this.engine.analyse(fen, LEVELS[level].go, { multipv: 3, ...opts }).then((r) => { if (!r) this.cache.delete(key); return r; });
      this.cache.set(key, p);
    }
    return this.cache.get(key);
  }
  cancel() { this.engine.cancel(); }
}
let shared = null;
export const analyst = () => (shared ??= new Analyst());
