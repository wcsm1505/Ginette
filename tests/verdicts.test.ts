// Verdicts rendus sur des positions connues, avec le vrai Stockfish.
import { afterAll, describe, expect, test } from "vitest";
import { Chess } from "chess.js";
import { Engine } from "../tools/uci.mjs";
import { judge, type JudgeInput } from "../src/core/judge.ts";
import type { Verdict } from "../src/types.ts";

const engine = new Engine(32);
afterAll(() => engine.quit());

function after(moves: string): string {
  const chess = new Chess();
  for (const move of moves.split(" ")) chess.move(move);
  return chess.fen();
}
async function verdict(fen: string, move: string, extra: Partial<JudgeInput> = {}): Promise<Verdict> {
  const chess = new Chess(fen), before = await engine.analyse(fen, "depth 14", 3);
  chess.move(move);
  const reply = chess.isGameOver() ? [] : await engine.analyse(chess.fen(), "depth 14", 1);
  return judge({ fenBefore: fen, san: move, before, after: reply, inBook: false, ...extra });
}

describe("gaffes", () => {
  test("laisser la dame en prise", async () => {
    const v = await verdict(after("e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5"), "Qxd5");
    expect(v.kind).toBe("blunder");
    expect(v.best).toBeTruthy();
    expect(v.text.join(" ")).toMatch(/gagnent \d+ points/);
  });
  test("permettre le mat du berger", async () => {
    const v = await verdict(after("e4 e5 Bc4 Nc6 Qh5"), "Nf6");
    expect(v.kind).toBe("blunder");
    expect(v.text.join(" ")).toMatch(/mat en 1/);
  });
});

describe("coups brillants", () => {
  test("mat de Légal : Cxe5 offre la dame", async () => {
    expect((await verdict(after("e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6"), "Nxe5")).kind).toBe("brilliant");
  });
  test("sacrifice de dame et mat à l'étouffée", async () => {
    expect((await verdict("5r1k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1", "Qg8+")).kind).toBe("brilliant");
  });
  test("une simple prise de pièce n'est ni brillante ni « très bonne »", async () => {
    expect((await verdict("4k3/pppp1ppp/8/4n3/8/5N2/PPPP1PPP/4K3 w - - 0 1", "Nxe5")).kind).toBe("best");
  });
});

test("mat en un : meilleur coup ; occasion non saisie signalée", async () => {
  const fen = after("e4 e5 Bc4 Nc6 Qh5 Nf6");
  expect(["best", "great"]).toContain((await verdict(fen, "Qxf7#")).kind);
  const missed = await verdict(fen, "Qd1", { prevLoss: 60 });
  expect(["miss", "mistake", "blunder"]).toContain(missed.kind);
  expect(missed.text.join(" ")).toMatch(/mat immédiatement/);
});
test("coup théorique et coup forcé", async () => {
  expect((await verdict(after("e4 e5"), "Nf3", { inBook: true })).kind).toBe("book");
  expect((await verdict("7k/8/8/8/8/8/6q1/7K w - - 0 1", "Kxg2")).kind).toBe("forced");
});
