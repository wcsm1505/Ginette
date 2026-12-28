import { expect, test } from "vitest";
import { canMate, Clock, controlById, CONTROLS, formatClock } from "../src/core/clock.ts";

const blitz = controlById("3+2");

test("cadences : identifiants uniques et catégories usuelles", () => {
  expect(new Set(CONTROLS.map((c) => c.id)).size).toBe(CONTROLS.length);
  expect(blitz).toMatchObject({ pace: "Blitz", base: 180, inc: 2 });
  expect(controlById("1+0").pace).toBe("Bullet");
  expect(controlById("10+0").pace).toBe("Rapide");
  expect(controlById("inconnue").id).toBe("libre");
});

test("seul le camp au trait perd du temps, puis reçoit son incrément", () => {
  const c = new Clock(blitz);
  c.start("w", 1000);
  expect(c.remaining("w", 11_000)).toBe(170_000);
  expect(c.remaining("b", 11_000)).toBe(180_000);
  c.press("w", 11_000);
  expect(c.turn).toBe("b");
  expect(c.remaining("w", 60_000)).toBe(172_000);
  expect(c.remaining("b", 16_000)).toBe(175_000);
});

test("chute au temps : le camp au trait tombe, l'affichage ne passe pas sous zéro", () => {
  const c = new Clock(controlById("1+0"));
  c.start("b", 0);
  expect(c.flagged(59_999)).toBeNull();
  expect(c.flagged(60_000)).toBe("b");
  expect(c.remaining("b", 90_000)).toBe(0);
  c.stop(90_000);
  expect(c.flagged(99_000)).toBeNull();
});

test("la pause arrête le décompte", () => {
  const c = new Clock(blitz);
  c.start("w", 0); c.stop(5000);
  expect(c.remaining("w", 500_000)).toBe(175_000);
  c.start("w", 500_000);
  expect(c.remaining("w", 501_000)).toBe(174_000);
});

test("reprendre un coup rend le temps d'avant ce coup, même après rechargement", () => {
  const c = new Clock(blitz);
  c.start("w", 0); c.press("w", 10_000); c.press("b", 30_000); c.press("w", 31_000);
  const again = new Clock(blitz, c.save());
  expect(again.remaining("w", 0)).toBe(c.remaining("w", 31_000));
  again.takeBack(2);
  expect([again.remaining("w", 0), again.remaining("b", 0), again.turn]).toEqual([172_000, 180_000, null]);
  again.takeBack(10);
  expect(again.remaining("w", 0)).toBe(180_000);
});

test("affichage du temps", () => {
  expect(formatClock(180_000)).toBe("3:00");
  expect(formatClock(545_000)).toBe("9:05");
  expect(formatClock(3_727_000)).toBe("1:02:07");
  expect(formatClock(19_900)).toBe("0:19,9");
  expect(formatClock(1)).toBe("0:00,1");
  expect(formatClock(0)).toBe("0:00,0");
});

test("matériel suffisant pour mater", () => {
  const fen = (board: string) => `${board} w - - 0 1`;
  expect(canMate(fen("4k3/8/8/8/8/8/8/4K3"), "w")).toBe(false);
  expect(canMate(fen("4k3/8/8/8/8/8/8/4KN2"), "w")).toBe(false);
  expect(canMate(fen("4kb2/8/8/8/8/8/8/4K3"), "b")).toBe(false);
  expect(canMate(fen("4k3/8/8/8/8/8/4P3/4K3"), "w")).toBe(true);
  expect(canMate(fen("4k3/8/8/8/8/8/8/4KBN1"), "w")).toBe(true);
  expect(canMate(fen("4k3/8/8/8/8/8/8/4KR2"), "b")).toBe(false);
});
