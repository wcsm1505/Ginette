// Portraits et planches : gravures de John Tenniel (domaine public, voir vendor/tenniel/SOURCE.md).
import { h } from "./dom.ts";
import { asset } from "../asset.ts";
import { CHARACTERS, PROF, CATERPILLAR } from "../core/characters.ts";
const src = (name) => asset(`vendor/tenniel/${name}.webp`), known = new Set([...CHARACTERS.map((c) => c.id), PROF.id, CATERPILLAR.id]);
// Le joueur et les adversaires extérieurs sont représentés par un pion.
const PAWN = '<svg class="avatar" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill="#fff"/><path d="M24 10a5.500 5.500 0 00-4.300 8.900c-2.700 1.500-4.500 4.300-4.500 7.500 0 2.700 1.200 5 3.100 6.500-4 1.400-9.500 6-9.500 14.100h30.400c0-8.100-5.500-12.700-9.500-14.100a8.300 8.300 0 003.100-6.500c0-3.200-1.800-6-4.500-7.500A5.500 5.500 0 0024 10z" fill="FILL" stroke="#111" stroke-width="1.800" stroke-linejoin="round" transform="translate(0 -3)"/></svg>';
export const avatar = (id, size = 48) => (known.has(id) ? `<img class="avatar" src="${src(id)}" width="${size}" height="${size}" alt="" decoding="async">` : PAWN.replace("FILL", id === "me" ? "#fff" : "#111"));
/** Gravure entière d'un personnage ou d'une section. */
export const plate = (name, alt = "") => h("figure.plate", h("img", { src: src(name), alt, decoding: "async" }));
export const portrait = (id) => plate(id + "-grand");
