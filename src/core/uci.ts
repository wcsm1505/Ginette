// Notation UCI : « e7e8q » pour le pion e7 promu en dame sur e8.
import type { MoveLike } from "../types.ts";

export const uciOf = (m: MoveLike): string => m.from + m.to + (m.promotion ?? "");
export const parseUci = (uci: string): MoveLike => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }) as MoveLike;
