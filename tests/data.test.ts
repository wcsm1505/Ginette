// Contrôles des données : chaque coup enseigné, chaque problème et chaque finale doit être jouable, et chaque affirmation vraie.
import fs from "node:fs";
import { describe, expect, test } from "vitest";
import { Chess } from "chess.js";
import { CATERPILLAR, CHARACTERS, PROF } from "../src/core/characters.ts";
import { band } from "../src/core/elo.ts";
import { parseLine } from "../src/core/lesson-parse.ts";
import { eloError, eloOf } from "../src/core/levels.ts";
import { prose } from "../src/core/notation.ts";
import { OpeningBook } from "../src/core/openings.ts";
import { parseUci } from "../src/core/uci.ts";
import { VOICES } from "../src/core/voices.ts";
import { BOOKS, CLASSICS, MAXIMS, SHELVES } from "../src/data/classics.ts";
import { ENDGAME_LESSONS } from "../src/data/endgame-lessons.ts";
import { ENDGAMES } from "../src/data/endgames.ts";
import { EXAMPLES } from "../src/data/examples.ts";
import { LESSONS } from "../src/data/lessons.ts";
import { LINES } from "../src/data/lines.ts";
import { MEASURED } from "../src/data/measured.ts";
import { NOTES } from "../src/data/opening-notes.ts";
import { RABBIT } from "../src/data/rabbit.ts";
import { CHAPTERS, PARTS } from "../src/data/tactics.ts";
import type { PieceSymbol, Square } from "../src/types.ts";
import { HOME, iconOf, RECORDS, SECTIONS } from "../src/ui/sections.ts";

interface PuzzleFile { themes: string[]; puzzles: [id: string, fen: string, moves: string, elo: number, themes: number[]][] }
const file = (path: string): URL => new URL("../public/" + path, import.meta.url);
const json = <T>(name: string): T => JSON.parse(fs.readFileSync(file("data/" + name), "utf8")) as T;
const { themes, puzzles } = json<PuzzleFile>("puzzles.json");
/** Crochets ou accolades restés dans un texte affiché. */
const MARKUP = /[[\]{}]/;
const lines = LESSONS.flatMap((lesson) => lesson.lines.map((line) => ({ lesson, line, name: `${lesson.id} / ${line.name}`, steps: parseLine(line.pgn) })));

describe("ouvertures", () => {
  test("coups légaux, identifiants uniques, crochets convertis", () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const { name, steps } of lines) {
      expect(steps.length, name).toBeGreaterThanOrEqual(5);
      for (const s of steps) expect(prose(s.comment ?? ""), name).not.toMatch(MARKUP);
    }
  });
  test("les lignes principales sont dans la base théorique", () => {
    const book = new OpeningBook(json("openings.json"));
    for (const { line, name, steps } of lines) {
      if (line.trap) continue;
      for (const s of steps.slice(0, 6)) expect(book.isTheory(s.fen), `${name} : ${s.san}`).toBe(true);
    }
  });
  test("chaque coup a une explication, et ce qu'elle affirme est vrai sur l'échiquier", () => {
    const TYPE: Record<string, PieceSymbol> = { pion: "p", cavalier: "n", fou: "b", dame: "q", tour: "r", roi: "k" };
    const words = "(?:(?:le|la|les|celui|de|pion|cavalier|fou|dame|tour) )*", square = "[a-h][1-8]", targets = `${words}${square}(?:(?: et|,) ${words}${square})?`;
    let checked = 0;
    for (const { name, steps } of lines) for (const s of steps) {
      if (s.comment) continue;
      const note = NOTES[s.fen.split(" ").slice(0, 4).join(" ")], at = `${name} ${s.san} : ${note}`, now = new Chess(s.fen), before = new Chess(s.before);
      expect(note, at).toBeTruthy();
      checked++;
      for (const part of note.split(/(?<=[.:;])\s/)) {
        // Ce qui est hypothétique ou à venir ne se vérifie pas sur la position.
        if (/aurait|pourra|quand|attaquerait|clouerait|permet |déjà sorti|futur/.test(part)) continue;
        const attacked = (pattern: string): void => {
          for (const [match] of part.matchAll(new RegExp(pattern + targets, "g"))) {
            for (const q of match.match(/[a-h][1-8]/g) ?? []) expect(now.attackers(q as Square, s.color).length, `${at} (${q})`).toBeGreaterThan(0);
          }
        };
        if (!/était|attaquait/.test(part)) attacked("(?:[Aa]ttaque|[Vv]ise|en attaquant)(?: de nouveau| toujours)? ");
        attacked("[Cc]ontrôle(?: de nouveau)? ");
        if (!/était|protégeait|qui protège/.test(part)) attacked("[Pp]rotège(?: encore| toujours)? ");
        for (const [, piece, q] of part.matchAll(/(pion|cavalier|fou|dame|tour|roi) (?:de )?([a-h][1-8])/g)) {
          expect([now, before].some((c) => c.get(q as Square)?.type === TYPE[piece]), `${at} (${piece} ${q})`).toBe(true);
        }
      }
      if (note.startsWith("Seul coup légal")) expect(before.moves(), at).toHaveLength(1);
    }
    expect(checked).toBeGreaterThanOrEqual(586);
  });
});

