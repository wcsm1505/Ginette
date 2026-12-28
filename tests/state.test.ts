import { describe, expect, test } from "vitest";
import { Chess } from "chess.js";
import { freshState, isSave, readState } from "../src/core/state.ts";
import { contentOf } from "../src/core/archive.ts";
import { acceptsDraw, boardOutcome, timeOutcome } from "../src/core/outcome.ts";
import { thinkTime } from "../src/core/pacing.ts";
import { controlById, UNLIMITED } from "../src/core/clock.ts";
import { LADDER, LEVEL_GROUPS, suggestedFor } from "../src/core/levels.ts";

/** Sauvegarde telle que l'écrivait la première version. */
const legacy = {
  elo: 1180, eloGames: 7, eloLog: [[1, 1100], [2, 1180]], setup: true, puzzleElo: 1240, puzzleCount: 31, puzzleOk: 22, puzzleSeen: ["abc"],
  themes: { fork: [8, 10] },
  settings: { sound: false, voices: true, haptics: true, live: true, opponentBadges: false, evalBar: true, pause: false, french: true, level: "deep" },
  games: [{ id: "g1", date: 1766000000000, opp: "karim", color: "b", res: 1, why: "Échec et mat", moves: ["f3", "e5", "g4", "Qh4#"], elo: [1100, 1180], k: ["good", "best", "blunder", "best"], l: [1, 0, 40, 0], acc: [40, 100] }],
  mistakes: [{ fen: "x", best: "e2e4", san: "e4", played: "f3", kind: "mistake", text: ["…"], line: "", gid: "g1", ply: 0, box: 1, due: 5 }],
  lines: { "italienne:0": { box: 2, due: 9, seen: 3, fails: 0 } }, endgames: { kq: 2 }, classics: { c1: [1, 1] }, seen: { jouer: 1 }, versus: { karim: [1, 0, 0] },
  current: { opp: "lucie", color: "w", moves: ["e4", "e5"], helped: false, live: true, at: 3 }, days: { "2026-12-27": { puzzles: 4 } }, lastOpponent: "lucie", lastColor: "r",
};

describe("lecture d'une sauvegarde", () => {
  test("la première version est reprise sans perte", () => {
    const s = readState(structuredClone(legacy));
    for (const key of ["elo", "eloGames", "eloLog", "setup", "puzzleElo", "puzzleCount", "puzzleOk", "puzzleSeen", "themes", "mistakes", "lines", "endgames", "classics", "seen", "versus", "days"] as const) {
      expect(s[key]).toEqual(legacy[key]);
    }
    expect(s.settings).toMatchObject({ sound: false, opponentBadges: false, level: "deep" });
    expect(s.choice).toEqual({ opp: "lucie", color: "r", mode: "amical", control: "libre" });
    expect(s.current).toMatchObject({ opp: "lucie", moves: ["e4", "e5"], mode: "amical", control: "libre" });
    expect(contentOf(s.games[0]).moves).toEqual(legacy.games[0].moves);
    expect(s.games[0]).toMatchObject({ id: "g1", color: "b", res: 1, k: legacy.games[0].k, acc: [40, 100] });
  });
  test("une sauvegarde actuelle se relit à l'identique", () => {
    const s = readState(structuredClone(legacy));
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  test("un contenu illisible donne l'état de départ", () => {
    for (const raw of [null, "x", 3, [], { elo: "beaucoup", games: {} }]) expect(readState(raw)).toEqual(freshState());
    expect(isSave(legacy)).toBe(true);
    expect(isSave({ elo: "x" })).toBe(false);
  });
  test("une partie en cours contre un personnage inconnu est abandonnée", () => {
    expect(readState({ ...legacy, current: { ...legacy.current, opp: "inconnu" } }).current).toBeNull();
  });
});

describe("fin de partie", () => {
  const after = (...sans: string[]): Chess => { const c = new Chess(); for (const s of sans) c.move(s); return c; };
  test("mat, pat, matériel et partie en cours", () => {
    const mate = after("f3", "e5", "g4", "Qh4#");
    expect(boardOutcome(mate, "b")).toEqual({ score: 1, why: "Échec et mat" });
    expect(boardOutcome(mate, "w")?.score).toBe(0);
    expect(boardOutcome(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"), "w")).toEqual({ score: 0.5, why: "Pat" });
    expect(boardOutcome(new Chess("7k/8/6K1/8/8/8/8/8 b - - 0 1"), "w")?.why).toBe("Matériel insuffisant");
    expect(boardOutcome(after("e4"), "w")).toBeNull();
  });
  test("répétition et cinquante coups", () => {
    expect(boardOutcome(after("Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"), "w")?.why).toBe("Triple répétition");
    expect(boardOutcome(new Chess("7k/8/6K1/8/8/8/8/R7 b - - 100 90"), "w")?.why).toBe("Règle des cinquante coups");
  });
  test("chute au temps", () => {
    const full = new Chess().fen();
    expect(timeOutcome(full, "w", "w")).toEqual({ score: 0, why: "Temps écoulé" });
    expect(timeOutcome(full, "b", "w").score).toBe(1);
    expect(timeOutcome("7k/8/6K1/8/8/8/8/R7 w - - 0 1", "w", "w").score).toBe(0.5);
  });
  test("proposition de nulle", () => {
    expect(acceptsDraw({ cp: 0 }, 30)).toBe(true);
    expect(acceptsDraw({ cp: 0 }, 10)).toBe(false);
    expect(acceptsDraw({ cp: 150 }, 30)).toBe(false);
    expect(acceptsDraw({ mate: -3 }, 30)).toBe(true);
    expect(acceptsDraw({ mate: 3 }, 30)).toBe(false);
  });
});

test("un personnage ne perd pas au temps par sa seule lenteur", () => {
  for (const id of ["1+0", "1+1", "3+2", "10+0", "30+0"]) {
    const control = controlById(id);
    let left = control.base * 1000;
    for (let move = 0; move < 80; move++) left += control.inc * 1000 - thinkTime(control, left, 1);
    expect(left).toBeGreaterThan(0);
  }
  expect(thinkTime(UNLIMITED, 0, 1)).toBeLessThanOrEqual(1000);
});

test("chaque personnage est dans une seule catégorie, par niveau croissant", () => {
  expect(LEVEL_GROUPS.flatMap((g) => g.characters)).toEqual(LADDER);
  expect(suggestedFor(800).id).toBe("karim");
  expect(suggestedFor(100).id).toBe("leo");
});
