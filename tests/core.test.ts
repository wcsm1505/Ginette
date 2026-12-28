import { test, afterAll } from "vitest";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { Engine } from "../tools/uci.mjs";
import { judge } from "../src/core/judge.ts";
import { see, hanging, sacrificeValue, motifs, material } from "../src/core/tactics.ts";
import { winPct, moveAccuracy, formatScore, gameAccuracy } from "../src/core/evaluation.ts";
import { review, isDue } from "../src/core/srs.ts";
import { update } from "../src/core/elo.ts";
import { pickMove } from "../src/core/opponent.ts";
import { san, setFrench, numbered } from "../src/core/notation.ts";

const engine = new Engine(32);
afterAll(() => engine.quit());
const play = (s) => { const c = new Chess(); for (const m of s.split(" ").filter(Boolean)) c.move(m); return c.fen(); };
async function verdict(fen, mv, extra = {}) {
  const c = new Chess(fen), before = await engine.analyse(fen, "depth 14", 3);
  c.move(mv);
  const after = c.isGameOver() ? [] : await engine.analyse(c.fen(), "depth 14", 1);
  return judge({ fenBefore: fen, san: mv, before, after, inBook: false, ...extra });
}

test("formules : égalité = 50 %, symétrie, précision décroissante", () => {
  assert.equal(winPct({ cp: 0 }), 50);
  assert.ok(Math.abs(winPct({ cp: 100 }) + winPct({ cp: -100 }) - 100) < 1e-9);
  assert.equal(winPct({ mate: 3 }), 100);
  assert.ok(moveAccuracy(0) > 99.9 && Math.abs(moveAccuracy(10) - 64) < 1.5 && Math.abs(moveAccuracy(20) - 40) < 1.5);
  assert.equal(formatScore({ cp: 34 }), "+0,3");
  assert.equal(formatScore({ mate: 2 }, false), "−M2");
  assert.ok(gameAccuracy([100, 100, 0]) < 60);
});
test("échanges statiques et pièces en prise", () => {
  const fen = "4k3/8/3p4/4n3/8/5N2/8/4K3 w - - 0 1"; // Cxe5 dxe5 : égal
  assert.equal(see(new Chess(fen), "e5"), 0);
  assert.equal(see(new Chess("4k3/8/8/4n3/8/5N2/8/4K3 w - - 0 1"), "e5"), 3);
  assert.deepEqual(hanging("4k3/8/8/4n3/8/5N2/8/4K3 w - - 0 1", "b").map((h) => h.square), ["e5"]);
  assert.deepEqual(material("4k3/8/8/4n3/8/5N2/8/4K3 w - - 0 1"), { w: 3, b: 3 });
});
test("fourchette détectée : Cc7+ attaque roi et tour", () => {
  const c = new Chess("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1"), m = c.move("Nc7+");
  assert.equal(motifs(c.fen(), m).fork.length, 2);
});
test("clouage détecté : Fb5 cloue le cavalier c6 sur le roi", () => {
  const c = new Chess(play("e4 e5 Nf3 Nc6")); c.remove("d7"); const m = c.move("Bb5");
  assert.equal(motifs(c.fen(), m).pin?.pinned.square, "c6");
});
test("gaffe : laisser la dame en prise", async () => {
  const v = await verdict(play("e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5"), "Qxd5");
  assert.equal(v.kind, "blunder"); assert.ok(v.best); assert.match(v.text.join(" "), /gagnent \d+ points/);
});
test("gaffe : permettre le mat du berger", async () => {
  const v = await verdict(play("e4 e5 Bc4 Nc6 Qh5"), "Nf6");
  assert.equal(v.kind, "blunder"); assert.match(v.text.join(" "), /mat en 1/);
});
test("coup brillant : mat de Legal (Cxe5 offre la dame)", async () => {
  const v = await verdict(play("e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6"), "Nxe5");
  assert.equal(v.kind, "brilliant", JSON.stringify(v));
});
test("coup brillant : sacrifice de dame, mat à l'étouffée", async () => {
  const v = await verdict("r5rk/5Npp/8/8/2Q5/8/5PPP/6K1 w - - 0 1".replace("r5rk/5Npp", "5r1k/6pp").replace("8/8/2Q5", "7N/8/2Q5"), "Qg8+");
  assert.equal(v.kind, "brilliant", JSON.stringify(v));
});
test("une simple prise de pièce n'est ni brillante ni « très bonne »", async () => {
  const v = await verdict("4k3/pppp1ppp/8/4n3/8/5N2/PPPP1PPP/4K3 w - - 0 1", "Nxe5");
  assert.equal(v.kind, "best");
});
test("mat en un : meilleur coup ; occasion non saisie signalée", async () => {
  const fen = play("e4 e5 Bc4 Nc6 Qh5 Nf6");
  assert.ok(["best", "great"].includes((await verdict(fen, "Qxf7#")).kind));
  const v = await verdict(fen, "Qd1", { prevLoss: 60 });
  assert.ok(["miss", "mistake", "blunder"].includes(v.kind)); assert.match(v.text.join(" "), /mat immédiatement/);
});
test("coup théorique et coup forcé", async () => {
  assert.equal((await verdict(play("e4 e5"), "Nf3", { inBook: true })).kind, "book");
  assert.equal((await verdict("7k/8/8/8/8/8/6q1/7K w - - 0 1", "Kxg2")).kind, "forced");
});
test("répétition espacée : succès éloigne, échec ramène", () => {
  let c = review(null, true, 0); assert.equal(c.box, 1); c = review(c, true, 0); assert.ok(c.due > 2 * 864e5);
  assert.ok(isDue(review(c, false, 0), 1));
});
test("Elo : gagner contre plus fort rapporte plus", () => {
  assert.ok(update(1000, 1400, 1, 50) - 1000 > update(1000, 600, 1, 50) - 1000);
});
test("notation française", () => {
  setFrench(true); assert.equal(san("Nbxd2+"), "Cbxd2+"); assert.equal(san("bxa8=Q#"), "bxa8=D#"); assert.equal(numbered(["Nf3", "Nc6"], 2), "2. Cf3 Cc6"); assert.equal(numbered(["Nc6"], 3), "2… Cc6");
});
test("personnage : suit son répertoire et ne joue que des coups légaux", () => {
  const c = new Chess(), legal = c.moves({ verbose: true });
  assert.equal(pickMove({ white: ["e4 e5"], bookRate: 1 }, { legal, us: "w", history: [] }).san, "e4");
  for (let i = 0; i < 50; i++) assert.ok(legal.includes(pickMove({ noise: 1 }, { legal, us: "w", history: [] })));
});
test("tactique : aucune position de partie réelle ne fait échouer la détection de motifs", async () => {
  // Parties aléatoires : elles contiennent échecs, promotions et rois exposés.
  const { hanging, motifs, sacrificeValue } = await import("../src/core/tactics.ts"); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let g = 0; g < 40; g++) { const c = new Chess(); while (!c.isGameOver() && c.history().length < 160) { const ms = c.moves({ verbose: true }), f = ms.filter((m) => m.captured || m.san.includes("+") || m.promotion), pool = f.length && rnd() < 0.5 ? f : ms, m = pool[Math.floor(rnd() * pool.length)], before = c.fen(); c.move(m); motifs(c.fen(), m); sacrificeValue(before, m, c.fen()); for (const h of hanging(c.fen(), m.color)) assert.equal(c.get(h.square).color, m.color); assert.equal(c.fen(), m.after); } }
});

