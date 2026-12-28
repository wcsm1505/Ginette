// Contrôles des données : chaque coup enseigné, chaque problème et chaque finale doit être jouable.
import { test } from "vitest"; import assert from "node:assert/strict"; import fs from "node:fs";
import { Chess } from "chess.js"; import { LESSONS } from "../src/data/lessons.ts"; import { ENDGAMES } from "../src/data/endgames.ts"; import { CHARACTERS, PROF } from "../src/core/characters.ts"; import { CALIBRATION } from "../src/data/calibration.ts"; import { MEASURED } from "../src/data/measured.ts"; import { parseLine } from "../src/core/lesson-parse.ts"; import { prose } from "../src/core/notation.ts"; import { THEMES, CHAPTERS, PARTS } from "../src/data/tactics.ts"; import { NOTES } from "../src/data/opening-notes.ts"; import { ENDGAME_LESSONS } from "../src/data/endgame-lessons.ts"; import { OpeningBook } from "../src/core/openings.ts";
const json = (f) => JSON.parse(fs.readFileSync(new URL("../public/data/" + f, import.meta.url)));
test("cours : coups légaux, identifiants uniques, crochets convertis", () => {
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
  for (const L of LESSONS) for (const v of L.lines) { const s = parseLine(v.pgn); assert.ok(s.length >= 5, L.id + " " + v.name); for (const x of s) assert.ok(!/[[\]{}]/.test(prose(x.comment ?? "")), `${L.id} / ${v.name} : ${x.comment}`); }
});
test("les lignes principales des cours sont dans la base théorique", () => {
  const book = new OpeningBook(json("openings.json"));
  for (const L of LESSONS) for (const v of L.lines.filter((x) => !x.trap)) { const s = parseLine(v.pgn); for (const x of s.slice(0, 6)) assert.ok(book.isTheory(x.fen), `${L.id} / ${v.name} : ${x.san}`); }
});
test("problèmes : solution légale, longueur paire, thèmes connus", () => {
  const d = json("puzzles.json"); for (const t of d.themes) assert.ok(THEMES[t], t);
  for (const [id, fen, moves] of d.puzzles) { const c = new Chess(fen), u = moves.split(" "); assert.equal(u.length % 2, 0, id); for (const x of u) c.move({ from: x.slice(0, 2), to: x.slice(2, 4), promotion: x[4] }); }
});
test("finales : positions valides, trait au joueur", () => { for (const g of ENDGAMES) { const c = new Chess(g.fen); assert.equal(c.turn(), g.side, g.id); assert.ok(c.moves().length); } });
test("chaque personnage a un Elo mesuré, et la liste est croissante aux incertitudes près", () => {
  const e = CHARACTERS.map((c) => { assert.ok(CALIBRATION.elo[c.id], c.id); assert.ok(MEASURED[c.id], c.id); return CALIBRATION.elo[c.id]; });
  for (let i = 1; i < e.length; i++) assert.ok(e[i][0] >= e[i - 1][0] - Math.hypot(e[i][1], e[i - 1][1]), `${CHARACTERS[i - 1].id} ${e[i - 1]} > ${CHARACTERS[i].id} ${e[i]}`);
});

