// Contrôle que chaque finale a bien le résultat théorique annoncé.
import { ENDGAMES } from "../data/endgames.js"; import { Engine } from "./uci.mjs"; import { formatScore } from "../js/core/evaluation.js";
let bad = 0;
await Promise.all(ENDGAMES.map(async (g) => { const e = new Engine(32), r = (await e.analyse(g.fen, "movetime 6000"))[0], cp = r.score.mate ? Math.sign(r.score.mate) * 9999 : r.score.cp, ok = g.goal === "win" ? cp > 300 : Math.abs(cp) < 60; if (!ok) bad++; console.log(ok ? "✓" : "✗", g.id, g.goal, formatScore(r.score), "prof.", r.depth, r.uci); e.quit(); }));
process.exit(bad ? 1 : 0);
