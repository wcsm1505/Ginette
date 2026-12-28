// Base d'ouvertures : noms, positions théoriques et statistiques de parties humaines.
import { asset } from "../asset.ts";
import { posKey } from "./poskey.ts";
/** Nom d'une ouverture : code ECO, nom français, nom anglais, coups en SAN. */
export type OpeningName = [eco: string, fr: string, en: string, moves: string];
/** Contenu de public/data/openings.json : une colonne par champ, une ligne par position. */
export interface OpeningData {
  games: number;
  keys: string;
  names: OpeningName[];
  theory: string;
  n: number[];
  w: number[];
  b: number[];
  name: number[];
}
export interface OpeningInfo { theory: boolean; n: number; w: number; b: number; name: OpeningName | null }

export class OpeningBook {
  readonly games: number;
  readonly names: OpeningName[];
  private readonly d: OpeningData;
  private readonly idx: Map<string, number>;
  constructor(d: OpeningData) {
    this.games = d.games; this.names = d.names; this.d = d;
    this.idx = new Map(d.keys.split(" ").map((k, i) => [k, i]));
  }
  /** Statistiques d'une position, ou null si elle est inconnue. */
  info(fen: string): OpeningInfo | null {
    const i = this.idx.get(posKey(fen)); if (i === undefined) return null;
    const { d } = this;
    return { theory: d.theory[i] === "1", n: d.n[i], w: d.w[i], b: d.b[i], name: d.name[i] >= 0 ? this.names[d.name[i]] : null };
  }
  isTheory(fen: string): boolean { return this.info(fen)?.theory ?? false; }
  /** Dernier nom rencontré dans une suite de positions. */
  nameOf(fens: string[]): OpeningName | null { for (let i = fens.length - 1; i > 0; i--) { const n = this.info(fens[i])?.name; if (n) return n; } return null; }
}
let p: Promise<OpeningBook | null> | null = null;
export const openingBook = (): Promise<OpeningBook | null> => (p ??= fetch(asset("data/openings.json")).then((r) => r.json()).then((d: OpeningData) => new OpeningBook(d)).catch(() => { p = null; return null; }));
