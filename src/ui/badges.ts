// Pastilles et effets autour de la case du coup joué.
import { CLASSES } from "../core/classify.ts";
import type { Kind } from "../types.ts";

const T = (s: string, size = 15): string => `<text x="12" y="17.300" text-anchor="middle" font-family="STIX Two Text,Times New Roman,serif" font-weight="700" font-size="${size}" fill="#fff" letter-spacing="-.5">${s}</text>`;
const P = (d: string, w = 2.8): string => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const GLYPH: Record<Kind, string> = {
  brilliant: T("!!", 16), great: T("!", 16.5), best: '<path d="M12 5l2.150 4.550 4.950.650-3.620 3.420.920 4.900L12 16.100l-4.400 2.420.920-4.900L4.900 10.200l4.950-.650z" fill="#fff"/>',
  excellent: P("M7 12.400l3.400 3.500L17.200 8.500"), good: P("M7 12.400l3.400 3.500L17.200 8.500"), book: '<path d="M12 8c-1.500-1.100-3.600-1.500-6-1.500v9.500c2.400 0 4.500.400 6 1.500 1.500-1.100 3.600-1.500 6-1.500V6.500c-2.400 0-4.500.400-6 1.500z" fill="#fff"/><path d="M12 8.200v9" stroke="#b58863" stroke-width="1.300"/>',
  forced: '<rect x="7.500" y="7.500" width="9" height="9" rx="1" fill="none" stroke="#fff" stroke-width="2.400"/>', inaccuracy: T("?!", 14.5), mistake: T("?", 16), miss: P("M8 8l8 8M16 8l-8 8"), blunder: T("??", 15),
};
export const badgeSvg = (kind: Kind): string =>
  `<svg class="badge" viewBox="0 0 24 24" role="img" aria-label="${CLASSES[kind].label}"><circle cx="12" cy="12" r="11" fill="${CLASSES[kind].color}"/>${GLYPH[kind]}</svg>`;

const SPARKS: Partial<Record<Kind, number>> = { brilliant: 12, great: 8, best: 6, blunder: 8, miss: 6 };
/** Contenu de l'effet posé sur la case : halo, contour, éclats, pastille. */
export function fxHtml(kind: Kind): string {
  const n = SPARKS[kind] ?? 0;
  const bits = Array.from({ length: n }, (_, i) => `<i style="--a:${(360 / n) * i + 15}deg;--d:${(i % 3) * 60}ms"></i>`).join("");
  return `<b class="ring"></b><span class="bits">${bits}</span>${badgeSvg(kind)}`;
}
