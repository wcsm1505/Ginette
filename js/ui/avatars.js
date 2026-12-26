// Portraits vectoriels paramétriques : chaque personnage est décrit par quelques attributs.
const BG = { ocre: "#e8b04a", brique: "#e07a55", petrole: "#58a5b1", prune: "#b48aba", mousse: "#a3b45a", ciel: "#86c1da", rose: "#ea9aa6", nuit: "#8b9dd4", sable: "#dfc49a", acier: "#9fb0c2", ia: "#62bcc8" }; // identiques aux « hue » de tint.js
const A = {
  leo: { bg: "ciel", skin: "#f0c5a0", hair: "#b5763a", style: "bowl", top: "#d9483b", kid: 1, mouth: "grin" },
  zoe: { bg: "rose", skin: "#8d5a3c", hair: "#2a1d18", style: "puffs", top: "#f0d060", kid: 1, mouth: "smile" },
  gaspard: { bg: "ocre", skin: "#f3cdb0", hair: "#d9a24a", style: "spiky", top: "#3c6a8c", kid: 1, mouth: "smirk", freckles: 1 },
  odette: { bg: "prune", skin: "#efc9b0", hair: "#e9e6e2", style: "bun", top: "#4b8077", glasses: "round", mouth: "smile", old: 1 },
  karim: { bg: "acier", skin: "#c98f63", hair: "#1e1a1a", style: "short", top: "#2b2f36", headphones: 1, mouth: "flat", stubble: 1 },
  lucie: { bg: "mousse", skin: "#f1c9ab", hair: "#a3472a", style: "bob", top: "#f1ece2", mouth: "smile" },
  tom: { bg: "petrole", skin: "#f0c4a2", hair: "#6b4a2f", style: "side", top: "#c7cdd1", mouth: "flat", hoodie: 1 },
  aicha: { bg: "ocre", skin: "#b97c52", hair: "#3f7680", style: "hijab", top: "#2f5560", mouth: "smile" },
  hugo: { bg: "brique", skin: "#f2cbae", hair: "#2b2220", style: "wild", top: "#1f2328", mouth: "smirk" },
  mei: { bg: "sable", skin: "#f0cda6", hair: "#1c1a1f", style: "long", top: "#a94438", mouth: "flat" },
  sacha: { bg: "nuit", skin: "#eec3a4", hair: "#7a5a3a", style: "short", top: "#7f8f50", beard: "#7a5a3a", mouth: "smile" },
  ravi: { bg: "mousse", skin: "#9a6540", hair: "#23191a", style: "side", top: "#e6e0d4", glasses: "square", mouth: "flat", mustache: 1 },
  clara: { bg: "acier", skin: "#f3cfb6", hair: "#d8b365", style: "pony", top: "#23384f", mouth: "smile" },
  diego: { bg: "brique", skin: "#c88d60", hair: "#241b18", style: "curly", top: "#f0e6d0", beard: "#241b18", mouth: "smirk" },
  nadia: { bg: "petrole", skin: "#e2b088", hair: "#3a2620", style: "bob", top: "#b8892f", glasses: "square", mouth: "flat" },
  viktor: { bg: "sable", skin: "#efc6a8", hair: "#8d8d8d", style: "balding", top: "#3a3f47", beard: "#9a9a9a", mouth: "flat", tie: "#8c2f2a", old: 1 },
  ingrid: { bg: "ciel", skin: "#f5d6c1", hair: "#e8d5a0", style: "braid", top: "#7c2f3d", mouth: "flat" },
  samuel: { bg: "ocre", skin: "#6b4630", hair: "#171313", style: "fade", top: "#27323d", glasses: "round", mouth: "flat", tie: "#d9a441" },
  anouk: { bg: "prune", skin: "#edbf9c", hair: "#191518", style: "pixie", top: "#101318", mouth: "smirk", earrings: 1 },
  ousmane: { bg: "nuit", skin: "#4f3324", hair: "#120e0e", style: "fade", top: "#efeae0", beard: "#120e0e", tie: "#3f7680", mouth: "flat" },
};
function hair(a) {
  const c = a.hair;
  return {
    back: { bob: `<path d="M26 46c0-20 10-28 22-28s22 8 22 28v18H26z" fill="${c}"/>`, long: `<path d="M25 46c0-20 10-29 23-29s23 9 23 29v36H25z" fill="${c}"/>`, pony: `<path d="M66 30c14 4 14 24 8 40-4-6-6-20-12-26z" fill="${c}"/>`, braid: `<path d="M64 52c8 4 8 12 4 18s-1 12-2 18c-6-4-8-12-6-18s-2-12 4-18z" fill="${c}"/>`, bun: `<circle cx="48" cy="15" r="9" fill="${c}"/>`, puffs: `<circle cx="25" cy="27" r="11" fill="${c}"/><circle cx="71" cy="27" r="11" fill="${c}"/>`, hijab: `<path d="M22 50c0-22 11-35 26-35s26 13 26 35c0 14 4 22 8 30H14c4-8 8-16 8-30z" fill="${c}"/>`, curly: `<g fill="${c}"><circle cx="31" cy="34" r="9"/><circle cx="65" cy="34" r="9"/></g>`, wild: `<path d="M24 44l-5-10 8-3-2-11 10 2 3-9 9 6 8-7 5 9 10-2-1 10 7 5-6 10z" fill="${c}"/>` }[a.style] ?? "",
    front: { bowl: `<path d="M29 45c-2-20 8-28 19-28s21 8 19 28c-3-8-6-10-9-11H38c-3 1-6 3-9 11z" fill="${c}"/>`, puffs: `<path d="M30 41c0-14 8-21 18-21s18 7 18 21c-6-9-12-11-18-11s-12 2-18 11z" fill="${c}"/>`, spiky: `<path d="M29 42l-2-12 6 1-1-10 8 5 4-9 6 8 7-7 1 9 8-2-2 9 4 8c-4-6-9-9-20-9s-15 4-19 9z" fill="${c}"/>`, bun: `<path d="M29 44c0-16 8-23 19-23s19 7 19 23c-4-9-10-13-19-14-9 1-15 5-19 14z" fill="${c}"/>`, short: `<path d="M29 43c-1-18 8-25 19-25s20 7 19 25l-3-9c-9 0-22-1-26-5-3 3-7 6-9 14z" fill="${c}"/>`, bob: `<path d="M28 48c-1-20 8-29 20-29s21 9 20 29c-3-9-6-14-10-16-8 4-19 4-23 2-3 3-5 7-7 14z" fill="${c}"/>`, side: `<path d="M29 43c-2-17 6-26 20-26 12 0 19 8 18 26-1-6-3-9-5-11-10 1-18-1-23-5-5 4-8 8-10 16z" fill="${c}"/>`, hijab: `<path d="M27 50c0-17 9-28 21-28s21 11 21 28c0-14-9-20-21-20s-21 6-21 20z" fill="${c}"/><path d="M29 56c4 12 11 17 19 17s15-5 19-17c4 10 5 17 3 24H26c-2-7-1-14 3-24z" fill="${c}"/>`, wild: `<path d="M29 42c2-12 10-18 19-18s17 6 19 18c-5-5-7-8-12-8 0 0-4 3-9 3-4 0-6-3-6-3-4 0-7 3-11 8z" fill="${c}"/>`, long: `<path d="M28 50c-1-22 8-31 20-31s21 9 20 31c-2-10-4-15-7-17H35c-3 2-5 7-7 17z" fill="${c}"/>`, pony: `<path d="M29 43c0-16 8-24 19-24s19 8 19 24c-4-8-9-12-19-13-10 1-15 5-19 13z" fill="${c}"/>`, curly: `<g fill="${c}"><circle cx="36" cy="26" r="8"/><circle cx="48" cy="22" r="9"/><circle cx="60" cy="26" r="8"/><circle cx="31" cy="36" r="5"/><circle cx="65" cy="36" r="5"/></g>`, balding: `<path d="M29 46c-3-8-2-15 2-19 1 6 0 12-2 19zM67 46c3-8 2-15-2-19-1 6 0 12 2 19z" fill="${c}"/>`, braid: `<path d="M29 44c-1-17 8-25 19-25s20 8 19 25c-4-10-12-14-21-15-8 2-14 6-17 15z" fill="${c}"/>`, fade: `<path d="M30 38c0-13 8-19 18-19s18 6 18 19c-3-6-6-8-9-8H39c-3 0-6 2-9 8z" fill="${c}"/>`, pixie: `<path d="M28 46c-2-19 8-28 21-28 12 0 19 8 18 26-2-5-5-8-7-9-9 3-19 1-22-1 0 5-6 7-10 12z" fill="${c}"/>` }[a.style] ?? "",
  };
}
const shade = (hex, k) => "#" + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("");
function person(a) {
  const H = hair(a), y = a.kid ? 2 : 0, sk = a.skin, dk = shade(sk, 0.82), ink = "#22191a";
  const mouth = { smile: `<path d="M41 58q7 6 14 0" fill="none"`, grin: `<path d="M40 57q8 9 16 0z" fill="#fff"`, smirk: `<path d="M42 59q7 2 12-3" fill="none"`, flat: `<path d="M42 59h12" fill="none"` }[a.mouth];
  return `<rect width="96" height="96" fill="${BG[a.bg]}"/>${H.back}
  <path d="M14 96c2-17 15-22 34-22s32 5 34 22z" fill="${a.top}"/>${a.hoodie ? `<path d="M32 77c6 8 26 8 32 0l4 4c-8 12-32 12-40 0z" fill="${shade(a.top, 0.84)}"/>` : ""}
  ${a.tie ? `<path d="M38 75l10 9 10-9 3 3-13 12-13-12z" fill="#fff"/><path d="M45 84h6l3 12H42z" fill="${a.tie}"/>` : ""}
  <path d="M40 62h16v12q-8 8-16 0z" fill="${dk}"/><g transform="translate(0 ${y})">
  <ellipse cx="29.500" cy="46" rx="3.500" ry="5" fill="${dk}"/><ellipse cx="66.500" cy="46" rx="3.500" ry="5" fill="${dk}"/>
  <path d="M30 42c0-14 8-20 18-20s18 6 18 20c0 16-7 26-18 26s-18-10-18-26z" fill="${sk}"/>
  ${a.beard ? `<path d="M30 46c1 16 7 24 18 24s17-8 18-24c-2 6-5 8-8 8-4-3-16-3-20 0-3 0-6-2-8-8z" fill="${a.beard}"/>` : ""}${a.stubble ? `<path d="M31 50c2 12 8 18 17 18s15-6 17-18c-3 5-6 5-8 5-4-2-14-2-18 0-2 0-5 0-8-5z" fill="${a.hair}" opacity=".22"/>` : ""}
  ${a.old ? `<path d="M36 52l-3 3M60 52l3 3" stroke="${dk}" stroke-width="1.500" stroke-linecap="round"/>` : ""}
  <circle cx="40.500" cy="45" r="2.300" fill="${ink}"/><circle cx="55.500" cy="45" r="2.300" fill="${ink}"/>
  <path d="M36.500 39.500q4-2.500 8-.5M51.500 39q4-2 8 .5" stroke="${a.old ? shade(a.hair, 0.8) : ink}" stroke-width="1.900" fill="none" stroke-linecap="round"/>
  <path d="M48 46l-2 6h3.500" fill="none" stroke="${dk}" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/>
  ${a.mustache ? `<path d="M40 56q8-5 16 0-8 1-16 0z" fill="${a.hair}"/>` : ""}${mouth} stroke="${a.beard ? "#f3d9c8" : ink}" stroke-width="1.900" stroke-linecap="round"/>
  ${a.freckles ? `<g fill="${dk}"><circle cx="37" cy="51" r="1"/><circle cx="40" cy="53" r="1"/><circle cx="59" cy="51" r="1"/><circle cx="56" cy="53" r="1"/></g>` : ""}
  ${H.front}${a.glasses === "round" ? `<g fill="#ffffff33" stroke="${ink}" stroke-width="1.700"><circle cx="40.500" cy="45.500" r="6.500"/><circle cx="55.500" cy="45.500" r="6.500"/><path d="M47 45h2"/></g>` : a.glasses ? `<g fill="#ffffff33" stroke="${ink}" stroke-width="1.700"><rect x="33.500" y="40.500" width="13" height="9.500" rx="2"/><rect x="49.500" y="40.500" width="13" height="9.500" rx="2"/><path d="M46.500 44h3"/></g>` : ""}
  ${a.headphones ? `<path d="M28 44c-1-32 41-32 40 0" fill="none" stroke="#e9e4da" stroke-width="4"/><rect x="23.500" y="40" width="8" height="14" rx="4" fill="#e9e4da"/><rect x="64.500" y="40" width="8" height="14" rx="4" fill="#e9e4da"/>` : ""}
  ${a.earrings ? `<circle cx="29.500" cy="54" r="2" fill="#e0ac4f"/><circle cx="66.500" cy="54" r="2" fill="#e0ac4f"/>` : ""}</g>`;
}
const CAT = `<rect width="96" height="96" fill="${BG.sable}"/><path d="M20 96c0-20 12-28 28-28s28 8 28 28z" fill="#5b5148"/><path d="M22 20l14 12h24l14-12c4 14 4 26 0 34-4 12-14 18-26 18s-22-6-26-18c-4-8-4-20 0-34z" fill="#6d6157"/><path d="M27 28l7 7-8 6zM69 28l-7 7 8 6z" fill="#d58a94"/><ellipse cx="38" cy="48" rx="6" ry="6.500" fill="#d9d65a"/><ellipse cx="58" cy="48" rx="6" ry="6.500" fill="#d9d65a"/><ellipse cx="38" cy="48" rx="1.800" ry="5.500" fill="#1b1614"/><ellipse cx="58" cy="48" rx="1.800" ry="5.500" fill="#1b1614"/><path d="M45 57h6l-3 3.500z" fill="#d58a94"/><path d="M48 60.500q-3 5-7 3M48 60.500q3 5 7 3M32 58l-14-3M32 61l-13 3M64 58l14-3M64 61l13 3" stroke="#e9e1d6" stroke-width="1.500" fill="none" stroke-linecap="round"/><path d="M42 32l2 7M48 31v8M54 32l-2 7" stroke="#4c433b" stroke-width="3" stroke-linecap="round"/>`;
const AI = `<rect width="96" height="96" fill="${BG.ia}"/><g fill="none" stroke="#0f5560" stroke-width="1.500" opacity=".5"><circle cx="48" cy="46" r="38"/><circle cx="48" cy="46" r="31"/></g><path d="M16 96c4-14 14-20 32-20s28 6 32 20z" fill="#d9e6e6"/><path d="M30 44c0-15 7-23 18-23s18 8 18 23c0 17-7 27-18 27s-18-10-18-27z" fill="#e9f1f0"/><path d="M26 46c-3-24 8-34 22-34s25 10 22 34l-7-8H33z" fill="#3f7680"/><path d="M48 6c14 0 24 8 27 22-8-9-17-12-27-12z" fill="#e5322d"/><path d="M33 38h30v7l-9 1-3 14h-6l-3-14-9-1z" fill="#3f7680"/><circle cx="40.500" cy="42" r="2.500" fill="#9ff0f8"/><circle cx="55.500" cy="42" r="2.500" fill="#9ff0f8"/>`;
export const avatar = (id, size = 48) => `<svg class="avatar" viewBox="0 0 96 96" width="${size}" height="${size}" aria-hidden="true">${id === "moka" ? CAT : id === "athena" ? AI : A[id] ? person(A[id]) : `<rect width="96" height="96" fill="#8b98a5"/><circle cx="48" cy="38" r="16" fill="#fff"/><path d="M18 92c2-22 14-30 30-30s28 8 30 30z" fill="#fff"/>`}</svg>`;

/** Nom de la couleur de fond d'un personnage (voir tint.js). */
export const tintName = (id) => (id === "athena" ? "ia" : id === "moka" ? "sable" : A[id]?.bg ?? "acier");
/** Buste sans fond, à poser sur un aplat de la même couleur. */
export const bust = (id) => avatar(id, 200).replace(/<rect width="96" height="96" fill="#[0-9a-f]+"\/>/, "");