describe("tactique", () => {
  test("problèmes : solution légale, nombre pair de coups, thèmes enseignés", () => {
    const known = new Set(CHAPTERS.map((c) => c.id));
    for (const theme of themes) expect(known, theme).toContain(theme);
    for (const [id, fen, moves] of puzzles) {
      const chess = new Chess(fen), list = moves.split(" ");
      if (list.length % 2) expect.fail(id);
      for (const uci of list) chess.move(parseUci(uci));
    }
  });
  test("chapitres complets, avec un exemple conforme et assez d'exercices", () => {
    const byId = new Map(puzzles.map((p) => [p[0], p]));
    expect(new Set(CHAPTERS.map((c) => c.id)).size).toBe(CHAPTERS.length);
    for (const c of CHAPTERS) {
      expect(PARTS.map((p) => p.id)).toContain(c.part);
      for (const text of [c.name, c.def, c.retenir, c.note]) expect(text.length, c.id).toBeGreaterThan(5);
      for (const list of [c.voir, c.methode, c.pieges]) expect(list.length, c.id).toBeGreaterThan(0);
      const example = byId.get(c.ex)!;
      expect(EXAMPLES[c.id], `${c.id} : relancer tools/build-examples.mjs`).toEqual([example[1], example[2]]);
      if (c.id === "methode") continue;
      expect(example[4].map((i) => themes[i]), c.id).toContain(c.id);
      expect(puzzles.filter((p) => p[4].some((i) => themes[i] === c.id)).length, c.id).toBeGreaterThanOrEqual(20);
    }
  });
});

describe("finales", () => {
  test("positions valides, trait au joueur", () => {
    for (const g of ENDGAMES) {
      const chess = new Chess(g.fen);
      expect(chess.turn(), g.id).toBe(g.side);
      expect(chess.moves().length, g.id).toBeGreaterThan(0);
    }
  });
  test("chaque démonstration est légale, commentée et atteint l'objectif annoncé", () => {
    for (const g of ENDGAMES) {
      const { why, retenir, pieges, demo } = ENDGAME_LESSONS[g.id], steps = parseLine(demo, g.fen), last = steps[steps.length - 1], end = new Chess(last.fen);
      expect(why && retenir && pieges.length, g.id).toBeTruthy();
      expect(steps.filter((s) => s.comment).length, g.id).toBeGreaterThanOrEqual(3);
      if (/mat\.\}$/.test(demo)) expect(end.isCheckmate(), g.id).toBe(true);
      if (/pat, partie nulle/.test(last.comment)) expect(end.isStalemate(), g.id).toBe(true);
    }
  });
});

