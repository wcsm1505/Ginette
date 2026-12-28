// Ancrage humain : dans des positions tirées de parties réelles, compare la perte d'espérance de gain
// des joueurs humains (par tranche d'Elo) à celle des personnages dans les MÊMES positions.
//   node tools/anchor.mjs <parties.ndjson> <sortie.ndjson> <secondes> [processus]
//   node tools/anchor.mjs report <sortie.ndjson>
import fs from "node:fs"; import zlib from "node:zlib"; import { fork } from "node:child_process"; import { fileURLToPath } from "node:url";
import { Chess } from "chess.js"; import { MaiaNet } from "../src/core/maia-net.ts"; import { encode } from "../src/core/maia-encode.ts";
import { CHARACTERS } from "../src/core/characters.ts"; import { pickMove } from "../src/core/opponent.ts"; import { uciOf } from "../src/core/uci.ts"; import { winPct, negate } from "../src/core/evaluation.ts"; import { Engine } from "./uci.mjs";
const a = process.argv.slice(2), BOTS = ["karim", "lucie", "tom", "aicha", "hugo", "mei"];
if (a[0] === "worker") {
  const [, games, out, secs, k, n] = a, e = new Engine(32), nets = new Map(), end = Date.now() + secs * 1000;
  const net = (l) => nets.get(l) ?? (nets.set(l, new MaiaNet(new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL(`../public/vendor/maia/maia-${l}.pb.gz`, import.meta.url)))))), nets.get(l));
  const lines = fs.readFileSync(games, "utf8").trim().split("\n").filter((_, i) => i % n == k), buckets = {};
  for (let i = 0; Date.now() < end; i = (i + 1) % lines.length) {
    const g = JSON.parse(lines[i]); if (!["rapid", "blitz"].includes(g.s)) continue;
    const mv = g.m.split(" "), ply = 12 + Math.floor(Math.random() * 60); if (ply >= mv.length - 1) continue;
    const elo = ply % 2 ? g.b : g.w, b = Math.floor(elo / 200) * 200;
    if (b < 1400 || b > 2400 || (buckets[b] ?? 0) > 1.2 * Math.min(...[1400, 1600, 1800, 2000, 2200, 2400].map((x) => buckets[x] ?? 0)) + 3) continue;
    const c = new Chess(), fens = [c.fen()], hist = []; for (const m of mv.slice(0, ply)) { c.move(m); fens.push(c.fen()); hist.push(m); }
    const legal = c.moves({ verbose: true }), us = c.turn(); if (legal.length < 3) continue;
    const base = await e.analyse(c.fen(), "depth 12", 1), w0 = winPct(base[0].score); if (w0 < 10 || w0 > 90) continue;
    buckets[b] = (buckets[b] ?? 0) + 1;
    const cache = new Map([[base[0].uci, 0]]);
    const loss = async (m) => { const u = uciOf(m); if (!cache.has(u)) { const d = new Chess(c.fen()); d.move(m.san); cache.set(u, d.isCheckmate() ? 0 : d.isGameOver() ? Math.max(0, w0 - 50) : Math.max(0, w0 - winPct(negate((await e.analyse(d.fen(), "depth 11", 1))[0].score)))); } return cache.get(u); };
    const r = { elo, h: await loss(legal.find((m) => m.san === mv[ply])) };
    for (const id of BOTS) {
      const ch = { ...CHARACTERS.find((x) => x.id === id), bookRate: 0 };
      const scores = ch.nodes ? new Map((await e.analyse(c.fen(), "nodes " + ch.nodes, ch.multipv)).map((l) => [l.uci, l.score])) : null;
      r[id] = await loss(pickMove(ch, { legal, us, logits: net(ch.net).forward(encode(fens.slice(-8))).logits, scores, history: hist }));
    }
    fs.appendFileSync(out, JSON.stringify(r) + "\n");
  }
  e.quit(); process.exit(0);
}
if (a[0] === "report") {
  const R = fs.readFileSync(a[1], "utf8").trim().split("\n").map((l) => JSON.parse(l)), st = (v) => { const m = v.reduce((x, y) => x + y, 0) / v.length; return [m, Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length / v.length)]; };
  // Régression log(perte moyenne) = α + β·Elo sur les humains.
  const pts = []; for (let b = 1400; b <= 2400; b += 200) { const v = R.filter((r) => r.elo >= b && r.elo < b + 200); const [m, s] = st(v.map((r) => r.h)); pts.push([v.reduce((x, r) => x + r.elo, 0) / v.length, Math.log(m)]); console.log("humains", b, v.length, m.toFixed(2), "±", s.toFixed(2)); }
  const mx = st(pts.map((p) => p[0]))[0], my = st(pts.map((p) => p[1]))[0], beta = pts.reduce((x, p) => x + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((x, p) => x + (p[0] - mx) ** 2, 0);
  for (const id of BOTS) { const [m, s] = st(R.map((r) => r[id])); console.log(id.padEnd(8), m.toFixed(2), "±", s.toFixed(2), "→ équivalent humain", Math.round(mx + (Math.log(m) - my) / beta), "±", Math.round(Math.abs(1.96 * s / m / beta))); }
} else for (let k = 0; k < (a[3] ?? 4); k++) fork(fileURLToPath(import.meta.url), ["worker", a[0], a[1], a[2], k, a[3] ?? 4]);
