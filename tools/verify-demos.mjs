// Contrôle des démonstrations de finales : coups légaux, et résultat théorique conservé après chaque coup du camp étudié.
// Seuils : Stockfish sans tables évalue le mat fou-cavalier vers +1,9 et la nulle du mauvais fou vers −1,2.
// Usage : node tools/verify-demos.mjs [identifiants…]
import { Engine } from "./uci.mjs"; import { ENDGAMES } from "../data/endgames.js"; import { ENDGAME_LESSONS } from "../data/endgame-lessons.js"; import { parseLine } from "../js/core/lesson-parse.js"; import { Chess } from "../vendor/chess.js";
const only = process.argv.slice(2), e = new Engine(64); let bad = 0;
for (const g of ENDGAMES.filter((x) => !only.length || only.includes(x.id))) {
  const steps = parseLine(ENDGAME_LESSONS[g.id].demo, g.fen);
  for (const s of steps) { if (s.color !== g.side) continue; const c = new Chess(s.fen); if (c.isCheckmate()) continue; if (c.isGameOver()) { if (g.goal === "win") { bad++; console.log(g.id, s.san, "nulle"); } continue; } const [l] = await e.analyse(s.fen, "depth 18 movetime 900", 1), v = l.score.mate !== undefined ? (l.score.mate > 0 ? -9999 : 9999) : -l.score.cp; if (g.goal === "win" ? v < 150 : v < -150) { bad++; console.log(g.id, s.ply, s.san, v); } }
  const end = new Chess(steps.at(-1).fen); console.log(g.id, `${steps.length} demi-coups`, end.isCheckmate() ? "mat" : end.isStalemate() ? "pat" : "");
}
console.log(bad ? `${bad} problème(s)` : "tout est correct"); e.quit(); process.exit(bad ? 1 : 0);
