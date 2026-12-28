// Ce qu'un personnage dit d'un coup jugé : les rubriques de coach.js, mises en phrases parlées.
import { coach, weak } from "./coach.ts";
import { voiced, written, type Actor } from "./speech.ts";
import type { Color, Verdict } from "../types.ts";
import { san } from "./notation.ts";

/**
 * @param v verdict ; `pov` : couleur de l'élève ; `speaker` : couleur du personnage s'il joue la partie, sinon null.
 * `full` : toute l'explication ; sinon une ou deux phrases.
 */
export interface TellOptions { pov?: Color | null; speaker?: Color | null; quiz?: boolean; full?: boolean }
export interface Told { pages: string[]; chapter: string | null }
export function tell(v: Verdict, { pov = null, speaker = null, quiz = false, full = false }: TellOptions = {}): Told {
  const mine = v.color === pov, actor: Actor = mine ? "tu" : v.color === speaker ? "je" : "il", say = (t: string, a: Actor = actor) => voiced(t, { speaker, actor: a });
  // Formes plus courtes à l'oral, et imparfait pour un coup qui n'a pas été joué.
  const brief = (t: string) => t.replace(/Ce coup ne donne ni échec ni gain de matériel\. (.+?) coups? possibles? et (réponds|répond|répondent) /, (_, s: string, r: string) => `Ce coup ne force rien. ${/^J'ai/.test(s) ? "Je" : /^Tu as/.test(s) ? "Tu" : s.replace(/ ont.*/, "")} ${r} `).replace(/^Ce coup ne donne ni échec ni prise\. /, "");
  const past = (t: string) => t.replace(/\b(Je|Tu) prends\b/g, "$1 prenais").replace(/J'échange\b/g, "J'échangeais").replace(/\bTu échanges\b/g, "Tu échangeais");
  const out: string[][] = []; let chapter: string | null = null;
  for (const b of coach(v, { pov, quiz })) {
    const text = b.text.filter((t) => !written(t));
    if (v.best && b.label.startsWith("Il fallait")) { const s = san(v.best.san); out.push([`${mine || actor === "il" ? "Il fallait jouer" : "J'aurais dû jouer"} ${s}.`, ...text.map((t) => past(brief(say(t, "il"))))]); }
    else if (v.best && b.label.startsWith("Un peu plus")) { const s = san(v.best.san), rest = text.join(" ").replace(s + ".", "").trim(); out.push([`${s} était un peu plus précis.`, past(say(rest, "il"))]); }
    else if (b.rule) { chapter = b.rule[1] ?? null; out.push([`À retenir : ${b.rule[0].charAt(0).toLowerCase()}${b.rule[0].slice(1)}`]); }
    else if (text.length) out.push(text.map((t) => brief(say(t))));
  }
  if (full) return { pages: out.map((x) => x.filter(Boolean).join(" ")), chapter };
  const first = v.kind === "book" ? out.at(-1) : out[0], n = weak(v.kind) ? 3 : 1;
  return { pages: first ? [first.slice(0, n).join(" ")] : [], chapter };
}
