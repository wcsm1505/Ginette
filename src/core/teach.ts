// Explications du professeur. Chaque phrase énonce un fait lu dans la position : attaquants, défenseurs,
// cases de fuite, bilan matériel d'une suite calculée par Stockfish. Rien n'est affirmé sans ce contrôle.
import { Chess } from "chess.js";
import type { Color, Line, Move, PieceSymbol, Square } from "../types.ts";
import { hanging, VALUE, withTurn, material, offered } from "./tactics.ts";
import { san, numbered } from "./notation.ts";

const other = (c: Color): Color => (c === "w" ? "b" : "w");
export const SIDE: Record<Color, string> = { w: "les Blancs", b: "les Noirs" };
/** Nom de chaque pièce, puis 1 si le nom est féminin. */
const G: Record<PieceSymbol, [name: string, feminine: 0 | 1]> = { p: ["pion", 0], n: ["cavalier", 0], b: ["fou", 0], r: ["tour", 1], q: ["dame", 1], k: ["roi", 0] };
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const nb = (n: number, one: string, many = one + "s"): string => `${n} ${n > 1 ? many : one}`;
const pts = (n: number): string => nb(n, "point");
export const list = (a: string[], sep = " et "): string => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + sep + a[a.length - 1]);
const plyOf = (fen: string): number => { const f = fen.split(" "); return (+f[5] - 1) * 2 + (f[1] === "b" ? 1 : 0); };
export type Pov = Color | null | undefined;
/** Une pièce, dont la case peut être omise pour ne pas la citer. */
export interface Piece { type: PieceSymbol; color: Color; square: Square | null }
/** Une pièce placée sur l'échiquier. */
export interface Placed extends Piece { square: Square }
/** Nom d'une pièce : « la tour e8 », ou « ta tour e8 » si elle appartient à l'élève (`pov`). */
export const nm = (p: Piece, pov: Pov): string => { const [w, f] = G[p.type], mine = p.color === pov; return `${mine ? (f ? "ta" : "ton") : f ? "la" : "le"} ${w}${p.type === "k" || !p.square ? "" : " " + p.square}`; };
const de = (p: Piece, pov: Pov): string => nm(p, pov).replace(/^le /, "du ").replace(/^(la|ta|ton) /, "de $1 ");
const names = (a: Piece[], pov: Pov): string => list(a.map((p) => nm(p, pov)));

const FILES = "abcdefgh";
type XY = [x: number, y: number];
const xy = (sq: Square): XY => [sq.charCodeAt(0) - 97, +sq[1] - 1], at = (x: number, y: number): Square | null => (x < 0 || y < 0 || x > 7 || y > 7 ? null : ((FILES[x] + (y + 1)) as Square));
const pieces = (c: Chess, color?: Color): Placed[] => c.board().flat().filter((p) => p !== null).filter((p) => !color || p.color === color);
const get = (c: Chess, sq: Square): Placed | null => { const p = c.get(sq); return p ? { ...p, square: sq } : null; };
const these = (c: Chess, squares: Square[]): Placed[] => squares.map((s) => get(c, s)).filter((p) => p !== null);
const kingOf = (c: Chess, color: Color): Square => pieces(c, color).find((p) => p.type === "k")!.square;
/** Copie de travail où l'on peut retirer une pièce. */
const copy = (fen: string): Chess => new Chess(fen, { skipValidation: true });
const between = (a: Square, b: Square): Square[] => { const [x, y] = xy(a), [u, v] = xy(b), dx = Math.sign(u - x), dy = Math.sign(v - y), out: Square[] = []; if (u - x && v - y && Math.abs(u - x) !== Math.abs(v - y)) return out; for (let i = 1; at(x + dx * i, y + dy * i) !== b && i < 8; i++) out.push(at(x + dx * i, y + dy * i)!); return out; };
/** Pièces adverses alignées depuis `from` : [{ first, behind }]. */
interface Ray { first: Placed; behind: Placed }
function lines(c: Chess, from: Square): Ray[] {
  const p = get(c, from), dirs: XY[] = [], out: Ray[] = []; if (!p) return out;
  if ("rq".includes(p.type)) dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]); if ("bq".includes(p.type)) dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  const [x, y] = xy(from);
  for (const [dx, dy] of dirs) { let first: Placed | null = null; for (let i = 1; i < 8; i++) { const sq = at(x + dx * i, y + dy * i); if (!sq) break; const q = get(c, sq); if (!q) continue; if (q.color === p.color) break; if (first) { out.push({ first, behind: q }); break; } first = q; } }
  return out;
}

