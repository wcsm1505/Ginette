// Portraits et planches : gravures de John Tenniel (domaine public, voir public/vendor/tenniel/SOURCE.md).
import { h } from "./dom.ts";
import { asset } from "../asset.ts";
import { CATERPILLAR, CHARACTERS, PROF } from "../core/characters.ts";

const source = (name: string): string => asset(`vendor/tenniel/${name}.webp`);
const engraved = new Set([...CHARACTERS.map((c) => c.id), PROF.id, CATERPILLAR.id]);
/** Le joueur et les adversaires extérieurs sont représentés par un pion. */
const pawn = (fill: string): string =>
  `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 10a5.500 5.500 0 00-4.300 8.900c-2.700 1.500-4.500 4.300-4.500 7.500 0 2.700 1.200 5 3.100 6.500-4 1.400-9.500 6-9.500 14.100h30.400c0-8.100-5.500-12.700-9.500-14.100a8.300 8.300 0 003.100-6.500c0-3.200-1.800-6-4.500-7.500A5.500 5.500 0 0024 10z" fill="${fill}" stroke="#111" stroke-width="1.800" stroke-linejoin="round" transform="translate(0 -3)"/></svg>`;

/** Portrait carré ; la taille est fixée par la feuille de style. `me` : le joueur. */
export function portrait(id: string | null): HTMLElement {
  if (id && engraved.has(id)) return h("span.pic", h("img", { src: source(id), alt: "", decoding: "async" }));
  return h("span.pic", { html: pawn(id === "me" ? "#fff" : "#111") });
}

/** Gravure entière d'un personnage. */
export const plate = (name: string, alt = ""): HTMLElement => h("figure.plate", h("img", { src: source(name), alt, decoding: "async" }));
/** Objet en couleur qui résume une section (voir public/vendor/objets/SOURCE.md). */
export const emblem = (section: string): HTMLElement => h("figure.plate.emblem", h("img", { src: asset(`vendor/objets/${section}.webp`), alt: "", decoding: "async" }));
export const fullPlate = (id: string): HTMLElement => plate(id + "-grand");