test("vieux livres : coups légaux, source connue, bulles courtes", () => {
  expect(new Set(CLASSICS.map((c) => c.id)).size).toBe(CLASSICS.length);
  expect(CLASSICS.length).toBeGreaterThanOrEqual(30);
  for (const c of CLASSICS) {
    const chess = new Chess(c.fen ?? undefined);
    for (const move of (c.pre ?? "").split(" ").filter(Boolean)) chess.move(move);
    const steps = parseLine(c.pgn, chess.fen());
    expect(SHELVES.map((s) => s.id)).toContain(c.part);
    expect(BOOKS[c.src[0]] && c.src[1] && c.keep && c.intro.length, c.id).toBeTruthy();
    expect(steps.some((s) => s.color === c.side), c.id).toBe(true);
    for (const text of [...c.intro, c.keep, ...steps.map((s) => s.comment)]) {
      expect(prose(text), c.id).not.toMatch(MARKUP);
      for (const bubble of text.split("|")) expect(bubble.length, `${c.id} : ${bubble}`).toBeLessThanOrEqual(175);
    }
  }
  for (const [text, book] of MAXIMS) {
    expect(text.length).toBeLessThan(180);
    expect(BOOKS[book], text).toBeTruthy();
  }
});

describe("personnages", () => {
  test("Elo mesuré, croissant aux incertitudes près, et catégorie connue", () => {
    for (const [i, { id }] of CHARACTERS.entries()) {
      expect(MEASURED[id], id).toBeTruthy();
      expect(band(eloOf(id)), id).toBeTruthy();
      if (!i) continue;
      const previous = CHARACTERS[i - 1].id;
      expect(eloOf(id), `${previous} puis ${id}`).toBeGreaterThanOrEqual(eloOf(previous) - Math.hypot(eloError(id) ?? 0, eloError(previous) ?? 0));
    }
  });
  test("gravures, objectif de travail et leçon existante", () => {
    const pages = new Set([...CHAPTERS.map((c) => "tactique-" + c.id), ...LESSONS.map((l) => "ouvertures-" + l.id), ...ENDGAMES.map((g) => "finales-" + g.id)]);
    for (const id of [...CHARACTERS, PROF, CATERPILLAR].map((c) => c.id).concat("lapin-heraut")) expect(fs.existsSync(file(`vendor/tenniel/${id}.webp`)), id).toBe(true);
    for (const name of ["jouer", "tactique", "ouvertures", "finales", "livres"]) expect(fs.existsSync(file(`vendor/objets/${name}.webp`)), name).toBe(true);
    for (const c of CHARACTERS) {
      expect(c.goal && c.bio && c.who, c.id).toBeTruthy();
      expect(pages, c.id).toContain(c.see);
    }
  });
  test("une voix et toutes leurs répliques", () => {
    for (const { id } of [...CHARACTERS, PROF, CATERPILLAR]) expect(VOICES[id], id).toBeTruthy();
    for (const { id } of CHARACTERS) {
      const l = LINES[id];
      for (const text of [l.hello, l.wow, l.oops, l.win, l.lose, l.draw]) expect(text.length, id).toBeGreaterThan(3);
      expect([l.good.length, l.bad.length], id).toEqual([2, 2]);
    }
  });
  test("le Lapin présente chaque section", () => {
    for (const [id, { name, react, first }] of Object.entries(RABBIT)) {
      expect(name, id).toBeTruthy();
      expect(react.length, id).toBeGreaterThanOrEqual(2);
      expect(first.length, id).toBeGreaterThan(20);
    }
  });
});

describe("icônes", () => {
  test("donne à chaque page l'icône de son entrée de menu", () => {
    for (const { page, icon, sub = [] } of [HOME, ...SECTIONS, ...RECORDS]) {
      expect(iconOf(page), page).toBe(icon);
      for (const { to, icon: own, label } of sub) if (to.includes("-")) expect(iconOf(to), label).toBe(own);
    }
    expect(iconOf("finales-dame-exercice")).toBe("queen");
    expect(iconOf("livres-developper")).toBe("books");
  });
});
