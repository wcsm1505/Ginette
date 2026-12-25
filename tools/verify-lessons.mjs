// Vérifie chaque coup des cours : légalité et perte d'espérance de gain mesurée par Stockfish.
//   node tools/verify-lessons.mjs [profondeur]
import { LESSONS } from "../data/lessons.js";
import { parseLine } from "../js/core/lesson-parse.js";
import { winPct, negate, formatScore } from "../js/core/evaluation.js";
import { Chess } from "../vendor/chess.js";
import { Engine } from "./uci.mjs";
const depth = +process.argv[2] || 16, jobs = [];
for (const L of LESSONS) for (const v of L.lines) {
  let steps; try { steps = parseLine(v.pgn); } catch (e) { console.log("ILLÉGAL", L.id, "|", v.name, "|", e.message); continue; }
  jobs.push({ L, v, steps });
}
console.log(LESSONS.length, "cours,", jobs.length, "lignes,", jobs.reduce((a, j) => a + j.steps.length, 0), "coups");
const cache = new Map(); let bad = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  const e = new Engine(64);
  const ev = async (fen) => { if (!cache.has(fen)) cache.set(fen, e.analyse(fen, "depth " + depth).then((r) => r[0])); return cache.get(fen); };
  for (let j; (j = jobs.shift());) {
    const side = j.v.side ?? j.L.side; let fen = new Chess().fen(), out = [];
    for (const s of j.steps) {
      const c = new Chess(s.fen), b = await ev(fen), a = c.isGameOver() ? null : await ev(s.fen);
      const after = a ? negate(a.score) : { mate: 1 }, loss = b.uci === s.from + s.to + (s.promotion ?? "") ? 0 : winPct(b.score) - winPct(after);
      const mine = s.color === side, flagged = /\?/.test(s.glyph);
      if ((mine && loss > 5) || (!mine && !flagged && loss > 8) || (flagged && loss < (s.glyph === "?!" ? 2 : 5))) { bad++; out.push(`  ${Math.floor(s.ply / 2) + 1}${s.ply % 2 ? "…" : "."}${s.san}${s.glyph} perte ${loss.toFixed(1)} (${formatScore(after, s.color === "w")}), mieux ${new Chess(fen).move({ from: b.uci.slice(0, 2), to: b.uci.slice(2, 4), promotion: b.uci[4] }).san}`); }
      fen = s.fen;
    }
    const end = await (new Chess(fen).isGameOver() ? null : ev(fen));
    console.log(`${out.length ? "!" : "✓"} ${j.L.id} | ${j.v.name} (${side}) → final ${end ? formatScore(end.score, fen.includes(" w ")) : "mat"}`); if (out.length) console.log(out.join("\n"));
  }
  e.quit();
}));
console.log(bad ? `${bad} coup(s) à revoir` : "Tout est conforme."); process.exit(0);
