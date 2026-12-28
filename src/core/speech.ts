// Met les explications de teach.js dans la bouche d'un personnage : « Les Noirs répondent Cf6 » devient « Je réponds Cf6 ».
// Seules les formes connues sont converties ; une phrase non reconnue reste telle quelle.
import type { Color } from "../types.ts";

/** Sujet des phrases sans sujet : le personnage, l'élève ou le coup. */
export type Actor = "je" | "tu" | "il";
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
// Verbe à la 3e personne du pluriel -> [je, tu].
const PLURAL: Record<string, [je: string, tu: string]> = {
  ont: ["ai", "as"], répondent: ["réponds", "réponds"], jouent: ["joue", "joues"], gagnent: ["gagne", "gagnes"], prennent: ["prends", "prends"], échangent: ["échange", "échanges"], rendent: ["rends", "rends"], reprennent: ["reprends", "reprends"],
  défendent: ["défends", "défends"], interposent: ["interpose", "interposes"], sauvent: ["sauve", "sauves"], menacent: ["menace", "menaces"], doivent: ["dois", "dois"], peuvent: ["peux", "peux"], perdent: ["perds", "perds"], donnent: ["donne", "donnes"], sont: ["suis", "es"], choisissent: ["choisis", "choisis"], laissent: ["laisse", "laisses"], mettent: ["mets", "mets"], parent: ["pare", "pares"], bloquent: ["bloque", "bloques"], attaquent: ["attaque", "attaques"],
};
// Premier verbe d'une phrase sans sujet (« Contrôle e4 ») -> [je, tu, il].
const LEAD: Record<string, [je: string, tu: string]> = {
  Contrôle: ["contrôle", "contrôles"], Attaque: ["attaque", "attaques"], Défend: ["défends", "défends"], Développe: ["développe", "développes"], Occupe: ["occupe", "occupes"], Ouvre: ["ouvre", "ouvres"], Met: ["mets", "mets"], Prend: ["prends", "prends"],
  Replace: ["replace", "replaces"], Avance: ["avance", "avances"], Cloue: ["cloue", "cloues"], Rapproche: ["rapproche", "rapproches"], Donne: ["donne", "donnes"], Protège: ["protège", "protèges"], Prépare: ["prépare", "prépares"], Recule: ["recule", "recules"],
};
const ELIDE = /^[aeéèêiouh]/i, je = (v: string): string => (ELIDE.test(v) ? "j'" + v : "je " + v), W = "(?<![\\p{L}'])", E = "(?![\\p{L}])", re = (s: string, f = "gu") => new RegExp(s, f);
const P = "(pion|cavalier|fou|roi)", Q = "(tour|dame)", ADJ = "(?! (?:noire?|blanche?|adverse)(?!\\p{L}))";
/**
 * @param t phrase de teach.js, écrite avec `pov` = couleur de l'élève
 * @param o speaker : couleur du personnage qui parle, ou null s'il ne joue pas ; actor : « je », « tu » ou « il » (le coup) pour les phrases sans sujet
 */