test("tactique : chapitres complets, exemple jouable et conforme au motif", () => {
  const d = json("puzzles.json"), by = new Map(d.puzzles.map((p) => [p[0], p])), ids = new Set(CHAPTERS.map((c) => c.id)); assert.equal(ids.size, CHAPTERS.length);
  for (const c of CHAPTERS) {
    assert.ok(PARTS.some((p) => p.id === c.part), c.id); for (const k of ["name", "def", "retenir", "note"]) assert.ok(c[k]?.length > 5, `${c.id} : ${k}`); for (const k of ["voir", "methode", "pieges"]) assert.ok(c[k]?.length >= 1, `${c.id} : ${k}`);
    const p = by.get(c.ex); assert.ok(p, `${c.id} : exemple ${c.ex} absent`); if (c.id !== "methode") { assert.ok(p[4].map((i) => d.themes[i]).includes(c.id), `${c.id} : l'exemple ne contient pas le motif`); assert.ok(d.puzzles.filter((x) => x[4].some((i) => d.themes[i] === c.id)).length >= 20, `${c.id} : trop peu d'exercices`); }
  }
});
test("chaque personnage a une gravure, un objectif de travail et une leçon existante", () => {
  const ok = (id) => id.startsWith("tactique-") ? CHAPTERS.some((c) => c.id === id.slice(9)) : id.startsWith("ouvertures-") ? LESSONS.some((l) => l.id === id.slice(11)) : id.startsWith("finales-") ? ENDGAMES.some((g) => g.id === id.slice(8)) : false;
  for (const c of [...CHARACTERS, PROF]) for (const f of [`${c.id}.webp`, `${c.id}-grand.webp`]) assert.ok(fs.existsSync(new URL("../public/vendor/tenniel/" + f, import.meta.url)), f);
  for (const c of CHARACTERS) { assert.ok(c.goal && c.bio && c.who, c.id); assert.ok(ok(c.see), `${c.id} : ${c.see}`); }
});
test("finales : chaque leçon a une démonstration légale, commentée, qui atteint l'objectif", () => {
  for (const g of ENDGAMES) {
    const L = ENDGAME_LESSONS[g.id]; assert.ok(L?.why && L.retenir && L.pieges.length, g.id); const s = parseLine(L.demo, g.fen), end = new Chess(s.at(-1).fen); assert.ok(s.filter((x) => x.comment).length >= 3, g.id);
    if (/mat\.\}$/.test(L.demo)) assert.ok(end.isCheckmate(), g.id + " : pas de mat"); if (/pat, partie nulle/.test(L.demo.split("{").at(-1)) || /pat, partie nulle/.test(s.at(-1).comment)) assert.ok(end.isStalemate(), g.id + " : pas de pat");
  }
});
test("ouvertures : chaque coup a une explication, et ce qu'elle affirme est vrai sur l'échiquier", () => {
  const T = { pion: "p", cavalier: "n", fou: "b", dame: "q", tour: "r", roi: "k" }, W = "(?:(?:le|la|les|celui|de|pion|cavalier|fou|dame|tour) )*", SQ = "[a-h][1-8]", L2 = `${W}${SQ}(?:(?: et|,) ${W}${SQ})?`; let n = 0;
  for (const L of LESSONS) for (const v of L.lines) for (const s of parseLine(v.pgn)) {
    if (s.comment) continue; const t = NOTES[s.fen.split(" ").slice(0, 4).join(" ")]; assert.ok(t, `${L.id} ${s.san} : pas d'explication`); n++;
    const c = new Chess(s.fen), b = new Chess(s.before), at = `${L.id} ${s.san} : ${t}`;
    for (const part of t.split(/(?<=[.:;])\s/)) {
      if (/aurait|pourra|quand|attaquerait|clouerait|permet |déjà sorti|futur/.test(part)) continue; const squares = (re) => [...part.matchAll(new RegExp(re, "g"))].flatMap((m) => m[0].match(/[a-h][1-8]/g));
      if (!/était|attaquait/.test(part)) for (const q of squares(`(?:[Aa]ttaque|[Vv]ise|en attaquant)(?: de nouveau| toujours)? ${L2}`)) assert.ok(c.attackers(q, s.color).length, `${at} (${q} non attaqué)`);
      for (const q of squares(`[Cc]ontrôle(?: de nouveau)? ${L2}`)) assert.ok(c.attackers(q, s.color).length, `${at} (${q} non contrôlé)`);
      if (!/était|protégeait|qui protège/.test(part)) for (const q of squares(`[Pp]rotège(?: encore| toujours)? ${L2}`)) assert.ok(c.attackers(q, s.color).length, `${at} (${q} non protégé)`);
      for (const [, p, q] of part.matchAll(/(pion|cavalier|fou|dame|tour|roi) (?:de )?([a-h][1-8])/g)) assert.ok(c.get(q)?.type === T[p] || b.get(q)?.type === T[p], `${at} (pas de ${p} en ${q})`);
    }
    if (/^Seul coup légal/.test(t)) assert.equal(b.moves().length, 1, at);
  }
  assert.ok(n >= 586);
});

test("chaque personnage a une catégorie de niveau, même avec un Elo négatif", async () => {
  const { band } = await import("../src/core/elo.ts");
  for (const c of CHARACTERS) assert.equal(typeof band(CALIBRATION.elo[c.id][0]), "string", c.id);
  assert.equal(band(-500), "Découverte"); assert.equal(band(9999), "Élite mondiale");
});

test("vieux livres : coups légaux, source connue, bulles courtes, répliques converties", async () => {
  const { CLASSICS, SHELVES, BOOKS, MAXIMS } = await import("../src/data/classics.ts");
  assert.equal(new Set(CLASSICS.map((c) => c.id)).size, CLASSICS.length); assert.ok(CLASSICS.length >= 30);
  for (const c of CLASSICS) {
    assert.ok(SHELVES.some((s) => s.id === c.part), c.id); assert.ok(BOOKS[c.src[0]], c.id); assert.ok(c.src[1] && c.keep && c.intro.length, c.id);
    const g = new Chess(c.fen ?? undefined); for (const s of (c.pre ?? "").split(" ").filter(Boolean)) g.move(s);
    const steps = parseLine(c.pgn, g.fen()); assert.ok(steps.some((s) => s.color === c.side), c.id); assert.equal(steps.at(-1).color === c.side || steps.length > 1, true);
    for (const t of [...c.intro, c.keep, ...steps.map((s) => s.comment)]) { assert.ok(!/[[\]{}]/.test(prose(t)), `${c.id} : ${t}`); for (const b of t.split("|")) assert.ok(b.length <= 175, `${c.id} : bulle trop longue, ${b}`); }
  }
  for (const [t, b] of MAXIMS) assert.ok(t.length < 180 && BOOKS[b], t);
});
test("chaque personnage a une voix et toutes ses répliques ; le Lapin présente chaque menu", async () => {
  const { LINES } = await import("../src/data/lines.ts"), { VOICES } = await import("../src/core/voices.ts"), { RABBIT } = await import("../src/data/rabbit.ts"), { CATERPILLAR } = await import("../src/core/characters.ts");
  for (const c of [...CHARACTERS, PROF, CATERPILLAR]) assert.ok(VOICES[c.id], `voix de ${c.id}`);
  for (const c of CHARACTERS) { const l = LINES[c.id]; assert.ok(l, c.id); for (const k of ["hello", "wow", "oops", "win", "lose", "draw"]) assert.ok(l[k]?.length > 3, `${c.id} : ${k}`); for (const k of ["good", "bad"]) assert.equal(l[k].length, 2, c.id); }
  for (const [k, r] of Object.entries(RABBIT)) assert.ok(r.name && r.react.length >= 2 && r.first.length > 20, k);
});
test("exemples de tactique : identiques au fichier des problèmes", async () => {
  const { EXAMPLES } = await import("../src/data/examples.ts"), by = new Map(json("puzzles.json").puzzles.map((p) => [p[0], p]));
  for (const c of CHAPTERS) assert.deepEqual(EXAMPLES[c.id], [by.get(c.ex)[1], by.get(c.ex)[2]], `${c.id} : relancer tools/build-examples.mjs`);
});
