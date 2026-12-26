// Couleur d'ambiance de l'écran. `hue` : aplat clair, toujours sous un texte noir (contraste ≥ 5).
// `deep` : bandeaux et boutons, toujours sous un texte blanc (contraste ≥ 5,3). Contrôlé par tests/data.test.mjs.
import { tintName } from "./avatars.js";
export const TINTS = {
  ocre: { hue: "#e8b04a", deep: "#9c5d12" }, brique: { hue: "#e07a55", deep: "#ad4527" }, petrole: { hue: "#58a5b1", deep: "#1f6876" }, prune: { hue: "#b48aba", deep: "#6f4377" }, mousse: { hue: "#a3b45a", deep: "#4e6d1a" },
  ciel: { hue: "#86c1da", deep: "#23708f" }, rose: { hue: "#ea9aa6", deep: "#ad4158" }, nuit: { hue: "#8b9dd4", deep: "#33467d" }, sable: { hue: "#dfc49a", deep: "#85602f" }, acier: { hue: "#9fb0c2", deep: "#47617e" }, ia: { hue: "#62bcc8", deep: "#0f5560" },
};
const SECTION = { jouer: "petrole", ouvertures: "prune", tactique: "brique", finales: "nuit", progres: "mousse", analyse: "mousse", methode: "mousse" };
function apply(t) {
  const st = document.documentElement.style; st.setProperty("--accent", t.deep); st.setProperty("--hue", t.hue);
  document.querySelector('meta[name="theme-color"]').content = t.deep;
}
export const tintSection = (view) => apply(TINTS[SECTION[view] ?? "petrole"]);
export const tintCharacter = (id) => apply(TINTS[tintName(id)]);
