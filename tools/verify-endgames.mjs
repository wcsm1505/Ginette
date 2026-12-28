// Contrôle que chaque finale a bien le résultat annoncé. Sans tables de finales, Stockfish évalue les mats élémentaires
// entre +2 et +7 et certaines nulles jusqu'à ±1 : les seuils en tiennent compte.
import { ENDGAMES } from "../src/data/endgames.ts"; import { Engine } from "./uci.mjs"; import { formatScore } from "../src/core/evaluation.ts";
let bad = 0;
await Promise.all(ENDGAMES.map(async (g) => { const e = new Engine(32), r = (await e.analyse(g.fen, "movetime 6000"))[0], cp = r.score.mate ? Math.sign(r.score.mate) * 9999 : r.score.cp, ok = g.goal === "win" ? cp > 150 : Math.abs(cp) < 120; if (!ok) bad++; console.log(ok ? "✓" : "✗", g.id, g.goal, formatScore(r.score), "prof.", r.depth, r.uci); e.quit(); }));
process.exit(bad ? 1 : 0);
