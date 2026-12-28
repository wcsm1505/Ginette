// Construit data/openings.json.
//   node tools/build-openings.mjs <dossier contenant a.tsv … e.tsv> <parties.ndjson>
// Sources : lichess-org/chess-openings (CC0) et un échantillon de parties Lichess (CC0).
import fs from "node:fs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { Chess } from "chess.js";
import { posKey } from "../src/core/poskey.ts";

const MAX_PLY = 20, MIN_GAMES = 6;

if (!isMainThread) {
  const stats = new Map();
  for (const line of workerData) {
    const g = JSON.parse(line), c = new Chess(), moves = g.m.split(" ");
    const hit = () => {
      const k = posKey(c.fen()), s = stats.get(k) ?? [0, 0, 0];
      s[0]++; if (g.r === "w") s[1]++; if (g.r === "b") s[2]++;
      stats.set(k, s);
    };
    hit();
    for (let i = 0; i < Math.min(MAX_PLY, moves.length); i++) { c.move(moves[i]); hit(); }
  }
  parentPort.postMessage([...stats].filter(([, s]) => s[0] > 1));
} else {
  const { nameFr } = await import("./names-fr.mjs");
  const [dir, gamesFile] = process.argv.slice(2);
  const names = [], pos = new Map();
  const get = (k) => pos.get(k) ?? (pos.set(k, { name: -1, theory: 0, n: 0, w: 0, b: 0 }), pos.get(k));
  for (const l of "abcde") {
    for (const row of fs.readFileSync(`${dir}/${l}.tsv`, "utf8").trim().split("\n").slice(1)) {
      const [eco, en, pgn] = row.split("\t"), c = new Chess();
      get(posKey(c.fen())).theory = 1;
      const line = pgn.split(" ").filter((t) => !/^\d+\./.test(t));
      for (const m of line) { c.move(m); get(posKey(c.fen())).theory = 1; }
      get(posKey(c.fen())).name = names.push([eco, nameFr(en), en, line.join(" ")]) - 1;
    }
  }
  const lessonsFile = new URL("../src/data/lessons.ts", import.meta.url);
  if (fs.existsSync(lessonsFile)) {
    const { LESSONS } = await import(lessonsFile);
    const { parseLine } = await import("../src/core/lesson-parse.ts");
    for (const L of LESSONS) for (const v of L.lines) if (!v.trap) for (const s of parseLine(v.pgn)) get(posKey(s.fen)).theory = 1;
  }
  const lines = fs.readFileSync(gamesFile, "utf8").trim().split("\n"), T = 4;
  await Promise.all(Array.from({ length: T }, (_, i) => new Promise((ok, ko) => {
    const w = new Worker(new URL(import.meta.url), { workerData: lines.filter((_, j) => j % T === i) });
    w.on("message", (rows) => { for (const [k, [n, x, y]] of rows) { const p = get(k); p.n += n; p.w += x; p.b += y; } });
    w.on("error", ko); w.on("exit", ok);
  })));
  const rows = [...pos].filter(([, p]) => p.theory || p.n >= MIN_GAMES);
  const out = { games: lines.length, names, keys: rows.map((r) => r[0]).join(" "), name: rows.map((r) => r[1].name), theory: rows.map((r) => r[1].theory).join(""), n: rows.map((r) => r[1].n), w: rows.map((r) => r[1].w), b: rows.map((r) => r[1].b) };
  fs.writeFileSync(new URL("../public/data/openings.json", import.meta.url), JSON.stringify(out));
  console.log(`${names.length} ouvertures, ${rows.length} positions dont ${rows.filter((r) => r[1].theory).length} théoriques`);
}