export interface VoicedOptions { speaker?: Color | null; actor?: Actor }
export const voiced = (t: string, o?: VoicedOptions): string => t.split(SENT).map((s) => one(s, o)).join(" ");
// Tournures où « le roi » désigne le roi attaqué, quel que soit son camp.
const NEUTRAL = /(?:sur le|attaquent le|contact du|mettent le|mets le) roi|Fuite : le roi/g;
function one(t: string, { speaker = null, actor = "tu" }: VoicedOptions = {}): string {
  const k = actor === "je" ? 0 : 1, lead = /^(\p{Lu}\p{Ll}+)(?= )/u.exec(t)?.[1] ?? "";
  if (LEAD[lead] && !new RegExp(`^${lead} (?:de|et) `).test(t)) {
    const v = actor === "il" ? lead.toLowerCase() : LEAD[lead][k]; t = cap(actor === "je" ? je(v) : `${actor} ${v}`) + t.slice(lead.length);
    if (actor === "tu") t = t.replace(/ et contrôle /, " et contrôles ");
  }
  if (!speaker) return t;
  const his = actor === "tu" ? ["Mon", "mes"] : ["Ton", "tes"]; t = t.replace(/^Fuite : le roi est en (..)\./, `${his[0]} roi, en $1, n'a aucune case.`).replace("ses propres pièces", his[1] + " propres pièces");
  const mine = speaker === "w" ? "Blancs" : "Noirs", yours = speaker === "w" ? "Noirs" : "Blancs", adj = speaker === "w" ? "blanc" : "noir";
  t = t.replace(NEUTRAL, (x) => x.replace("roi", "r\u0001i"));
  // Pièces du personnage : teach.js les nomme « le », « la », et celles de l'élève « ton », « ta ».
  t = t.replace(re(`${W}([Ll])e ${P}${E}${ADJ}`), (_, l: string, p: string) => (l === "L" ? "Mon " : "mon ") + p).replace(re(`${W}([Ll])a ${Q}${E}${ADJ}`), (_, l: string, p: string) => (l === "L" ? "Ma " : "ma ") + p)
    .replace(re(`${W}([Dd])u ${P}${E}${ADJ}`), (_, d: string, p: string) => `${d}e mon ${p}`).replace(re(`${W}([Aa])u ${P}${E}${ADJ}`), (_, a: string, p: string) => `${a === "A" ? "À" : "à"} mon ${p}`)
    .replace(re(`${W}([Ll])e roi (?:adverse|${adj})${E}`), (_, l: string) => (l === "L" ? "Mon roi" : "mon roi")).replace(re(`${W}du roi (?:adverse|${adj})${E}`), "de mon roi");
  t = t.replace(re(`l'espérance de gain des ${mine}`), "mon espérance de gain").replace(re(`l'espérance de gain des ${yours}`), "ton espérance de gain").replace(re(`pour les ${mine}`), "pour moi").replace(re(`pour les ${yours}`), "pour toi")
    .replace(re(`aux ${mine} de jouer`), "à moi de jouer").replace(re(`aux ${yours} de jouer`), "à toi de jouer");
  // Camps sujets d'un verbe : le verbe et ceux qui lui sont coordonnés changent de personne.
  const parts = t.split(re(`(${W}[Ll]es (?:${mine}|${yours})${E})`, "u"));
  let out = parts[0];
  for (let i = 1; i < parts.length; i += 2) {
    const first = parts[i].endsWith(mine), n = first ? 0 : 1; let rest = parts[i + 1], hit = false;
    const neg = /^ (?:ne |n')/.test(rest); rest = rest.replace(/ n'ont (?=que?|qu'|aucun|pas)/g, " n'" + PLURAL.ont[n] + " ").replace(/^ ne sont /, " ne " + PLURAL.sont[n] + " "); hit = neg;
    rest = rest.replace(re(`${W}(${Object.keys(PLURAL).join("|")})${E}`), (v) => { hit = true; return PLURAL[v][n]; }).replace(/ leur seul/g, first ? " mon seul" : " ton seul");
    if (!hit) { out += parts[i] + parts[i + 1]; continue; }
    rest = rest.replace(/ : ils (\p{L}+)/gu, (_, v: string) => " : " + (first ? je(v) : "tu " + v));
    const body = rest.replace(/^ /, ""), subj = first ? (neg ? "je " + body : je(body)) : "tu " + body, start = /^L/.test(parts[i]);
    out += (/[(\p{L}]$/u.test(out) ? " " : "") + (start ? cap(subj) : subj);
  }
  return out.replace(/\u0001/g, "o").replace(/ {2,}/g, " ");
}
// Verbes par lesquels commencent les notes d'ouverture (« Développe le cavalier et contrôle e4. »), à la 3e personne.
const NOTE = new Set("développe attaque protège prépare échange reprend contrôle occupe prend ouvre empêche récupère menace défend gagne vise cloue soutient chasse supprime évite libère laisse accepte force donne offre garde pare sort met frappe propose bloque consolide tient limite retire surveille freine provoque ferme attire renouvelle néglige affaiblit crée rend avance transpose quitte fixe anticipe tente oppose rompt répond exploite neutralise tend copie perd demande verrouille commence oblige centralise achève complète relie active répète conserve place renforce sacrifie abandonne déplace ramène recule".split(" "));
const IRR: Record<string, string> = { reprend: "reprends", prend: "prends", défend: "défends", rend: "rends", répond: "réponds", tend: "tends", perd: "perds", met: "mets", sort: "sors", tient: "tiens", soutient: "soutiens", rompt: "romps", affaiblit: "affaiblis" };
const person = (v: string, tu: boolean): string => IRR[v] ?? (tu ? v + "s" : v);
/** Note écrite sans sujet, dite par un personnage : « Développe… » devient « Tu développes… » ou « Je développe… ». `side` : camp qui joue le coup. */
export const noted = (t: string, actor: Actor, side?: Color | null): string => t.split(SENT).map((s, i) => note(s, actor, side, i)).join(" ");
function note(t: string, actor: Actor, side: Color | null | undefined, i: number): string {
  const camp = !side ? null : /^Les (Blancs|Noirs) (\p{Ll}+)ent(?= )/u.exec(t), own = camp && (camp[1] === "Blancs") === (side === "w") && NOTE.has(camp[2] + "e"), m = /^(\p{Lu}\p{Ll}+)(?= )/u.exec(t), v = own && camp ? camp[2] + "e" : m?.[1].toLowerCase();
  if (!v || (!own && (!NOTE.has(v) || /^\p{Lu}\p{Ll}+ (?:de|du|des) /u.test(t) || (i && /^(?:Offre|Garde|Force|Commence|Centre|Place)$/.test(m?.[1] ?? ""))))) return t;
  const tu = actor === "tu", from = own && camp ? camp[0].length : v.length, stop = t.search(/ (?:qui|que|où|dont|pour|afin|sans|comme) | : |[.!?](?: |$)/), end = stop < 0 ? t.length : stop, one = (w: string) => (own ? w.replace(/ent$/, "e") : w);
  return cap(tu ? "tu " + person(v, true) : je(person(v, false))) + t.slice(from, end).replace(/(, | et | puis | ; )(\p{Ll}+)(?= )/gu, (x, sep: string, w: string) => (NOTE.has(one(w)) ? sep + person(one(w), tu) : x)) + t.slice(end);
}
/** Phrases qui n'ont pas leur place dans une bulle : statistiques et variantes écrites, montrées ailleurs. */
export const written = (t: string): boolean => /^(Espérance de gain|Suite) :/.test(t);

const SENT = /(?<=[.!?…»])(?<!(?:^|[\s(])\d{1,3}\.)(?<!\d…)\s+(?=[A-ZÀÉÈÊÎÔ«])/u;
/** Découpe un texte en bulles d'environ `max` caractères, sans couper une phrase. */
export function pages(text: string, max = 135): string[] {
  const out: string[] = []; let cur = "";
  // Une énumération trop longue se coupe aux points-virgules.
  const cut = (s: string) => (s.length > max && s.includes(" ; ") ? s.split(" ; ").map((x, i, a) => cap(x) + (i < a.length - 1 ? "." : "")) : [s]);
  for (const s of text.split("|").flatMap((x) => [null, ...x.trim().split(SENT).flatMap(cut)])) {
    if (s === null) { if (cur) out.push(cur); cur = ""; continue; }
    if (cur && cur.length + s.length + 1 > max) { out.push(cur); cur = s; } else cur = cur ? cur + " " + s : s;
  }
  if (cur) out.push(cur); return out.map((x) => x.replace(/ (?=[:;?!%](\s|$)|»)|(?<=«) /g, "\u00a0"));
}