/** Faits vérifiables sur un coup. */
export interface Facts {
  m: Move;
  us: Color;
  them: Color;
  /** Pièce jouée, sur sa case d'arrivée. */
  me: Placed;
  fenBefore: string;
  fenAfter: string;
  check: boolean;
  mate: boolean;
  stalemate: boolean;
  replies: Move[];
  checkers: Placed[];
  /** Matériel que l'adversaire peut reprendre sur la case d'arrivée. */
  lostHere: number;
  capture?: { piece: Placed; defenders: Placed[]; net: number };
  sacrifice: number;
  gift: Placed | null;
  won: (Placed & { loss: number })[];
  fresh: (Placed & { loss: number })[];
  fork: Placed[];
  opened: { from: Placed; to: Placed }[];
  pin?: Ray;
  skewer?: Ray;
  undefended?: Placed[];
  escape?: boolean;
  saved?: Placed[];
  parry?: "take" | "block" | "king" | null;
  mateThreat?: string | null;
}
export function facts(fenBefore: string, sanMove: string): Facts {
  const before = new Chess(fenBefore), c = new Chess(fenBefore), m = c.move(sanMove), fenAfter = c.fen(), us = m.color, them = other(us), type = m.promotion || m.piece;
  const me: Placed = { type, color: us, square: m.to }, king = kingOf(c, them), f = { m, us, them, me, fenBefore, fenAfter, check: c.isCheck(), mate: c.isCheckmate(), stalemate: c.isStalemate() } as Facts;
  f.replies = c.moves({ verbose: true }).filter((r) => !r.promotion || r.promotion === "q");
  f.checkers = f.check ? these(c, c.attackers(king, us)) : [];
  // Prise.
  const capSq = m.flags.includes("e") ? ((m.to[0] + m.from[1]) as Square) : m.to;
  const lostHere = hanging(fenAfter, us).find((h) => h.square === m.to)?.loss ?? 0; f.lostHere = lostHere;
  if (m.captured) f.capture = { piece: { type: m.captured, color: them, square: capSq }, defenders: these(before, before.attackers(capSq, them).filter((s) => s !== capSq)), net: VALUE[m.captured] + (m.promotion ? VALUE[m.promotion] - 1 : 0) - lostHere };
  const gift = offered(fenBefore, m, fenAfter); f.sacrifice = gift?.net ?? 0; f.gift = gift && { type: gift.type, color: us, square: gift.square };
  // Pièces adverses gagnables maintenant et qui ne l'étaient pas (ou moins) avant.
  const old = new Map(hanging(fenBefore, them).map((h) => [h.square, h.loss])), won = hanging(fenAfter, them).filter((h) => h.type !== "k");
  f.won = won.map((h) => ({ type: h.type, color: them, square: h.square, loss: h.loss })); f.fresh = f.won.filter((h) => (old.get(h.square) ?? 0) < h.loss);
  // Attaques de la pièce jouée.
  const foes = pieces(c, them), hung = new Set(won.map((h) => h.square)), attacks = (s: Square, t: Square) => c.attackers(t, us).includes(s);
  f.fork = foes.filter((p) => attacks(m.to, p.square) && (p.type === "k" || (p.type !== "p" && (VALUE[p.type] > VALUE[type] || hung.has(p.square)))));
  if (f.fork.length < 2 || lostHere > 0) f.fork = [];
  // Lignes ouvertes par le départ de la pièce : attaques d'une autre pièce qui n'existaient pas avant.
  f.opened = pieces(c, us).filter((s) => s.square !== m.to && "brq".includes(s.type)).flatMap((s) => foes.filter((p) => p.type !== "p" && p.square !== m.to && attacks(s.square, p.square) && before.get(s.square)?.type === s.type && !before.attackers(p.square, us).includes(s.square) && (p.type === "k" || VALUE[p.type] > VALUE[s.type] || hung.has(p.square))).map((p) => ({ from: s, to: p })));
  if (m.flags.includes("k") || m.flags.includes("q")) f.opened = [];
  for (const { first, behind } of lines(c, m.to)) {
    if (first.type !== "p" && first.type !== "k" && (behind.type === "k" || VALUE[behind.type] > VALUE[first.type] + 1)) f.pin ??= { first, behind };
    if (behind.type !== "p" && behind.type !== "k" && (first.type === "k" || VALUE[first.type] > VALUE[behind.type]) && (first.type === "k" || VALUE[first.type] > VALUE[type]) && lostHere === 0) f.skewer ??= { first, behind };
  }
  // Défenseur supprimé par la prise.
  if (m.captured) f.undefended = f.fresh.filter((h) => before.attackers(h.square, them).includes(capSq));
  // Pièce mise à l'abri, pièces nouvellement défendues.
  const danger = hanging(fenBefore, us).filter((h) => h.type !== "k"), still = new Map(hanging(fenAfter, us).map((h) => [h.square, h.loss]));
  if (!before.isCheck()) { if (danger.some((h) => h.square === m.from) && !lostHere) f.escape = true; f.saved = danger.filter((h) => h.square !== m.from && !still.has(h.square)).map((h) => ({ type: h.type, color: us, square: h.square })); } else f.saved = [];
  f.parry = before.isCheck() ? (m.piece === "k" ? "king" : before.attackers(kingOf(before, us), them).includes(m.to) ? "take" : "block") : null;
  // Menace de mat en un coup si l'adversaire ne réagissait pas.
  if (!f.check && !c.isGameOver()) { const t = withTurn(fenAfter, us); if (t) for (const r of t.moves({ verbose: true })) { t.move(r); const mate = t.isCheckmate(); t.undo(); if (mate) { f.mateThreat = r.san; break; } } }
  return f;
}

