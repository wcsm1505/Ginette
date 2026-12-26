// Contrôles des données : chaque coup enseigné, chaque problème et chaque finale doit être jouable.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { Chess } from "../vendor/chess.js"; import { LESSONS } from "../data/lessons.js"; import { ENDGAMES } from "../data/endgames.js"; import { CHARACTERS } from "../js/core/characters.js"; import { CALIBRATION } from "../data/calibration.js"; import { MEASURED } from "../data/measured.js"; import { parseLine } from "../js/core/lesson-parse.js"; import { prose } from "../js/core/notation.js"; import { THEMES } from "../data/themes.js"; import { OpeningBook } from "../js/core/openings.js";
const json = (f) => JSON.parse(fs.readFileSync(new URL("../data/" + f, import.meta.url)));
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

test("couleurs d'ambiance : texte noir sur l'aplat clair et blanc sur le bandeau foncé, contraste d'au moins 4,5", async () => {
  const fs = await import("node:fs"), src = fs.readFileSync(new URL("../js/ui/tint.js", import.meta.url), "utf8"), bg = fs.readFileSync(new URL("../js/ui/avatars.js", import.meta.url), "utf8").match(/const BG = (\{.*?\});/)[1];
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0), ct = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const tints = [...src.matchAll(/(\w+): \{ hue: "(#\w{6})", deep: "(#\w{6})" \}/g)]; assert.equal(tints.length, 11);
  for (const [, n, hue, deep] of tints) { assert.ok(ct(hue, "#13191b") >= 4.5, `${n} clair ${ct(hue, "#13191b")}`); assert.ok(ct(deep, "#ffffff") >= 4.5, `${n} foncé ${ct(deep, "#ffffff")}`); assert.ok(bg.includes(`${n}: "${hue}"`), `${n} : portrait et aplat de couleurs différentes`); }
});

test("chaque personnage a une catégorie de niveau, même avec un Elo négatif", async () => {
  const { band } = await import("../js/core/elo.js");
  for (const c of CHARACTERS) assert.equal(typeof band(CALIBRATION.elo[c.id][0]), "string", c.id);
  assert.equal(band(-500), "Découverte"); assert.equal(band(9999), "Élite mondiale");
});
