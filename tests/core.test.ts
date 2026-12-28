// Règles de calcul : espérance de gain, motifs tactiques, explications, paroles, révisions.
import { describe, expect, test } from "vitest";
import { Chess } from "chess.js";
import { Banter } from "../src/core/banter.ts";
import { coach } from "../src/core/coach.ts";
import { band, update } from "../src/core/elo.ts";
import { formatScore, gameAccuracy, moveAccuracy, winPct } from "../src/core/evaluation.ts";
import { judge } from "../src/core/judge.ts";
import { inline, ofName } from "../src/core/names.ts";
import { numbered, san, setFrench } from "../src/core/notation.ts";
import { pickMove } from "../src/core/opponent.ts";
import { noted, pages, voiced } from "../src/core/speech.ts";
import { isDue, review } from "../src/core/srs.ts";
import { hanging, material, motifs, sacrificeValue, see } from "../src/core/tactics.ts";
import { facts, whyBad, whyGood } from "../src/core/teach.ts";
import { parseUci, uciOf } from "../src/core/uci.ts";
import { syllables, VOICES } from "../src/core/voices.ts";
import { LINES } from "../src/data/lines.ts";
import type { Line, Verdict } from "../src/types.ts";

const line = (uci: string, cp: number): Line => ({ uci, score: { cp }, pv: [uci], depth: 14 });

describe("espérance de gain et précision", () => {
  test("égalité = 50 %, symétrie entre les camps, mat = 100 %", () => {
    expect(winPct({ cp: 0 })).toBe(50);
    expect(winPct({ cp: 100 }) + winPct({ cp: -100 })).toBeCloseTo(100, 9);
    expect(winPct({ mate: 3 })).toBe(100);
  });
  test("la précision vaut 100 pour le meilleur coup et décroît avec la perte", () => {
    const values = [0, 2, 5, 10, 20, 40, 80].map(moveAccuracy);
    expect(values[0]).toBeGreaterThan(99.9);
    expect(values).toEqual([...values].sort((a, b) => b - a));
    expect(new Set(values).size).toBe(values.length);
    expect(Math.abs(moveAccuracy(10) - 64)).toBeLessThan(1.5);
    expect(Math.abs(moveAccuracy(20) - 40)).toBeLessThan(1.5);
    expect(moveAccuracy(80)).toBeLessThan(1);
    expect(gameAccuracy([100, 100, 0])).toBeLessThan(60);
  });
  test("écriture d'une évaluation", () => {
    expect(formatScore({ cp: 34 })).toBe("+0,3");
    expect(formatScore({ mate: 2 }, false)).toBe("−M2");
  });
});

describe("motifs tactiques", () => {
  const free = "4k3/8/8/4n3/8/5N2/8/4K3 w - - 0 1";
  test("échanges comptés case par case et pièces en prise", () => {
    expect(see(new Chess("4k3/8/3p4/4n3/8/5N2/8/4K3 w - - 0 1"), "e5")).toBe(0);
    expect(see(new Chess(free), "e5")).toBe(3);
    expect(hanging(free, "b").map((h) => h.square)).toEqual(["e5"]);
    expect(material(free)).toEqual({ w: 3, b: 3 });
  });
  test("fourchette : Cc7+ attaque le roi et la tour", () => {
    const chess = new Chess("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1"), move = chess.move("Nc7+");
    expect(motifs(chess.fen(), move).fork).toHaveLength(2);
  });
  test("clouage : Fb5 cloue le cavalier c6 sur le roi", () => {
    const chess = new Chess("r1bqkbnr/ppp2ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1"), move = chess.move("Bb5");
    expect(motifs(chess.fen(), move).pin?.pinned.square).toBe("c6");
  });
  test("aucune position de partie ne fait échouer la détection", () => {
    // Parties aléatoires, à graine fixe : elles contiennent échecs, promotions et rois exposés.
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let game = 0; game < 40; game++) {
      const chess = new Chess();
      while (!chess.isGameOver() && chess.history().length < 160) {
        const all = chess.moves(), sharp = all.filter((san) => /[x+=]/.test(san)), pool = sharp.length && random() < 0.5 ? sharp : all;
        const move = chess.move(pool[Math.floor(random() * pool.length)]);
        motifs(chess.fen(), move);
        sacrificeValue(move.before, move, chess.fen());
        for (const h of hanging(chess.fen(), move.color)) expect(chess.get(h.square)?.color).toBe(move.color);
        expect(chess.fen()).toBe(move.after);
      }
    }
  });
});

