import { expect, test } from "vitest";
import { contentOf, exportAll, fromImport, migrateGames, timeControlTag, toRecord } from "../src/core/archive.ts";
import { readAll, readPgn } from "../src/core/pgn.ts";

const names: Record<string, string> = { karim: "Le Dodo" }, elos: Record<string, number> = { karim: 840 };
const moves = ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"];
const migrate = (g: Parameters<typeof migrateGames>[0]) => migrateGames(g, (id) => names[id], (id) => elos[id]);

test("partie contre un personnage : le PGN contient noms, Elo, cadence, temps et résultat", () => {
  const g = toRecord({ id: "a", date: Date.UTC(2026, 11, 28, 12), opp: "karim", color: "w", res: 1, why: "Échec et mat", moves, clocks: moves.map(() => 60_000), white: "Toi", black: "Le Dodo", whiteElo: 800, blackElo: 840, control: "3+2" });
  const p = contentOf(g);
  expect(p.moves).toEqual(moves);
  expect(p.clocks[0]).toBe(60_000);
  expect(p.tags).toMatchObject({ White: "Toi", Black: "Le Dodo", WhiteElo: "800", BlackElo: "840", Result: "1-0", TimeControl: "180+2", Termination: "Échec et mat", Date: "2026.12.28" });
  expect(contentOf(g)).toBe(p);
  expect("moves" in g).toBe(false);
});

test("cadence au format PGN", () => {
  expect(["3+2", "10+0", "libre", undefined].map(timeControlTag)).toEqual(["180+2", "600", "-", "-"]);
});

test("les parties de la première version gardent coups, verdicts, précision et résultat", () => {
  const old = { id: "b", date: 1, opp: "karim", color: "b" as const, res: 0, why: "Échec et mat", moves, elo: [800, 790] as [number, number], k: moves.map(() => "best" as const), l: moves.map(() => 0), acc: [98, 41] as [number, number] };
  const [g] = migrate([old]);
  expect(contentOf(g).moves).toEqual(moves);
  expect(g).toMatchObject({ id: "b", opp: "karim", color: "b", res: 0, elo: [800, 790], acc: [98, 41], k: old.k, l: old.l });
  expect(contentOf(g).tags).toMatchObject({ White: "Le Dodo", Black: "Toi", WhiteElo: "840", BlackElo: "800", Result: "1-0" });
  expect(migrate([g])[0]).toBe(g);
});

test("ancienne partie importée, avec ou sans camp", () => {
  const [seen, mine] = migrate([
    { id: "c", date: 1, opp: "x", moves, white: "Anna", black: "Bob", why: "Partie importée" },
    { id: "d", date: 1, opp: "x", color: "b", res: 0, moves, white: "Anna", black: "Bob" },
  ]);
  expect(seen).toMatchObject({ opp: null, color: null });
  expect(contentOf(seen).tags).toMatchObject({ White: "Anna", Black: "Bob", Result: "*" });
  expect(contentOf(mine).tags.Result).toBe("1-0");
});

test("import puis export de plusieurs parties", () => {
  const src = readPgn('[White "Anna"]\n[Black "Bob"]\n[Result "0-1"]\n[ECO "C20"]\n\n1. e4 e5 2. Ke2 Nf6 0-1');
  const g = fromImport(src, "w", "e", 5);
  expect(g).toMatchObject({ res: 0, opp: null, color: "w" });
  const file = readAll(exportAll([g, g, g]));
  expect([file.games.length, file.errors]).toEqual([3, 0]);
  expect(file.games[2]).toMatchObject({ moves: ["e4", "e5", "Ke2", "Nf6"], tags: { White: "Anna", ECO: "C20", Result: "0-1" } });
});
