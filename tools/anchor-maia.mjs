// Contrôle de l'ancrage : dans une même position, un réseau Maia tiré à température 1 perd-il autant qu'un humain
// de son niveau d'entraînement ?   node tools/anchor-maia.mjs <parties.ndjson> <secondes> [processus]
import fs from "node:fs"; import zlib from "node:zlib"; import { fork } from "node:child_process"; import { fileURLToPath } from "node:url";
import { Chess } from "chess.js"; import { MaiaNet } from "../src/core/maia-net.ts"; import { encode, movePriors } from "../src/core/maia-encode.ts"; import { uciOf } from "../src/core/opponent.ts"; import { winPct, negate } from "../src/core/evaluation.ts"; import { Engine } from "./uci.mjs";
const a = process.argv.slice(2), NETS = [1500, 1700, 1900];
if (a[0] === "worker") {
  const [, file, secs, k, n] = a, e = new Engine(32), nets = new Map(), end = Date.now() + secs * 1000, out = [];
  const net = (l) => nets.get(l) ?? (nets.set(l, new MaiaNet(new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL(`../public/vendor/maia/maia-${l}.pb.gz`, import.meta.url)))))), nets.get(l));
  const games = fs.readFileSync(file, "utf8").trim().split("\n").filter((_, i) => i % n == k); let turn = 0;
  while (Date.now() < end) {
    const g = JSON.parse(games[Math.floor(Math.random() * games.length)]); if (!["rapid", "blitz"].includes(g.s)) continue;
    const mv = g.m.split(" "), ply = 12 + Math.floor(Math.random() * 60), N = NETS[turn % 3]; if (ply >= mv.length - 1 || Math.abs((ply % 2 ? g.b : g.w) - N - 50) > 50) continue;
    const c = new Chess(), fens = [c.fen()]; for (const m of mv.slice(0, ply)) { c.move(m); fens.push(c.fen()); }
    const legal = c.moves({ verbose: true }); if (legal.length < 3) continue;
    const base = (await e.analyse(c.fen(), "depth 12", 1))[0], w0 = winPct(base.score); if (w0 < 10 || w0 > 90) continue; turn++;
    const cache = new Map([[base.uci, 0]]), loss = async (m) => { const u = uciOf(m); if (!cache.has(u)) { const d = new Chess(c.fen()); d.move(m.san); cache.set(u, d.isCheckmate() ? 0 : d.isGameOver() ? Math.max(0, w0 - 50) : Math.max(0, w0 - winPct(negate((await e.analyse(d.fen(), "depth 11", 1))[0].score)))); } return cache.get(u); };
    const p = movePriors(net(N).forward(encode(fens.slice(-8))).logits, legal, c.turn(), 1), tot = p.reduce((x, y) => x + y, 0); let s = 0; for (let t = 0; t < 3; t++) { let r = Math.random() * tot, i = 0; while (i < p.length - 1 && (r -= p[i]) > 0) i++; s += (await loss(legal[i])) / 3; }
    out.push([N, await loss(legal.find((m) => m.san === mv[ply])), s]);
  }
  process.send(out); e.quit(); setTimeout(() => process.exit(0), 200);
} else {
  const n = +(a[2] ?? 4), all = []; let left = n;
  for (let k = 0; k < n; k++) fork(fileURLToPath(import.meta.url), ["worker", a[0], a[1], k, n]).on("message", (o) => { all.push(...o); if (--left) return; for (const N of [...NETS, 0]) { const v = all.filter((r) => !N || r[0] === N), m = (f) => v.reduce((x, r) => x + f(r), 0) / v.length, d = m((r) => r[2] - r[1]), sd = Math.sqrt(m((r) => (r[2] - r[1] - d) ** 2) / v.length); console.log(N || "tous", v.length, "humains", m((r) => r[1]).toFixed(2), "Maia T=1", m((r) => r[2]).toFixed(2), "écart", d.toFixed(2), "±", (1.96 * sd).toFixed(2)); } });
}
