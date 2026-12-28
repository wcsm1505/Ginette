// Base d'ouvertures : noms, positions théoriques et statistiques de parties humaines.
import { asset } from "../asset.ts";
import { posKey } from "./poskey.ts";
export class OpeningBook {
  constructor(d) {
    this.games = d.games; this.names = d.names; this.idx = new Map(d.keys.split(" ").map((k, i) => [k, i])); this.d = d;
  }
  /** { theory, n, w, b, name:[eco, fr, en]|null } ou null si la position est inconnue */
  info(fen) {
    const i = this.idx.get(posKey(fen)); if (i === undefined) return null;
    const { d } = this;
    return { theory: d.theory[i] === "1", n: d.n[i], w: d.w[i], b: d.b[i], name: d.name[i] >= 0 ? this.names[d.name[i]] : null };
  }
  isTheory(fen) { return this.info(fen)?.theory ?? false; }
  /** Dernier nom rencontré dans une suite de positions. */
  nameOf(fens) { for (let i = fens.length - 1; i > 0; i--) { const n = this.info(fens[i])?.name; if (n) return n; } return null; }
}
let p = null;
export const openingBook = () => (p ??= fetch(asset("data/openings.json")).then((r) => r.json()).then((d) => new OpeningBook(d)).catch(() => { p = null; return null; }));