/** Pourquoi un roi est mat, en paires [titre, phrase] : cases de fuite, prise de la pièce qui donne échec, interposition. */
export function explainMate(fen: string, pov: Pov): [title: string, text: string][] {
  const c = new Chess(fen), them = c.turn(), us = other(them), k = kingOf(c, them), [x, y] = xy(k), bare = copy(fen); bare.remove(k);
  const taken: Placed[] = [], mine: [Placed, string[]][] = [], held = new Map<string, Square[]>();
  for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) {
    const sq = (dx || dy) && at(x + dx, y + dy); if (!sq) continue; const p = get(c, sq);
    if (p?.color === them) { taken.push(p); continue; }
    const by = these(c, bare.attackers(sq, us).filter((s) => s !== sq)), key = by.map((b) => nm(b, pov)).sort().slice(0, 2);
    if (p) { mine.push([p, key]); continue; }
    const id = key.join(" et "); held.set(id, [...(held.get(id) ?? []), sq]);
  }
  const out: [string, string][] = [], cases = (a: Square[]) => `${a.length > 1 ? "les cases" : "la case"} ${list(a)} ${a.length > 1 ? "sont" : "est"}`, es = (a: unknown[]) => (a.length > 1 ? "es" : "e");
  const esc = [...held].map(([by, a]) => `${cases(a)} contrôlé${es(a)} par ${by}`); if (taken.length) esc.unshift(`${cases(taken.map((p) => p.square))} occupé${es(taken)} par ${taken.length > 1 ? "ses propres pièces" : nm({ ...taken[0], square: null }, pov)}`);
  for (const [p, key] of mine) esc.push(`${nm(p, pov)}, au contact du roi, est protégé${G[p.type][1] ? "e" : ""} par ${key.join(" et ")}`);
  out.push(["Fuite", `le roi est en ${k}. ${cap(esc.join(" ; "))}.`]);
  const ch = these(c, c.attackers(k, us));
  if (ch.length > 1) out.push(["Prise ou interposition", `impossible contre un échec double, donné par ${names(ch, pov)}.`]);
  else {
    const q = ch[0], hit = these(c, c.attackers(q.square, them)).filter((p) => p.type !== "k"), near = c.attackers(q.square, them).some((s) => c.get(s)?.type === "k"), guard = these(c, c.attackers(q.square, us));
    out.push(["Prise", `${hit.length ? `${names(hit, pov)} ${hit.length > 1 ? "attaquent" : "attaque"} ${nm(q, pov)}, mais ${hit.length > 1 ? "elles sont clouées" : `${G[hit[0].type][1] ? "elle est clouée" : "il est cloué"}`} sur le roi` : `aucune pièce ne peut prendre ${nm(q, pov)}`}${near && guard.length ? `, et le roi non plus car ${nm(guard[0], pov)} la protège`.replace("la protège", G[q.type][1] ? "la protège" : "le protège") : ""}.`]);
    const path = "brq".includes(q.type) ? between(q.square, k) : [];
    out.push(["Interposition", q.type === "n" ? "impossible, un cavalier saute par-dessus les pièces." : !path.length ? `impossible, ${nm(q, pov)} est au contact du roi.` : `aucune pièce ne peut se placer en ${list(path, " ou ")}.`]);
  }
  return out;
}

const uciSan = (fen: string, uci: string): string | null => { const c = new Chess(fen); try { return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return null; } };
/** Variante UCI -> SAN, au plus `n` demi-coups. */
export function sanLine(fen: string, pv: string[], n = 8): string[] { const c = new Chess(fen), out: string[] = []; for (const u of pv.slice(0, n)) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch { break; } } return out; }
const diff = (fen: string, color: Color): number => { const m = material(fen); return color === "w" ? m.w - m.b : m.b - m.w; };
/** Coupe une variante à la première position calme où `color` a gagné le plus de matériel. */
export function settle(fen: string, sans: string[], color: Color): { sans: string[]; swing: number; mate: boolean } {
  const c = new Chess(fen), start = diff(fen, color), calm: [end: number, swing: number][] = [];
  sans.forEach((s, i) => { const m = c.move(s); if (c.isCheckmate() || (!m.captured && !m.promotion && !c.isCheck())) calm.push([i + 1, diff(c.fen(), color) - start]); });
  if (c.isCheckmate()) return { sans, swing: 0, mate: true };
  if (!calm.length) { const d = new Chess(fen); if (sans[0]) d.move(sans[0]); return { sans: sans.slice(0, 1), swing: diff(d.fen(), color) - start, mate: false }; }
  const best = Math.max(...calm.map((x) => x[1])), [end, swing] = calm.find((x) => x[1] === best)!;
  // Le coup calme final n'apporte rien à la démonstration.
  return { sans: sans.slice(0, Math.max(end - 1, 1)), swing, mate: false };
}

/** Pourquoi les défenseurs de la case ne peuvent pas reprendre utilement. */
function noRetake(f: Facts, d: Placed[], pov: Pov): string {
  const c = new Chess(f.fenAfter), back = f.replies.filter((r) => r.to === f.me.square), guard = these(c, c.attackers(f.me.square, f.us));
  if (!back.length) { const k = d.some((p) => p.type === "k"), o = d.filter((p) => p.type !== "k"); return [k && guard.length ? `Le roi ne peut pas reprendre : ${nm(guard[0], pov)} protège ${f.me.square}.` : "", o.length ? `${cap(names(o, pov))} ne ${o.length > 1 ? "peuvent" : "peut"} pas reprendre : ${f.check ? "l'échec l'interdit" : "clouage sur le roi"}.` : ""].filter(Boolean).join(" "); }
  const r = back.sort((a, b) => VALUE[a.piece] - VALUE[b.piece])[0]; c.move(r.san); const again = c.moves({ verbose: true }).find((x) => x.to === f.me.square);
  return again ? `Si ${nm({ type: r.piece, color: f.them, square: r.from }, pov)} reprend, ${nm({ type: again.piece, color: f.us, square: again.from }, pov)} reprend à son tour.` : "";
}

/**
 * Pourquoi ce coup fonctionne. `rest` : suite de la ligne après ce coup (SAN), pour justifier un sacrifice ou un coup calme.
 * Renvoie une liste de phrases.
 */
