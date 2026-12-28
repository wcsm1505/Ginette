// Vérifie chaque coup des leçons tirées des vieux livres : légalité et perte d'espérance de gain mesurée par Stockfish.
// Le champ `loss` d'une leçon donne les pertes déjà connues et annoncées à l'élève.
//   node tools/verify-classics.mjs [profondeur] [identifiants…]
import { CLASSICS } from "../data/classics.js";
import { parseLine } from "../js/core/lesson-parse.js";
import { winPct, negate, formatScore } from "../js/core/evaluation.js";
import { Chess } from "../vendor/chess.js";
import { Engine } from "./uci.mjs";
const depth = +process.argv[2] || 16, only = process.argv.slice(3), jobs = CLASSICS.filter((c) => !only.length || only.includes(c.id)); let bad = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  const e = new Engine(64);
  for (let c; (c = jobs.shift());) {
    const g = new Chess(c.fen ?? undefined); for (const s of (c.pre ?? "").split(" ").filter(Boolean)) g.move(s);
    let fen = g.fen(), b = (await e.analyse(fen, "depth " + depth))[0]; const out = [];
    for (const s of parseLine(c.pgn, fen)) {
      const over = new Chess(s.fen).isGameOver(), a = over ? null : (await e.analyse(s.fen, "depth " + depth))[0];
      const after = a ? negate(a.score) : new Chess(s.fen).isCheckmate() ? { mate: 1 } : { cp: 0 }, loss = b.uci === s.from + s.to + (s.promotion ?? "") ? 0 : winPct(b.score) - winPct(after), mine = s.color === c.side, flagged = /\?/.test(s.glyph ?? "");
      if (mine && loss > 5 + (c.loss?.[s.san] ?? 0) && !flagged) { bad++; out.push(`  ÉLÈVE ${s.san}${s.glyph ?? ""} perte ${loss.toFixed(1)}, évaluation ${formatScore(after, s.color === "w")}, mieux ${new Chess(fen).move({ from: b.uci.slice(0, 2), to: b.uci.slice(2, 4), promotion: b.uci[4] }).san}`); }
      else if (!mine && !flagged && loss > 10) out.push(`  réponse non signalée ${s.san} perte ${loss.toFixed(1)}, mieux ${new Chess(fen).move({ from: b.uci.slice(0, 2), to: b.uci.slice(2, 4), promotion: b.uci[4] }).san}`);
      fen = s.fen; b = a;
    }
    console.log(`${out.length ? "!" : "✓"} ${c.id} (${c.side}) → ${b ? formatScore(b.score, fen.includes(" w ")) : "fin"}`); if (out.length) console.log(out.join("\n"));
  }
  e.quit();
}));
console.log(bad ? `${bad} coup(s) de l'élève à revoir` : "Coups de l'élève : tout est conforme."); process.exit(0);
