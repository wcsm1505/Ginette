// Construit data/puzzles.json : sélection équilibrée par niveau et par thème.
//   node tools/build-puzzles.mjs <dossier d/ du dépôt WesternIcelander/ChessPuzzles>
// Source : base de problèmes Lichess (CC0). Ligne : id;fen;coups;elo;thèmes
import fs from "node:fs";
const dir = process.argv[2], PER_BUCKET = 170, LO = 400, HI = 2800;
const MOTIFS = ["fork", "pin", "skewer", "discoveredAttack", "hangingPiece", "trappedPiece", "deflection", "attraction", "sacrifice", "backRankMate", "smotheredMate",
  "mateIn1", "mateIn2", "mateIn3", "promotion", "advancedPawn", "defensiveMove", "quietMove", "intermezzo", "zugzwang", "pawnEndgame", "rookEndgame", "exposedKing",
  "doubleCheck", "xRayAttack", "interference", "clearance", "capturingDefender", "attackingF2F7", "opening", "kingsideAttack"];
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const buckets = new Map();
for (const f of fs.readdirSync(dir)) for (const l of fs.readFileSync(`${dir}/${f}`, "utf8").split("\n").slice(1)) {
  const [id, fen, moves, elo, themes] = l.split(";");
  if (!themes || +elo < LO || +elo >= HI) continue;
  const t = themes.split(" ").filter((x) => MOTIFS.includes(x));
  if (!t.length || /veryLong|mateIn[45]/.test(themes)) continue;
  const b = Math.floor(+elo / 100);
  (buckets.get(b) ?? buckets.set(b, []).get(b)).push([id, fen, moves, +elo, t]);
}
const out = [], total = {};
for (const [, list] of [...buckets].sort((a, b) => a[0] - b[0])) {
  for (const p of list) p.r = rnd();
  list.sort((a, b) => a.r - b.r);
  const count = {}, used = new Set();
  for (let k = 0; k < PER_BUCKET && used.size < list.length; k++) {
    // On sert à chaque tour le motif le moins représenté dans la tranche.
    const m = [...MOTIFS].sort((a, b) => (count[a] ?? 0) - (count[b] ?? 0)).find((m) => list.some((p) => !used.has(p) && p[4].includes(m)));
    const p = list.find((p) => !used.has(p) && p[4].includes(m));
    used.add(p); for (const t of p[4]) { count[t] = (count[t] ?? 0) + 1; total[t] = (total[t] ?? 0) + 1; }
    out.push([p[0], p[1], p[2], p[3], p[4].map((t) => MOTIFS.indexOf(t))]);
  }
}
fs.writeFileSync(new URL("../public/data/puzzles.json", import.meta.url), JSON.stringify({ themes: MOTIFS, puzzles: out }));
console.log(out.length, total);