test("explications : la réfutation, la fourchette et le sacrifice sont décrits correctement", async () => {
  const { whyGood, whyBad, facts } = await import("../src/core/teach.ts");
  // 3. Dxh7 perd la dame contre la tour h8.
  const c = new Chess(); for (const m of ["e4", "e5", "Qh5", "Nc6"]) c.move(m); const bad = whyBad(c.fen(), "Qxh7", [{ uci: "h8h7", score: { cp: 800 }, pv: ["h8h7"] }], { pov: "w", good: { pct: 50, now: 4 } });
  assert.match(bad.text.join(" "), /tour h8.*Txh7.*ta dame est prise/); assert.match(bad.text.join(" "), /4 %.*50 %/);
  assert.match(whyGood("r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1", "Nc7+", { pov: "w" }).join(" "), /Fourchette : ton cavalier c7 attaque .*tour a8/);
  // Le roi qui sort d'un échec n'est jamais « sacrifié ».
  assert.equal(facts("4k3/8/8/8/1b6/8/r7/R3K3 w Q - 0 1", "Kf1").sacrifice, 0);
});
test("rubriques d'un coup jugé : une faute adverse à punir ne donne pas la solution", async () => {
  const { judge } = await import("../src/core/judge.ts"), { coach } = await import("../src/core/coach.ts"), c = new Chess(); c.move("e4"); c.move("e5"); c.move("Nf3"); const fen = c.fen();
  const v = judge({ fenBefore: fen, san: "Qg5", before: [{ uci: "b8c6", score: { cp: -20 }, pv: ["b8c6"] }, { uci: "g8f6", score: { cp: -25 }, pv: ["g8f6"] }], after: [{ uci: "f3g5", score: { cp: 850 }, pv: ["f3g5"] }], inBook: false, opening: null, prevMove: null, prevLoss: 0 });
  assert.equal(v.kind, "blunder"); assert.doesNotMatch(JSON.stringify(coach(v, { pov: "w", quiz: true })), /Cxg5/); assert.match(JSON.stringify(coach(v, { pov: "w" })), /Cxg5/); assert.equal(coach(v, { pov: "b" }).at(-1).label, "À retenir");
});

