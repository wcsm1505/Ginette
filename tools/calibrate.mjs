// Tournoi automatique entre personnages. Ajoute les résultats dans un fichier ndjson.
//   node tools/calibrate.mjs play <sortie.ndjson> <secondes> [processus] [premier] [dernier]
//     premier et dernier (identifiants) limitent le tirage à une partie de l'échelle, pour resserrer ses intervalles.
//   node tools/calibrate.mjs fit <resultats.ndjson>      -> écrit data/calibration.js
import fs from "node:fs";
import zlib from "node:zlib";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Chess } from "chess.js";
import { MaiaNet } from "../src/core/maia-net.ts";
import { encode } from "../src/core/maia-encode.ts";
import { CHARACTERS } from "../src/core/characters.ts";
import { pickMove } from "../src/core/opponent.ts";
import { Engine } from "./uci.mjs";

const [mode, file, secs, procs, first, last] = process.argv.slice(2);
const N = CHARACTERS.length;
const ANCHOR = { karim: 800, lucie: 936, aicha: 1223, hugo: 1446 };

if (mode === "worker") {
  const nets = new Map(), engine = new Engine(16);
  const net = (l) => nets.get(l) ?? (nets.set(l, new MaiaNet(new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL(`../public/vendor/maia/maia-${l}.pb.gz`, import.meta.url)))))), nets.get(l));
  const end = Date.now() + secs * 1000, rank = (id) => CHARACTERS.findIndex((c) => c.id === id), lo = first ? rank(first) : 0, hi = last ? rank(last) : N - 1;
  if (lo < 0 || hi <= lo) throw new Error("intervalle de personnages invalide");
  while (Date.now() < end) {
    // Appariements proches : écart de rang 1 à 3.
    // (les extrémités de l'échelle sont tirées un peu plus souvent, faute de voisins).
    const i = lo + Math.max(0, Math.min(hi - lo - 1, Math.floor(Math.random() * (hi - lo + 3)) - 2)), j = Math.min(hi, i + 1 + Math.floor(Math.random() * 3));
    const [w, b] = Math.random() < 0.5 ? [i, j] : [j, i];
    const c = new Chess(), fens = [c.fen()], hist = [];
    while (!c.isGameOver() && hist.length < 240) {
      const ch = CHARACTERS[c.turn() === "w" ? w : b], legal = c.moves({ verbose: true });
      const logits = ch.net && legal.length > 1 ? net(ch.net).forward(encode(fens.slice(-8))).logits : null;
      let scores = null;
      if (ch.nodes && legal.length > 1) scores = new Map((await engine.analyse(c.fen(), "nodes " + ch.nodes, ch.multipv)).map((l) => [l.uci, l.score]));
      const m = pickMove(ch, { legal, us: c.turn(), logits, scores, history: hist });
      hist.push(m.san); c.move(m.san); fens.push(c.fen());
    }
    let r = 0.5;
    if (c.isCheckmate()) r = c.turn() === "w" ? 0 : 1;
    else if (!c.isGameOver()) {
      const s = (await engine.analyse(c.fen(), "depth 12"))[0].score, cp = (s.mate !== undefined ? Math.sign(s.mate) * 9999 : s.cp) * (c.turn() === "w" ? 1 : -1);
      r = cp > 300 ? 1 : cp < -300 ? 0 : 0.5;
    }
    fs.appendFileSync(file, JSON.stringify({ w: CHARACTERS[w].id, b: CHARACTERS[b].id, r, n: hist.length, pgn: hist.join(" ") }) + "\n");
  }
  engine.quit(); process.exit(0);
}

if (mode === "play") {
  for (let k = 0; k < (procs ?? 4); k++) fork(fileURLToPath(import.meta.url), ["worker", file, secs, "1", first, last].filter((x) => x !== undefined));
}

if (mode === "fit") {
  const idx = new Map(CHARACTERS.map((c, i) => [c.id, i])), games = fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((g) => idx.has(g.w) && idx.has(g.b));
  const fit = (gs) => {
    // Maximum de vraisemblance (modèle Elo logistique, avantage des Blancs commun), a priori faible.
    const e = new Float64Array(N).map((_, i) => 200 + i * 130); let h = 30;
    for (let it = 0; it < 3000; it++) {
      const g = new Float64Array(N), H = new Float64Array(N); let gh = 0, Hh = 0;
      for (const { w, b, r } of gs) {
        const i = idx.get(w), j = idx.get(b), p = 1 / (1 + 10 ** ((e[j] - e[i] - h) / 400)), q = p * (1 - p);
        g[i] += r - p; g[j] -= r - p; H[i] += q; H[j] += q; gh += r - p; Hh += q;
      }
      const k = 400 / Math.LN10; let d = 0;
      for (let i = 0; i < N; i++) { const s = 0.7 * k * g[i] / (H[i] + 1e-3); e[i] += Math.max(-60, Math.min(60, s)); d = Math.max(d, Math.abs(s)); }
      h += 0.5 * k * gh / (Hh + 1e-3);
      if (d < 0.02) break;
    }
    // Ancrage : le tournoi ne donne que des écarts. Le niveau absolu vient de personnages sans moteur,
    // dont l'équivalent humain a été mesuré par tools/anchor.mjs sur des positions de parties réelles.
    const ids = Object.keys(ANCHOR), shift = ids.reduce((a, id) => a + ANCHOR[id] - e[idx.get(id)], 0) / ids.length;
    return { e: e.map((x) => x + shift), h };
  };
  const { e, h } = fit(games);
  // Incertitude par rééchantillonnage (bootstrap).
  const boots = Array.from({ length: 30 }, () => fit(games.map(() => games[Math.floor(Math.random() * games.length)])).e);
  const sd = CHARACTERS.map((_, i) => { const v = boots.map((b) => b[i]), m = v.reduce((a, b) => a + b) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)); });
  const cnt = CHARACTERS.map((c) => games.filter((g) => g.w === c.id || g.b === c.id).length);
  CHARACTERS.forEach((c, i) => console.log(c.id.padEnd(9), String(Math.round(e[i])).padStart(5), "±" + Math.round(1.96 * sd[i]), cnt[i]));
  console.log("avantage des Blancs", h.toFixed(0), "| parties", games.length);
  if (process.argv[4] === "write") fs.writeFileSync(new URL("../src/data/calibration.ts", import.meta.url),
    `// Généré par tools/calibrate.mjs : Elo mesuré (maximum de vraisemblance) et demi-intervalle à 95 %.\nexport const CALIBRATION = ${JSON.stringify({ games: games.length, elo: Object.fromEntries(CHARACTERS.map((c, i) => [c.id, [Math.round(e[i] / 10) * 10, Math.max(10, Math.round(1.96 * sd[i] / 10) * 10), cnt[i]]])) }, null, 1)};\n`);
}
