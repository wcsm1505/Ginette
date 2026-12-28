import { expect, test } from "vitest";
import { pgnDate, pgnResult, readAll, readPgn, scoreOf, splitPgn, writePgn } from "../src/core/pgn.ts";

const moves = "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7".split(" ");
const tags = { Event: "Partie contre Le Dodo", Site: "Ginette", White: "Moi", Black: 'Le "Dodo"', Result: "1-0", TimeControl: "180+2" };

test("écriture puis lecture : balises, coups et temps identiques", () => {
  const clocks = moves.map((_, i) => 180_000 - i * 1700);
  const text = writePgn({ tags, moves, clocks }), game = readPgn(text);
  expect(game.moves).toEqual(moves);
  expect(game.clocks).toEqual(clocks);
  expect(game.tags).toMatchObject({ Event: tags.Event, White: "Moi", Black: "Le 'Dodo'", Result: "1-0", TimeControl: "180+2" });
  expect(Math.max(...text.split("\n").map((l) => l.length))).toBeLessThan(80);
  expect(text.split("\n").slice(0, 7).map((l) => l.slice(1).split(" ")[0])).toEqual(["Event", "Site", "Date", "Round", "White", "Black", "Result"]);
});

test("position de départ avec trait aux Noirs", () => {
  const start = "4k3/4p3/8/8/8/8/4P3/4K3 b - - 0 12", text = writePgn({ tags: {}, moves: ["e5", "e4", "Ke7"], start });
  expect(text).toContain("12... e5 13. e4 Ke7 *");
  expect(readPgn(text)).toMatchObject({ start, moves: ["e5", "e4", "Ke7"] });
});

test("PGN d'un autre site : variantes, annotations et commentaires", () => {
  const game = readPgn('[Event "Live"]\n[Result "0-1"]\n\n1. e4 {[%clk 0:02:59.9]} 1... e5 $1 {bien} (1... c5 2. Nf3) 2. Qh5?! Nc6 3. Bc4 Nf6?? 4. Qxf7# 0-1');
  expect(game.moves).toEqual(["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"]);
  expect(game.clocks[0]).toBe(179_900);
  expect(game.clocks[1]).toBeNull();
});

test("fichier de plusieurs parties, dont une illisible", () => {
  const one = writePgn({ tags, moves }), bad = '[Event "x"]\n\n1. e4 e5 2. Ke4 *\n';
  const file = [one, bad, one].join("\n").replace(/\n/g, "\r\n");
  expect(splitPgn(file)).toHaveLength(3);
  const { games, errors } = readAll(file);
  expect([games.length, errors]).toEqual([2, 1]);
  expect(readAll("1. d4 d5 2. c4").games[0].moves).toEqual(["d4", "d5", "c4"]);
});

test("guillemets échappés d'un autre logiciel", () => {
  expect(readPgn('[Event "Le \\"grand\\" tournoi"]\n\n1. e4 *').tags.Event).toBe("Le 'grand' tournoi");
});

test("résultats et dates", () => {
  for (const color of ["w", "b"] as const) for (const s of [0, 0.5, 1]) expect(scoreOf(pgnResult(s, color), color)).toBe(s);
  expect(pgnResult(undefined, "w")).toBe("*");
  expect(scoreOf("*", "w")).toBeUndefined();
  expect(pgnDate(new Date(2026, 11, 3).getTime())).toBe("2026.12.03");
});