describe("explications", () => {
  test("la réfutation nomme la pièce qui reprend et chiffre la perte", () => {
    const chess = new Chess();
    for (const move of ["e4", "e5", "Qh5", "Nc6"]) chess.move(move);
    const text = whyBad(chess.fen(), "Qxh7", [line("h8h7", 800)], { pov: "w", good: { pct: 50, now: 4 } }).text.join(" ");
    expect(text).toMatch(/tour h8.*Txh7.*ta dame est prise/);
    expect(text).toMatch(/4 %.*50 %/);
  });
  test("la fourchette est décrite avec ses cibles", () => {
    expect(whyGood("r3k3/8/8/3N4/8/8/8/4K3 w q - 0 1", "Nc7+", { pov: "w" }).join(" ")).toMatch(/Fourchette : ton cavalier c7 attaque .*tour a8/);
  });
  test("le roi qui sort d'un échec n'est jamais « sacrifié »", () => {
    expect(facts("4k3/8/8/8/1b6/8/r7/R3K3 w Q - 0 1", "Kf1").sacrifice).toBe(0);
  });
  test("une faute adverse à punir ne donne pas la solution", () => {
    const chess = new Chess();
    for (const move of ["e4", "e5", "Nf3"]) chess.move(move);
    const v = judge({ fenBefore: chess.fen(), san: "Qg5", before: [line("b8c6", -20), line("g8f6", -25)], after: [line("f3g5", 850)], inBook: false, prevLoss: 0 });
    expect(v.kind).toBe("blunder");
    expect(JSON.stringify(coach(v, { pov: "w", quiz: true }))).not.toMatch(/Cxg5/);
    expect(JSON.stringify(coach(v, { pov: "w" }))).toMatch(/Cxg5/);
    expect(coach(v, { pov: "b" }).at(-1)?.label).toBe("À retenir");
  });
});

describe("paroles des personnages", () => {
  const je = { speaker: "b", actor: "je" } as const, tu = { speaker: "b", actor: "tu" } as const;
  test("changement de personne et possessifs", () => {
    expect(voiced("Les Noirs répondent Re7 : ils mettent le roi hors d'échec.", je)).toBe("Je réponds Re7 : je mets le roi hors d'échec.");
    expect(voiced("Attaque la dame d8 et le cavalier c6.", tu)).toBe("Tu attaques ma dame d8 et mon cavalier c6.");
    expect(voiced("Prend ton fou e1.", je)).toBe("Je prends ton fou e1.");
    expect(noted("Développe le cavalier et contrôle e4.", "tu", "w")).toBe("Tu développes le cavalier et contrôles e4.");
    expect(noted("Les Noirs occupent le centre et contrôlent d4.", "je", "b")).toBe("J'occupe le centre et contrôle d4.");
    expect(noted("Les Noirs occupent le centre.", "je", "w")).toBe("Les Noirs occupent le centre.");
  });
  test("articles devant les noms", () => {
    expect([inline("Le Dodo"), inline("Alice"), ofName("Le Dodo"), ofName("Alice")]).toEqual(["le Dodo", "Alice", "du Dodo", "d'Alice"]);
  });
  test("un long texte est découpé en bulles, sans perte", () => {
    const text = "Une phrase courte. ".repeat(12).trim(), bubbles = pages(text, 60);
    expect(bubbles.length).toBeGreaterThan(3);
    expect(Math.max(...bubbles.map((b) => b.length))).toBeLessThanOrEqual(60);
    expect(bubbles.join(" ")).toBe(text);
  });
  test("une syllabe par voyelle, toujours les mêmes pour le même texte", () => {
    const heard = syllables("Tu joues ?", VOICES.tom);
    expect(heard.length).toBeGreaterThanOrEqual(2);
    for (const { p } of heard) expect(p > 0.4 && p < 2).toBe(true);
    expect(syllables("Tu joues ?", VOICES.tom)).toEqual(heard);
  });
  test("le personnage réagit à une gaffe et à un coup brillant", () => {
    const banter = new Banter(LINES.karim, "w"), v = (kind: Verdict["kind"]): Verdict => {
      const base = judge({ fenBefore: new Chess().fen(), san: "e4", before: [line("e2e4", 30), line("d2d4", 25)], after: [line("e7e5", -30)], inBook: false });
      return { ...base, kind };
    };
    expect(banter.onPlayer(v("blunder"), 10)?.text).toBeTruthy();
    expect(banter.onPlayer(v("brilliant"), 12)?.loud).toBe(true);
    for (const score of [0, 0.5, 1]) expect(banter.end(score)).toBeTruthy();
  });
});

describe("notation", () => {
  test("lettres françaises et numéros de coups", () => {
    setFrench(true);
    expect([san("Nbxd2+"), san("bxa8=Q#")]).toEqual(["Cbxd2+", "bxa8=D#"]);
    expect(numbered(["Nf3", "Nc6"], 2)).toBe("2. Cf3 Cc6");
    expect(numbered(["Nc6"], 3)).toBe("2… Cc6");
  });
  test("aller-retour UCI", () => {
    for (const uci of ["e2e4", "a7a8q"]) expect(uciOf(parseUci(uci))).toBe(uci);
  });
});

describe("niveaux et révisions", () => {
  test("battre plus fort que soi rapporte plus", () => {
    expect(update(1000, 1400, 1, 50)).toBeGreaterThan(update(1000, 600, 1, 50));
  });
  test("les catégories couvrent toute l'échelle", () => {
    expect([band(-500), band(9999)]).toEqual(["Découverte", "Élite mondiale"]);
  });
  test("un succès éloigne la révision, un échec la ramène", () => {
    const first = review(null, true, 0), second = review(first, true, 0);
    expect(first.box).toBe(1);
    expect(second.due).toBeGreaterThan(2 * 864e5);
    expect(isDue(review(second, false, 0), 1)).toBe(true);
  });
  test("un personnage suit son répertoire et ne joue que des coups légaux", () => {
    const legal = new Chess().moves({ verbose: true }), choice = { legal, us: "w", logits: null, scores: null, history: [] } as const;
    expect(pickMove({ white: ["e4 e5"], bookRate: 1 }, choice as never).san).toBe("e4");
    for (let i = 0; i < 50; i++) expect(legal).toContain(pickMove({ noise: 1 }, choice as never));
  });
});
