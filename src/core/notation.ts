const FR: Record<string, string> = { N: "C", B: "F", R: "T", Q: "D", K: "R" };
let french = true;
export const setFrench = (v: boolean): void => { french = v; };
/** SAN affichée : notation française (C F T D R) par défaut. */
export const san = (s: string): string => (french ? s.replace(/[NBRQK]/g, (c) => FR[c]) : s);
/** Coup précédé de son numéro : « 3. Fc4 » ou « 3… Cf6 ». */
export function moveLabel(ply: number, s: string): string { return Math.floor(ply / 2) + 1 + (ply % 2 ? "… " : ". ") + san(s); }
export function numbered(sans: string[], startPly: number): string {
  return sans.map((s, i) => { const p = startPly + i; return (p % 2 === 0 ? Math.floor(p / 2) + 1 + ". " : i === 0 ? Math.floor(p / 2) + 1 + "… " : "") + san(s); }).join(" ");
}
/** Remplace les coups SAN écrits en anglais entre crochets : [Nf3] -> Cf3 */
// Le caractère U+2060 empêche une coupure de ligne entre « … » et le coup.
export const prose = (t: string): string => t.replace(/\[([^\]]+)\]/g, (_, s: string) => san(s)).replace(/…(?=\S)/g, "…\u2060");
