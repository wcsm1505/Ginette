const FR = { N: "C", B: "F", R: "T", Q: "D", K: "R" };
let french = true;
export const setFrench = (v) => { french = v; };
/** SAN affichée : notation française (C F T D R) par défaut. */
export const san = (s) => (french ? s.replace(/[NBRQK]/g, (c) => FR[c]) : s);
/** Convertit une saisie française ou anglaise en SAN anglaise ; `legal` lève l'ambiguïté. */
export function moveLabel(ply, s) { return Math.floor(ply / 2) + 1 + (ply % 2 ? "… " : ". ") + san(s); }
export function numbered(sans, startPly) {
  return sans.map((s, i) => { const p = startPly + i; return (p % 2 === 0 ? Math.floor(p / 2) + 1 + ". " : i === 0 ? Math.floor(p / 2) + 1 + "… " : "") + san(s); }).join(" ");
}
/** Remplace les coups SAN écrits en anglais entre crochets : [Nf3] -> Cf3 */
// Le caractère U+2060 empêche une coupure de ligne entre « … » et le coup.
export const prose = (t) => t.replace(/\[([^\]]+)\]/g, (_, s) => san(s)).replace(/…(?=\S)/g, "…\u2060");