export function whyGood(fenBefore: string, sanMove: string, { pov, rest = [] }: { pov?: Pov; rest?: string[] } = {}): string[] {
  const f = facts(fenBefore, sanMove), { me, them } = f, out: string[] = [], T = pov === f.us, su = T ? "Tu" : cap(SIDE[f.us]), verb = (tu: string, ils: string) => (T ? tu : ils);
  const victim = f.capture?.piece;
  if (f.mate) {
    out.push(`Échec et mat${f.checkers.length > 1 ? " par échec double" : ""}.`);
    for (const [t, s] of explainMate(f.fenAfter, pov)) out.push(`${t} : ${s}`);
    return out;
  }
  if (f.capture && victim) {
    const d = f.capture.defenders, net = f.capture.net;
    if (!f.lostHere) out.push(`${su} ${verb("prends", "prennent")} ${nm(victim, pov)} (${pts(VALUE[victim.type])})${d.length ? "" : ", qui n'était défendu".concat(G[victim.type][1] ? "e" : "", " par aucune pièce")}.${d.length ? " " + noRetake(f, d, pov) : ""}`);
    else if (net > 0) out.push(`${su} ${verb("prends", "prennent")} ${nm(victim, pov)} (${pts(VALUE[victim.type])}). Même après la reprise, le bilan de l'échange est de +${net}.`);
    else if (net === 0) out.push(`${su} ${verb("échanges", "échangent")} ${nm({ ...me, type: f.m.piece, square: null }, pov)} contre ${nm(victim, pov)} : le matériel reste égal.`);
  }
  if (f.m.promotion) out.push(`Le pion devient ${{ q: "une dame", r: "une tour", b: "un fou", n: "un cavalier" }[f.m.promotion as "q" | "r" | "b" | "n"]} : +${pts(VALUE[f.m.promotion] - 1)}.${f.m.promotion === "n" ? " Le cavalier est choisi pour son saut, qu'une dame ne ferait pas." : ""}`);
  if (f.sacrifice && f.gift) out.push(`C'est un sacrifice : ${nm(f.gift, pov)} peut être ${G[f.gift.type][1] ? "prise" : "pris"}, pour ${pts(f.sacrifice)} de matériel net.`);
  if (f.check) {
    if (f.checkers.length > 1) out.push(`Échec double : ${names(f.checkers, pov)} attaquent le roi en même temps. Une prise ou une interposition ne pare qu'un seul des deux échecs, donc le roi doit bouger.`);
    else if (f.checkers[0].square !== me.square) out.push(`Échec à la découverte : en quittant ${f.m.from}, ${nm({ ...me, square: null, type: f.m.piece }, pov)} ouvre la ligne ${de(f.checkers[0], pov)}, qui attaque le roi.`);
  }
  if (f.fork.length) {
    // Affirmation contrôlée : la cible citée reste prenable après chacune des réponses légales.
    const k = f.fork.some((p) => p.type === "k"), prey = f.fork.filter((p) => p.type !== "k").sort((x, y) => VALUE[y.type] - VALUE[x.type]), left = f.replies.map((r) => { const c = new Chess(f.fenAfter); c.move(r.san); return new Set(hanging(c.fen(), them).map((h) => h.square)); });
    const lost = prey.find((p) => left.every((s) => s.has(p.square))), one = left.every((s) => prey.some((p) => s.has(p.square)));
    out.push(`Fourchette : ${nm(me, pov)} attaque ${names([...prey, ...f.fork.filter((p) => p.type === "k")], pov)}.${k ? " L'échec doit être paré d'abord." : ""}${lost ? ` Quelle que soit la réponse, ${nm(lost, pov)} reste prenable.` : one && prey.length > 1 ? " Aucune réponse ne sauve les deux." : ""}`);
  }
  else if (f.skewer) out.push(`Enfilade : ${nm(me, pov)} attaque ${nm(f.skewer.first, pov)}. Quand ${G[f.skewer.first.type][1] ? "elle" : "il"} s'écarte, ${nm(f.skewer.behind, pov)}, placé${G[f.skewer.behind.type][1] ? "e" : ""} derrière sur la même ligne, est attaqué${G[f.skewer.behind.type][1] ? "e" : ""}.`);
  else if (f.pin) out.push(`Clouage : ${nm(me, pov)} attaque ${nm(f.pin.first, pov)}, et ${nm(f.pin.behind, pov)} se trouve derrière sur la même ligne. ${f.pin.behind.type === "k" ? `Bouger ${nm({ ...f.pin.first, square: null }, pov)} hors de cette ligne est illégal.` : `Si ${nm({ ...f.pin.first, square: null }, pov)} s'écarte, ${nm({ ...f.pin.behind, square: null }, pov)} est attaqué${G[f.pin.behind.type][1] ? "e" : ""}.`}`);
  const op = f.opened.filter((o) => o.to.type !== "k");
  if (op.length) out.push(`En quittant ${f.m.from}, ${nm({ ...me, square: null, type: f.m.piece }, pov)} ouvre la ligne ${de(op[0].from, pov)}, qui attaque maintenant ${nm(op[0].to, pov)}.`);
  if (victim && f.undefended?.length) out.push(`${cap(nm({ ...victim, square: null }, pov))} ${G[victim.type][1] ? "prise" : "pris"} défendait ${nm(f.undefended[0], pov)}, qui peut maintenant être gagné${G[f.undefended[0].type][1] ? "e" : ""}.`);
  if (f.mateThreat) out.push(`Menace : ${san(f.mateThreat)} au coup suivant.`);
  else if (!f.fork.length && !f.skewer && !f.undefended?.length && !op.length) { const h = f.fresh.find((p) => p.type !== "p" && p.square !== f.pin?.first.square) ?? null; if (h) out.push(`${cap(nm(h, pov))} est maintenant attaqué${G[h.type][1] ? "e" : ""} et peut être gagné${G[h.type][1] ? "e" : ""} (${pts(h.loss)}).`); }
  if (f.parry === "take" && !f.capture?.net) out.push("La pièce qui donnait échec est prise.");
  else if (f.parry === "block") out.push(`${cap(nm(me, pov))} s'interpose et pare l'échec.`); else if (f.parry === "king") out.push(`Le roi sort de l'échec en ${me.square}.`);
  if (f.escape && !f.check && !f.capture && !f.m.promotion) out.push(`${cap(nm({ ...me, square: null }, pov))} était attaqué${G[me.type][1] ? "e" : ""} en ${f.m.from} et ne l'est plus en ${me.square}.`);
  if (f.saved?.length && !f.check) out.push(`${cap(names(f.saved.slice(0, 2), pov))} ${f.saved.length > 1 ? "étaient attaqués et ne risquent" : `était attaqué${G[f.saved[0].type][1] ? "e" : ""} et ne risque`} plus rien.`);
  // Réponses adverses.
  const mineR = them === pov, who = mineR ? "Tu" : cap(SIDE[them]);
  if (f.replies.length === 1) out.push(`${who} ${mineR ? "n'as" : "n'ont"} qu'un coup légal : ${san(f.replies[0].san)}.`);
  else if (f.check && f.replies.length <= 4) out.push(`${who} ${mineR ? "n'as" : "n'ont"} que ${f.replies.length} réponses légales : ${list(f.replies.map((r) => san(r.san)))}.`);
  // Justification par la suite : ce que la ligne rapporte ensuite.
  if (rest.length > 1) {
    const c = new Chess(f.fenAfter), next = []; try { next.push(c.move(rest[0]), c.move(rest[1])); } catch { /* ligne incomplète */ }
    if (next.length === 2) {
      const end = c.isCheckmate() ? "c'est mat" : next[1].captured && VALUE[next[1].captured] >= 3 ? `${T ? "tu gagnes" : SIDE[f.us] + " gagnent"} ${nm({ type: next[1].captured, color: them, square: next[1].to }, pov)}` : next[1].promotion ? "le pion se transforme en dame" : null;
      const purpose = f.sacrifice || !out.length || (!f.check && !f.capture && !f.mateThreat && !f.fork.length);
      if (end && purpose) out.push(`Après ${numbered([rest[0], rest[1]], plyOf(f.fenAfter))}, ${end}.`);
      else if (!out.length) out.push(`Ce coup ne donne ni échec ni prise. Il prépare ${san(next[1].san)}.`);
    }
  }
  if (!out.length || (f.check && out.length === 1 && /réponses? légales?|coup légal/.test(out[0]))) { if (f.check) out.unshift(`Échec : ${mineR ? "tu dois" : SIDE[them] + " doivent"} y répondre immédiatement.`); else out.push(...purpose(fenBefore, sanMove, { pov, short: true })); if (f.check && rest.length > 1) out.push(`Il amène la position où ${san(rest[1])} devient possible.`); }
  return out;
}

/** Réponse adverse dans la solution : forcée ou non. */
export function whyReply(fenBefore: string, sanMove: string, { pov }: { pov?: Pov } = {}): string {
  const c = new Chess(fenBefore), n = c.moves().length, who = cap(SIDE[c.turn()]), s = san(sanMove);
  if (n === 1) return `${who} jouent ${s}, leur seul coup légal.`;
  const f = facts(fenBefore, sanMove), bits: string[] = [];
  if (f.capture) bits.push(`prennent ${nm(f.capture.piece, pov)}`); if (f.parry === "king") bits.push("mettent le roi hors d'échec"); if (f.parry === "block") bits.push("interposent une pièce"); if (f.escape) bits.push(`sauvent ${nm({ ...f.me, square: null }, pov)}`); if (f.saved?.length) bits.push(`défendent ${nm(f.saved[0], pov)}`); if (f.check) bits.push("donnent échec");
  return `${who} répondent ${s}${bits.length ? ` : ils ${list(bits.slice(0, 2))}` : ""}.`;
}

/** Conseil à retenir, et chapitre de tactique qui le travaille. */
export type Rule = [text: string, chapter: string | null];
const RULE: Record<"square" | "left" | "guard" | "fork" | "pin" | "mate" | "stalemate" | "force" | "line", Rule> = {
  square: ["Avant de poser une pièce, compte les attaquants et les défenseurs de la case d'arrivée.", "hangingPiece"],
  left: ["Après chaque coup adverse, demande-toi laquelle de tes pièces est maintenant attaquée.", "hangingPiece"],
  guard: ["Avant de bouger une pièce, vérifie ce qu'elle défend.", "capturingDefender"],
  fork: ["Avant de jouer, cherche les cases d'où une pièce adverse attaquerait deux des tiennes.", "fork"],
  pin: ["Évite de laisser deux pièces sur la même ligne ouverte devant une tour, un fou ou une dame adverse.", "pin"],
  mate: ["Avant de jouer, regarde tous les échecs que l'adversaire aura au coup suivant.", "mateIn1"],
  stalemate: ["Quand l'adversaire n'a plus que son roi, vérifie qu'il lui reste un coup légal.", null],
  force: ["Examine d'abord tous les échecs, puis toutes les prises, puis les menaces. Ne joue un coup calme qu'ensuite.", null],
  line: ["Calcule la réponse adverse la plus forte avant de jouer, pas celle que tu espères.", null],
};
/**
 * Pourquoi un coup échoue. `tried` : coup joué ; `lines` : analyse de Stockfish après ce coup (point de vue adverse).
 * `good` : { pct, now, name } espérances de gain de la solution et du coup joué.
 */
export interface Refutation {
  text: string[];
  /** Suite qui réfute le coup, en SAN. */
  line: string[];
  reply: { from: Square; to: Square; san: string } | null;
  rule: Rule;
}
export interface WhyBadOptions { pov?: Pov; good?: { pct: number; now: number; name?: string } }
export function whyBad(fenBefore: string, tried: string, lines: Pick<Line, "score" | "pv">[] | null, { pov, good }: WhyBadOptions = {}): Refutation {
  const f = facts(fenBefore, tried), T = pov === f.us, who = cap(SIDE[f.them]), us = SIDE[f.us], text: string[] = [], top = lines?.[0], piece = nm({ ...f.me, square: null }, pov), e = G[f.me.type][1] ? "e" : "";
  if (f.stalemate) return { text: [`Pat : ${SIDE[f.them]} ne sont pas en échec et n'ont aucun coup légal. La partie est nulle.`], line: [], reply: null, rule: RULE.stalemate };
  if (!top?.pv?.length) return { text: ["Ce coup ne donne pas le résultat attendu."], line: [], reply: null, rule: RULE.force };
  const full = sanLine(f.fenAfter, top.pv, 8), first = facts(f.fenAfter, full[0]), reply = { from: first.m.from, to: first.m.to, san: full[0] }, mateIn = top.score.mate ?? 0, before = new Chess(fenBefore), n0 = plyOf(f.fenAfter);
  const s = settle(f.fenAfter, full, f.them), gained = (f.capture ? VALUE[f.capture.piece.type] : 0) + (f.m.promotion ? VALUE[f.m.promotion] - 1 : 0), net = gained - s.swing;
  let line = s.sans, rule = RULE.line; const bilan = (n: number) => `Bilan pour ${T ? "toi" : us} : ${n > 0 ? "+" : "−"}${pts(Math.abs(n))}.`;
  if (mateIn > 0) {
    line = full.slice(0, mateIn * 2 - 1); rule = RULE.mate;
    text.push(`Ce coup permet le mat en ${mateIn} : ${numbered(line, n0)}${line.length < mateIn * 2 - 1 ? " …" : ""}.`);
    if (f.m.from && !hanging(fenBefore, f.us).length && before.attackers(first.m.to, f.us).includes(f.m.from) && !first.capture) text.push(`En quittant ${f.m.from}, ${piece} ne contrôle plus ${first.m.to}.`);
  } else if (first.m.captured && first.m.to === f.me.square) {
    // Échange complet sur la case d'arrivée.
    const c = new Chess(f.fenAfter), seq: string[] = []; let val = gained; for (const x of full) { const m = c.move(x); if (m.to !== f.me.square || !m.captured) break; seq.push(x); val += (m.color === f.us ? 1 : -1) * VALUE[m.captured]; }
    const def = these(before, before.attackers(f.me.square, f.them).filter((q) => q !== f.me.square)), worst = Math.min(val, net);
    line = worst < val ? s.sans : seq; rule = RULE.square;
    text.push(`La case ${f.me.square} est contrôlée par ${names(def.length ? def : these(new Chess(f.fenAfter), [first.m.from]), pov)}. ${who} jouent ${san(full[0])} et ${piece} est pris${e}.`);
    if (worst < 0) text.push(bilan(worst)); else { text.push(`${T ? "Tu prends" : cap(us) + " prennent"} ${pts(gained)} et ${T ? "tu en rends" : "en rendent"} ${gained - worst} : ${worst === 0 ? "l'échange est égal" : `le gain se limite à ${pts(worst)}`}.`); rule = RULE.force; }
  } else if (net < 0) {
    const v = first.capture?.piece, was = v && before.get(v.square)?.color === f.us && hanging(fenBefore, f.us).some((h) => h.square === v.square), left = v && before.attackers(v.square, f.us).includes(f.m.from) && !new Chess(f.fenAfter).attackers(v.square, f.us).includes(f.m.to);
    if (v && left) { text.push(`En quittant ${f.m.from}, ${piece} ne défend plus ${nm(v, pov)}. ${who} jouent ${san(full[0])}.`); rule = RULE.guard; }
    else if (v && was) { text.push(`${cap(nm(v, pov))} était déjà attaqué${G[v.type][1] ? "e" : ""} avant ce coup, et ${san(f.m.san)} ne ${G[v.type][1] ? "la" : "le"} sauve pas. ${who} jouent ${san(full[0])}.`); rule = RULE.left; }
    else {
      text.push(`${who} répondent ${san(full[0])}.`, ...whyGood(f.fenAfter, full[0], { pov, rest: full.slice(1) }).filter((x) => !/coup légal|réponses légales|^Échec :|^Ce coup ne donne|^Il (amène|prépare)|^Après \d/.test(x)).slice(0, 2));
      if (first.fork.length) rule = RULE.fork; else if (first.pin || first.skewer) rule = RULE.pin; else if (v) rule = RULE.left;
    }
    if (line.length > 1) text.push(`Suite : ${numbered(line, n0)}.`); text.push(bilan(net));
  } else {
    rule = RULE.force; line = full.slice(0, 1);
    const danger = hanging(f.fenAfter, f.them).filter((h) => h.type !== "p"), after = hanging(first.fenAfter, f.them).filter((h) => h.type !== "p"), h = danger[0];
    if (f.check) text.push(`C'est un échec, mais il se pare : ${SIDE[f.them]} jouent ${san(full[0])}${f.replies.length > 1 ? ` (${f.replies.length} réponses légales)` : ""}.`);
    else if (first.capture) { line = s.sans.length ? s.sans : full.slice(0, 1); text.push(`${f.capture ? `${T ? "Tu prends" : cap(us) + " prennent"} ${nm(f.capture.piece, pov)} (${pts(VALUE[f.capture.piece.type])}). ` : ""}${who} répondent ${san(full[0])} et prennent ${nm(first.capture.piece, pov)} (${pts(VALUE[first.capture.piece.type])}).`); if (line.length > 1) text.push(`Suite : ${numbered(line, n0)}.`); text.push(net === 0 ? "Bilan : le matériel reste égal, donc ce coup ne gagne rien." : bilan(net)); }
    else if (net > 0) text.push(`${T ? "Tu gagnes" : cap(us) + " gagnent"} ${pts(net)}, mais ce coup ne force rien : ${SIDE[f.them]} répondent ${san(full[0])}.`);
    else text.push(`Ce coup ne donne ni échec ni gain de matériel. ${who} ont ${nb(f.replies.length, "coup possible", "coups possibles")} et répondent ${san(full[0])}.`);
    if (first.capture && !f.check) { /* bilan déjà donné */ }
    else if (h && !after.length) text.push(`${cap(nm({ ...h, color: f.them }, pov))} était attaqué${G[h.type][1] ? "e" : ""}. Après ${san(full[0])}, ${G[h.type][1] ? "elle" : "il"} ne peut plus être gagné${G[h.type][1] ? "e" : ""}.`);
    else if (!after.length && T) text.push("Après cette réponse, aucune pièce adverse n'est en prise.");
    if (first.mateThreat) text.push(`${who} menacent ensuite ${san(first.mateThreat)}.`);
  }
  if (good?.pct !== undefined && good.pct - good.now >= 5) text.push(`Espérance de gain : ${Math.round(good.now)} % avec ce coup, ${Math.round(good.pct)} % avec ${good.name ?? "la solution"}.`);
  return { text, line, reply, rule };
}

/** Coups à examiner en premier : échecs, prises. */
export function candidates(fen: string): { total: number; checks: Move[]; captures: Move[] } {
  const all = new Chess(fen).moves({ verbose: true }), seen = new Set(), one = all.filter((m) => { const k = m.from + m.to; if (seen.has(k)) return false; seen.add(k); return true; });
  return { total: one.length, checks: one.filter((m) => /[+#]/.test(m.san)), captures: one.filter((m) => m.captured) };
}

/** Effet positionnel d'un coup : développement, centre, lignes ouvertes, attaques et défenses. */
export function purpose(fenBefore: string, sanMove: string, { pov, short = false }: { pov?: Pov; short?: boolean } = {}): string[] {
  const f = facts(fenBefore, sanMove), { m, me, us, them } = f, before = new Chess(fenBefore), c = new Chess(f.fenAfter), out: string[] = [], home = us === "w" ? "1" : "8";
  if (m.flags.includes("k") || m.flags.includes("q")) { const short0 = m.flags.includes("k"); out.push(`${short0 ? "Petit" : "Grand"} roque : ${us === pov ? "ton" : "le"} roi passe en ${m.to}, derrière ses pions, et ${us === pov ? "ta" : "la"} tour arrive en ${short0 ? "f" : "d"}${home}.`); }
  else {
    if ("nb".includes(m.piece) && m.from[1] === home) out.push(`Développe ${nm({ type: m.piece, color: us, square: null }, pov)}.`);
    if (f.capture && !f.lostHere && !f.capture.defenders.length) out.push(`Prend ${nm(f.capture.piece, pov)}.`); else if (f.capture) out.push(`Prend ${nm(f.capture.piece, pov)}${f.capture.net === 0 ? ", et l'échange est équilibré" : ""}.`);
    const centre: Square[] = ["d4", "e4", "d5", "e5"], ctrl = centre.filter((s) => c.attackers(s, us).includes(m.to) && !(before.attackers(s, us).includes(m.from)));
    if (m.piece === "p" && centre.includes(m.to)) out.push(`Occupe ${m.to}, une case centrale${ctrl.length ? `, et contrôle ${list(ctrl)}` : ""}.`); else if (ctrl.length) out.push(`Contrôle ${list(ctrl)}.`);
  }
  if (f.check && !f.mate) out.push("Donne échec.");
  const hits = (ch: Chess, sq: Square, col: Color) => sq !== m.from && ch.attackers(sq, col).includes(m.to), foes = pieces(c, them).filter((p) => p.type !== "k" && hits(c, p.square, us) && !before.attackers(p.square, us).includes(m.from));
  if (foes.length) out.push(`Attaque ${names(foes.sort((a, b) => VALUE[b.type] - VALUE[a.type]).slice(0, 2), pov)}.`);
  const helped = pieces(c, us).filter((p) => p.square !== m.to && p.type !== "k" && c.attackers(p.square, them).length && hits(c, p.square, us) && !before.attackers(p.square, us).includes(m.from));
  if (helped.length) out.push(`Défend ${names(helped.sort((a, b) => VALUE[b.type] - VALUE[a.type]).slice(0, 2), pov)}.`);
  if (f.escape) out.push(`Met ${nm({ ...me, square: null }, pov)} à l'abri.`);
  // Pièces à longue portée dont le départ du coup augmente la mobilité depuis leur case initiale.
  const reach = (fen: string) => { const t = withTurn(fen, us), o = new Map<Square, number>(); if (t) for (const q of t.moves({ verbose: true })) o.set(q.from, (o.get(q.from) ?? 0) + 1); return o; }, a = reach(fenBefore), b = reach(f.fenAfter);
  const freed = pieces(c, us).filter((p) => p.square !== m.to && "bq".includes(p.type) && p.square[1] === home && !a.get(p.square) && b.get(p.square)); if (freed.length && !m.flags.match(/[kq]/)) out.push(`Ouvre une ligne pour ${names(freed, pov)}.`);
  if (f.pin && !short) out.push(`Cloue ${nm(f.pin.first, pov)} sur ${nm(f.pin.behind, pov)}.`);
  if (f.mateThreat) out.push(`Menace ${san(f.mateThreat)}.`);
  if (!out.length) out.push(m.piece === "p" ? `Avance ${nm({ ...me, type: "p", square: null }, pov)} en ${m.to}.` : `Replace ${nm({ ...me, square: null }, pov)} en ${m.to}.`);
  return out;
}

const ORD = (n: number): string => (n === 1 ? "1re" : n + "e");
/**
 * Raisons propres aux finales (sept pièces au plus) : opposition, chemin du pion, barrage d'une tour, cases du roi adverse.
 * Renvoie une liste vide si aucune ne s'applique.
 */
export function endgameWhy(fenBefore: string, sanMove: string, { pov }: { pov?: Pov } = {}): string[] {
  const c = new Chess(fenBefore), m = c.move(sanMove), us = m.color, them = us === "w" ? "b" : "w", out: string[] = [], sq = at;
  if (c.isGameOver() || c.board().flat().filter(Boolean).length > 7) return out;
  const all = pieces(c, us), foe = pieces(c, them), K = xy(kingOf(c, them)), k = xy(kingOf(c, us)), mine = us === pov, their = mine ? (them === "w" ? "Le roi blanc" : "Le roi noir") : "Ton roi", dx = Math.abs(K[0] - k[0]), dy = Math.abs(K[1] - k[1]);
  const le = (q: Placed) => ((q.color === pov) ? "ton pion " : "le pion ") + q.square, du = (q: Placed) => (q.color === pov ? "de " : "du ") + (q.color === pov ? "ton pion " : "pion ") + q.square, path = (p: { square: Square; color: Color }): Square[] => { const [x, y] = xy(p.square), d = p.color === "w" ? 1 : -1, r: Square[] = []; for (let i = y + d; i >= 0 && i < 8; i += d) r.push(sq(x, i)!); return r; };
  if (m.piece === "k") {
    if (((dx === 2 && dy === 0) || (dx === 0 && dy === 2)) && foe.every((q) => "kp".includes(q.type)) && (all.length > 1 || foe.length > 1) && !(all.length === 1 && foe.every((q) => q.type === "k"))) out.push(`Prend l'opposition : une seule case sépare les rois et c'est ${them === "w" ? "aux Blancs" : "aux Noirs"} de jouer, donc de céder le passage.`);
    for (const p of all.filter((q) => q.type === "p")) { const ahead = path(p), near = ahead.filter((s) => { const [x, y] = xy(s); return Math.max(Math.abs(x - k[0]), Math.abs(y - k[1])) === 1; }); if (near.length) out.push(`Contrôle ${list(near)}, sur le chemin ${du(p)}.`); else if (c.attackers(p.square, us).includes(m.to)) out.push(`Protège ${le(p)}.`); }
    for (const p of foe.filter((q) => q.type === "p")) { const i = path(p).indexOf(m.to); if (i >= 0) out.push(i ? `Se place sur le chemin ${du(p)}.` : `Bloque ${le(p)} : il ne peut plus avancer.`); else if (c.attackers(p.square, us).includes(m.to)) out.push(`Attaque ${le(p)}.`); }
  }
  const far = (a: XY, b: XY) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  if (m.promotion) out.push(`Promotion : ${mine ? "ton" : "le"} pion devient une ${m.promotion === "q" ? "dame" : m.promotion === "r" ? "tour" : "autre pièce"}.`);
  else if (m.piece === "p") {
    const p: Placed = { type: "p", square: m.to, color: us }, n = path(p).length, end = xy(path(p).at(-1) ?? m.to), free = path(p).every((s) => !c.get(s)) && foe.every((q) => q.type !== "p" || Math.abs(xy(q.square)[0] - xy(m.to)[0]) > 1 || (us === "w" ? xy(q.square)[1] <= xy(m.to)[1] : xy(q.square)[1] >= xy(m.to)[1]));
    if (free) out.push(`${mine ? "Ton" : "Le"} pion est à ${n} coup${n > 1 ? "s" : ""} de la promotion.`); if (free && foe.every((q) => "kp".includes(q.type)) && far(K, end) > n + 1) out.push(`${their} est hors du carré : il ne peut plus rattraper ${mine ? "ton" : "le"} pion.`);
  }
  if ((m.promotion || m.piece) === "r") {
    const [x, y] = xy(m.to), sees = (s: Square | null) => s !== null && c.attackers(s, us).includes(m.to);
    if (Math.abs(K[1] - y) === 1 && [-1, 0, 1].every((d) => !sq(K[0] + d, y) || sq(K[0] + d, y) === m.to || sees(sq(K[0] + d, y)))) out.push(`${mine ? "Ta" : "La"} tour contrôle la ${ORD(y + 1)} rangée : ${their.toLowerCase()} ne peut pas y entrer.`);
    else if (Math.abs(K[0] - x) === 1 && [-1, 0, 1].every((d) => !sq(x, K[1] + d) || sq(x, K[1] + d) === m.to || sees(sq(x, K[1] + d)))) out.push(`${mine ? "Ta" : "La"} tour contrôle la colonne ${"abcdefgh"[x]} : ${their.toLowerCase()} ne peut pas y entrer.`);
  }
  if (foe.length === 1 && !c.isCheck()) { const to = c.moves({ verbose: true }).map((r) => r.to); if (to.length && to.length <= 3) out.push(`${their} n'a plus ${to.length === 1 ? "qu'une case" : `que ${to.length} cases`} : ${list(to)}.`); }
  // Coup de roi sans effet direct : vers quoi se dirige-t-il ?
  if (!out.length && m.piece === "k" && (all.length > 1 || foe.some((q) => q.type === "p"))) {
    const from = xy(m.from), pawn = [...all, ...foe].find((q) => q.type === "p" && far(k, xy(q.square)) < far(from, xy(q.square))), mid = (z: XY) => Math.max(Math.abs(z[0] - 3.5), Math.abs(z[1] - 3.5)), who = mine ? "ton roi" : them === "w" ? "le roi noir" : "le roi blanc";
    if (pawn) out.push(`Rapproche ${who} ${du(pawn)}.`); else if (far(k, K) < far(from, K)) out.push(`Rapproche ${who} du roi adverse, pour limiter ses cases.`); else if (mid(k) < mid(from)) out.push(`Rapproche ${who} du centre.`);
  }
  return out;
}
