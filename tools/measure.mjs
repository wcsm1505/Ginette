// Précision et fréquence des gaffes de chaque personnage, mesurées sur ses parties du tournoi,
// dans les positions encore disputées (espérance de gain entre 10 et 90 %).
//   node tools/measure.mjs <parties.ndjson> <secondes> [processus]   -> data/measured.js
import fs from "node:fs"; import { fork } from "node:child_process"; import { fileURLToPath } from "node:url";
import { Chess } from "../vendor/chess.js"; import { CHARACTERS } from "../js/core/characters.js"; import { winPct, negate, moveAccuracy } from "../js/core/evaluation.js"; import { Engine } from "./uci.mjs";
const a = process.argv.slice(2);
if (a[0] === "worker") {
  const [, file, secs, k, n] = a, e = new Engine(32), end = Date.now() + secs * 1000, out = {}, games = fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((g) => g.pgn && g.n > 14).filter((_, i) => i % n == k).reverse();
  const seen = (id) => out[id]?.length ?? 0;
  while (Date.now() < end) {
    // Personnage le moins mesuré d'abord ; une dizaine de coups par partie.
    const ch = CHARACTERS.map((c) => c.id).sort((x, y) => seen(x) - seen(y)).find((id) => games.some((g) => g.w === id || g.b === id)), g = games.filter((x) => x.w === ch || x.b === ch)[Math.floor(Math.random() * games.filter((x) => x.w === ch || x.b === ch).length)];
    const side = g.w === ch ? 0 : 1, mv = g.pgn.split(" "), from = 6 + Math.floor(Math.random() * Math.max(1, mv.length - 6)), c = new Chess(); let i = 0; for (; i < from && i < mv.length; i++) c.move(mv[i]);
    for (let t = 0; t < 8 && i < mv.length; i++) {
      if (i % 2 !== side) { c.move(mv[i]); continue; }
      const legal = c.moves().length, b = (await e.analyse(c.fen(), "depth 11", 1))[0], w = winPct(b.score); c.move(mv[i]);
      // Position déjà gagnée ou perdue : plus rien à perdre, la mesure n'y a pas de sens.
      if (legal < 2 || w < 10 || w > 90) { t += 0.34; continue; } t++;
      const r = c.isCheckmate() ? 0 : c.isGameOver() ? Math.max(0, w - 50) : Math.max(0, w - winPct(negate((await e.analyse(c.fen(), "depth 11", 1))[0].score)));
      (out[ch] ??= []).push(r);
    }
  }
  process.send(out); e.quit(); setTimeout(() => process.exit(0), 200);
} else {
  const n = +(a[2] ?? 4), all = {}; let left = n;
  for (let k = 0; k < n; k++) fork(fileURLToPath(import.meta.url), ["worker", a[0], a[1], k, n]).on("message", (o) => {
    for (const id in o) (all[id] ??= []).push(...o[id]);
    if (--left) return;
    const M = {}; for (const { id } of CHARACTERS) { const v = all[id] ?? []; if (v.length < 40) { console.log(id, "données insuffisantes", v.length); continue; } const bl = v.filter((x) => x > 20).length; M[id] = { acc: Math.round(v.reduce((s, x) => s + moveAccuracy(x), 0) / v.length), blunderEvery: bl ? Math.round(v.length / bl) : null, moves: v.length }; console.log(id.padEnd(9), M[id].acc + " %", "gaffe / " + M[id].blunderEvery, v.length); }
    fs.writeFileSync(new URL("../data/measured.js", import.meta.url), `// Généré par tools/measure.mjs : précision moyenne (%) et nombre de coups par gaffe, sur les parties du tournoi.\nexport const MEASURED = ${JSON.stringify(M, null, 1)};\n`);
  });
}
