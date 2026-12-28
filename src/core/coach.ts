// Explication complète d'un coup jugé, sous forme de rubriques : Pourquoi, Il fallait, À retenir.
import { isError } from "./classify.ts";
import { whyGood, whyBad, purpose, sanLine, type Rule } from "./teach.ts";
import type { Color, Kind, Verdict } from "../types.ts";
import { numbered, san } from "./notation.ts";

const squares = (t: string): string[] => t.match(/[a-h][1-8]/g) ?? [], PLAIN = /^Ce coup ne donne ni/;
/** Ajoute aux raisons les effets qui portent sur des cases dont elles ne parlent pas encore. */
const merge = (g: string[], e: string[]): string[] => { const said = new Set(g.flatMap(squares)); return [...g, ...e.filter((t) => !g.includes(t) && ( !squares(t).length || squares(t).some((q) => !said.has(q))))]; };
const plyOf = (fen: string): number => { const f = fen.split(" "); return (+f[5] - 1) * 2 + (f[1] === "b" ? 1 : 0); };
export const weak = (k: Kind): boolean => isError(k) || k === "inaccuracy";
/**
 * @param v verdict de judge() ; `pov` : couleur de l'élève, null pour une partie à laquelle il n'a pas joué ;
 * `quiz` : vrai si l'élève doit encore répondre à cette erreur adverse, on ne donne alors pas la solution.
 */
export interface Section { label: string; text: string[]; rule?: Rule }
export interface CoachOptions { pov?: Color | null; quiz?: boolean; hideBest?: boolean }
export function coach(v: Verdict, { pov = null, quiz = false, hideBest = false }: CoachOptions = {}): Section[] {
  const mine = v.color === pov, out: Section[] = [], effect = () => purpose(v.fenBefore, v.san, { pov });
  if (v.kind === "forced") return [{ label: "Pourquoi", text: ["C'est le seul coup légal de la position.", ...effect().slice(0, 2)] }];
  if (v.kind === "book") return [{ label: "Ouverture", text: [v.opening ? `${v.opening}.` : "Position connue de la théorie des ouvertures."] }, { label: "Effet du coup", text: effect() }];
  if (weak(v.kind)) {
    if (quiz) return [{ label: "À toi de chercher", text: ["Ce coup est une faute. Dans l'ordre : qu'est-ce que la pièce jouée ne défend plus ? Quels sont tes échecs ? Quelles sont tes prises ?"] }];
    const b = whyBad(v.fenBefore, v.san, v.reply ? [v.reply] : [], { pov, good: { pct: v.winBefore, now: v.winAfter, name: v.best && !hideBest ? san(v.best.san) : "le meilleur coup" } });
    out.push({ label: v.kind === "inaccuracy" ? "Pourquoi ce coup est imprécis" : "Pourquoi ce coup est mauvais", text: b.text });
    if (v.best) { const l = sanLine(v.fenBefore, v.pv, 5), g = whyGood(v.fenBefore, v.best.san, { pov, rest: l.slice(1) }); out.push({ label: `Il fallait jouer ${san(v.best.san)}`, text: [...g.slice(0, 3), l.length > 1 ? `Suite : ${numbered(l, plyOf(v.fenBefore))}.` : null].filter((x) => x !== null) }); }
    if (mine) out.push({ label: "À retenir", text: [], rule: b.rule });
    return out;
  }
  const g = whyGood(v.fenBefore, v.san, { pov, rest: v.isBest ? sanLine(v.fenBefore, v.pv, 5).slice(1) : [] }), e = effect();
  out.push({ label: v.kind === "best" || v.kind === "great" || v.kind === "brilliant" ? "Pourquoi ce coup est le bon" : "Ce que fait ce coup", text: (g.length > 2 ? g : PLAIN.test(g[0] ?? "") && e.length ? e : merge(g, e)).slice(0, 4) });
  if (v.kind === "brilliant") out.push({ label: "Pourquoi « brillant »", text: [v.text[0]] });
  if (v.kind === "great") out.push({ label: "Pourquoi « très bon »", text: [v.text[0]] });
  if (!v.isBest && v.best) out.push({ label: "Un peu plus précis", text: [`${san(v.best.san)}. ${better(v, v.best.san, pov).slice(0, 2).join(" ")}`] });
  return out;
}
/** Ce que le meilleur coup apporte, quand le coup joué n'est pas une faute. */
function better(v: Verdict, best: string, pov: Color | null): string[] { const g = whyGood(v.fenBefore, best, { pov, rest: sanLine(v.fenBefore, v.pv, 5).slice(1) }), e = purpose(v.fenBefore, best, { pov }); return PLAIN.test(g[0] ?? "") && e.length ? e : g; }