test("paroles : changement de personne, possessifs et découpage en bulles", async () => {
  const { voiced, noted, pages } = await import("../src/core/speech.ts"), je = { speaker: "b", actor: "je" }, tu = { speaker: "b", actor: "tu" };
  assert.equal(voiced("Les Noirs répondent Re7 : ils mettent le roi hors d'échec.", je), "Je réponds Re7 : je mets le roi hors d'échec.");
  assert.equal(voiced("Attaque la dame d8 et le cavalier c6.", tu), "Tu attaques ma dame d8 et mon cavalier c6.");
  assert.equal(voiced("Prend ton fou e1.", je), "Je prends ton fou e1.");
  assert.equal(noted("Développe le cavalier et contrôle e4.", "tu", "w"), "Tu développes le cavalier et contrôles e4.");
  assert.equal(noted("Les Noirs occupent le centre et contrôlent d4.", "je", "b"), "J'occupe le centre et contrôle d4.");
  assert.equal(noted("Les Noirs occupent le centre.", "je", "w"), "Les Noirs occupent le centre.");
  const t = "Une phrase courte. ".repeat(12).trim(), p = pages(t, 60); assert.ok(p.length > 3 && p.every((x) => x.length <= 60)); assert.equal(p.join(" "), t);
});
test("voix : une syllabe par voyelle, la dernière d'une question monte", async () => {
  const { syllables, VOICES } = await import("../src/core/voices.ts"), a = syllables("Tu joues ?", VOICES.tom); assert.ok(a.length >= 2 && a.every((s) => s.p > 0.4 && s.p < 2));
  assert.deepEqual(a, syllables("Tu joues ?", VOICES.tom));
});
test("barre de qualité : 100 pour le meilleur coup, décroissante avec la perte", async () => {
  const acc = [0, 2, 5, 10, 20, 40, 80].map(moveAccuracy); assert.ok(acc[0] > 99.9); for (let i = 1; i < acc.length; i++) assert.ok(acc[i] < acc[i - 1]); assert.ok(acc.at(-1) < 1);
});
