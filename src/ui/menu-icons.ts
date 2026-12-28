// Icônes du menu et des sous-menus : objets pleins et colorés, deux ou trois tons, lumière à gauche. Grille de 32.
const icon = (body: string): string => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
const p = (fill: string, d: string, more = ""): string => `<path fill="${fill}" d="${d}"${more}/>`;
const at = (x: number, y: number, scale: number, body: string, turn = 0): string => `<g transform="translate(${x} ${y}) scale(${scale}) rotate(${turn})">${body}</g>`;

/** Teintes d'un objet : face, ombre, reflet. */
type Tone = readonly [face: string, shade: string, shine: string];
const GREEN: Tone = ["#81b64c", "#5b9141", "#b3dc7c"], ORANGE: Tone = ["#fa7b32", "#d4541f", "#ffb27d"], BLUE: Tone = ["#2fb0e6", "#1584b8", "#93def9"];
const WHITE: Tone = ["#f4f7f9", "#b9c6cf", "#ffffff"], GOLD: Tone = ["#f9c933", "#d3971b", "#ffeb9c"], WOOD: Tone = ["#cf9358", "#935f36", "#efc592"];
const RED: Tone = ["#f0503c", "#b8301f", "#ff9b8c"], GREY: Tone = ["#a9b6bf", "#6c7a84", "#dfe7ec"], SKIN: Tone = ["#e8b48a", "#c0855a", "#f8d5b8"];

// ---------- Pièces, dans un cadre de 20 sur 26 ----------
const base = ([face, shade]: Tone): string => p(face, "M3.500 21.500h13a2 2 0 012 2V26h-17v-2.500a2 2 0 012-2z") + p(shade, "M12 21.500h4.500a2 2 0 012 2V26H12z");
const pawn = (t: Tone): string =>
  p(t[0], "M7.300 12h5.400c.3 4 1.500 7 4 9.500H3.300c2.500-2.500 3.700-5.500 4-9.500z") + p(t[1], "M10.800 12h1.900c.3 4 1.500 7 4 9.500h-4.200c-1.200-2.800-1.700-5.700-1.700-9.500z") +
  `<circle cx="10" cy="5.800" r="5.300" fill="${t[0]}"/>` + p(t[1], "M11.500.700a5.300 5.300 0 010 10.200c1.400-1.300 2-3 2-5.100s-.6-3.800-2-5.100z") +
  `<rect x="4.700" y="10.300" width="10.600" height="2.600" rx="1.300" fill="${t[0]}"/><rect x="11" y="10.300" width="4.300" height="2.600" rx="1.300" fill="${t[1]}"/><circle cx="8" cy="4" r="1.300" fill="${t[2]}"/>` + base(t);
const king = (t: Tone, cross: Tone = GOLD): string =>
  p(cross[0], "M8.700-4h2.600v2.300h2.300v2.600h-2.300v3H8.700v-3H6.400v-2.600h2.300z") +
  p(t[0], "M10 6.200C12.500 2.600 19 3.200 19 8.600c0 4.300-3.500 7.400-4.500 12.900h-9C4.500 16 1 12.900 1 8.600 1 3.200 7.500 2.600 10 6.200z") +
  p(t[1], "M13.500 3.900C16.500 3.600 19 5.200 19 8.600c0 4.300-3.500 7.400-4.500 12.900h-3c.8-5.500 4-8.600 4-12.900 0-2-.7-3.700-2-4.700z") + base(t);
const queen = (t: Tone, ball: Tone = GOLD): string =>
  p(t[0], "M1 5.500l4 5 1-8 4 7.200 4-7.200 1 8 4-5-3.400 16H4.400z") + p(t[1], "M14 2.500l1 8 4-5-3.400 16h-4z") +
  [[1, 4.500], [6, 1.500], [14, 1.500], [19, 4.500]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.700" fill="${ball[0]}"/>`).join("") + base(t);
const rook = (t: Tone): string =>
  p(t[0], "M2.500 1.500h3.800v2.500h2V1.500h3.400V4h2V1.500h3.800v6.700L15 10.500v11H5v-11L2.500 8.200z") + p(t[1], "M13.700 1.500h3.800v6.700L15 10.500v11h-3.300v-11l2-2.300z") + base(t);
const bishop = (t: Tone, slit = GREEN[1]): string =>
  `<circle cx="10" cy="1.500" r="2" fill="${GOLD[0]}"/>` + p(t[0], "M10 2.800c4 2.600 6 5.600 6 8.900 0 3-1.300 4.600-2.300 9.800H6.300C5.300 16.300 4 14.700 4 11.700c0-3.300 2-6.300 6-8.900z") +
  p(t[1], "M10 2.800c4 2.600 6 5.600 6 8.900 0 3-1.300 4.600-2.300 9.800H11c1-5.200 2-6.800 2-9.800 0-3.300-1-6.300-3-8.900z") + p(slit, "M9.200 7.300h1.800v2.300h2.300v1.800H11v2.300H9.200v-2.300H6.900V9.600h2.300z") + base(t);

// ---------- Objets ----------
/** Pièce de puzzle, dans un cadre de 26. */
const PUZZLE = "M1 9h6.400C6.500 8.100 6 7 6 5.800a4.200 4.200 0 018.400 0c0 1.200-.5 2.300-1.400 3.200H19v5.900c.9-.9 1.900-1.300 3-1.300a4 4 0 010 8c-1.100 0-2.100-.4-3-1.300V26h-6c.9-.9 1.300-1.900 1.300-2.900a4 4 0 00-8 0c0 1 .4 2 1.300 2.900H1z";
const puzzle = (t: Tone): string => p(t[1], PUZZLE, ' transform="translate(1.300 1.300)"') + p(t[0], PUZZLE) + p(t[2], "M2.300 10.300h6.200l-.8 1.500H3.800v11l-1.500 1.500z", ' opacity=".75"');
const cap = p(BLUE[1], "M7 15v8c0 2.600 4.300 4.600 9 4.600s9-2 9-4.600v-8z") + p("#0f6c9b", "M16 19.500L25 15v8c0 2.600-4.300 4.600-9 4.600z") + p(BLUE[0], "M16 5l15.300 7.300L16 19.600.700 12.300z") + p(BLUE[2], "M16 5l15.300 7.300-1.500.7L16 6.500 2.200 13l-1.500-.7z") +
  p(GOLD[0], "M27.500 13.600l1.600-.8v8.700h-1.600z") + p(GOLD[1], "M27 21h2.600l.9 6.200h-4.400z");
const bars = [[2.500, 18, 11], [12, 11.500, 17.500], [21.500, 4, 25]].map(([x, y, height]) =>
  `<rect x="${x}" y="${y}" width="8" height="${height}" rx="1.500" fill="${BLUE[0]}"/>${p(BLUE[1], `M${x + 5.500} ${y}h1a1.500 1.500 0 011.500 1.500v${height - 3}a1.500 1.500 0 01-1.500 1.500h-1z`)}<rect x="${x}" y="${y}" width="8" height="2.400" rx="1.200" fill="${BLUE[2]}"/>`).join("");
const folder = p(GOLD[1], "M2 6.500a2 2 0 012-2h7.500l3 3H28a2 2 0 012 2V27H2z") + '<path fill="#fff" d="M6 6.500h20v12H6z"/>' + p(WOOD[1], "M6 6.500h5v4H6zM16 6.500h5v4h-5zM11 10.500h5v4h-5zM21 10.500h5v4h-5z") +
  p(GOLD[0], "M.800 13.500h30.400l-2.300 13.800a2 2 0 01-2 1.700H5.100a2 2 0 01-2-1.700z") + p(GOLD[2], "M.800 13.500h30.400l-.3 1.700H1.100z") + p(GOLD[1], "M3 26.500h26l-.1.800a2 2 0 01-2 1.700H5.100a2 2 0 01-2-1.700z");
const crate = p(WOOD[0], "M2.500 10L16 16.500V30L2.500 23.500z") + p(WOOD[1], "M29.500 10L16 16.500V30l13.500-6.500z") + p(WOOD[2], "M16 3.500L29.500 10 16 16.500 2.500 10z") + p("#8a5630", "M16 3.500l6.800 3.250L16 10 9.200 6.750zM16 10l6.800 3.250L16 16.500l-6.800-3.250z") +
  p(GOLD[0], "M13.500 15.300l2.500 1.200 2.500-1.200v5l-2.500 1.200-2.500-1.200z") + p(GOLD[1], "M16 16.500l2.500-1.200v5L16 21.500z");
const book = (y: number, x: number, width: number, t: Tone): string =>
  `<rect x="${x}" y="${y}" width="${width}" height="7.600" rx="1.800" fill="${t[0]}"/><path fill="#f6ecd6" d="M${x + 4} ${y + 1.700}h${width - 4}v4.200h-${width - 4}z"/><path fill="#d9c7a0" d="M${x + 4} ${y + 3.400}h${width - 4}v.8h-${width - 4}z"/>${p(t[1], `M${x} ${y + 5.900}h${width}a1.800 1.800 0 01-1.800 1.700h-${width - 3.600}a1.800 1.800 0 01-1.800-1.700z`)}<rect x="${x + 1.500}" y="${y + 1.500}" width="1.200" height="4.400" fill="${GOLD[0]}"/>`;
const swords = [1, -1].map((side) => `<g transform="translate(16 15) scale(${side} 1) rotate(45)">${p(GREY[2], "M-1.900-15.500L0-18l1.900 2.500V7h-3.800z")}${p(GREY[1], "M0-18l1.900 2.500V7H0z")}${p(GOLD[0], "M-5 7H5v2.600H-5z")}${p(WOOD[1], "M-1.500 9.600h3V15h-3z")}</g>`).join("");
const hand = p(BLUE[1], "M25.500 1.500L32 4.200v10.600l-5.500-1.600z") + p(BLUE[0], "M25.500 1.500l2.600 1.100-1.600 10.600-2.500-.8z") +
  p(SKIN[1], "M13 4.500c3-2.600 8-3.700 12.200-2.300l-1.300 10.300c-1.700 2.200-4 3.800-6.700 4.200-1.700.2-2.600-1.300-1.600-2.700l1.900-2.700-5.500-1z") +
  p(SKIN[0], "M4.600 9.300C6.800 5 12.500 1.700 18.500 1.500c2.500-.1 4.800.2 6.800 1l-.9 6.900c-1.600.9-3.300 1-5 .6-2.700-.6-5.600-.4-8 .7l-3.900 1.900c-1.900.9-3.800-1.300-2.900-3.300z") + p(SKIN[2], "M7 7.300C9.500 4.500 13.500 2.900 18 2.800c-3.900 1-7.300 2.800-9.400 5.300-.9 1-2.500.2-1.600-.8z");
const rosette = (d: string): string => p(GREEN[0], "M8 1.500h6.500l4 9.500-5 3z") + p(GREEN[1], "M24 1.500h-6.500l-4 9.500 5 3z") + `<circle cx="16" cy="20.500" r="9.500" fill="${GOLD[1]}"/><circle cx="15.600" cy="20" r="8.900" fill="${GOLD[0]}"/><circle cx="15.600" cy="20" r="6.500" fill="${GOLD[2]}"/>${p(GOLD[1], d)}`;
const STAR = "M15.600 14.600l1.700 3.500 3.900.6-2.800 2.700.7 3.900-3.500-1.800-3.500 1.800.7-3.900-2.800-2.700 3.900-.6z";

export const MENU = {
  logo: icon(at(5.300, 2.500, 1.070, pawn(WHITE))),
  rabbit: icon(p(WHITE[1], "M18.500 13.500C18 8 19 1.500 22 1.500c3.300 0 3 8-.4 13z") + p(WHITE[0], "M13.500 13.500C14 8 13 1.500 10 1.500c-3.300 0-3 8 .4 13z") + p("#f3a6ae", "M12.300 11.500C12.300 7.500 11.500 4 10.400 4c-1.400 0-1 4.500.9 8zM19.700 11.500c0-4 .8-7.500 1.900-7.500 1.400 0 1 4.500-.9 8z") +
    p(WHITE[0], "M16 11.500c6 0 9.500 4 9.500 9.200S21.500 30 16 30s-9.500-4.100-9.500-9.300 3.500-9.200 9.500-9.200z") + p(WHITE[1], "M19 11.900c4.200 1 6.500 4.500 6.500 8.800 0 4.900-3.500 8.700-8.500 9.300 3.700-1.500 5.300-5 5.300-9.300 0-3.900-1.100-7-3.300-8.800z") +
    '<circle cx="12.300" cy="19.300" r="1.500" fill="#14242f"/><circle cx="19.700" cy="19.300" r="1.500" fill="#14242f"/>' + p("#ee7f8a", "M14.300 22.800h3.400L16 25z")),
  play: icon(at(2, 9.700, 0.830, pawn(WHITE)) + hand),
  puzzle: icon(at(2.700, 2.700, 1, puzzle(ORANGE))),
  openings: icon(crate),
  endgames: icon(at(2, 5.700, 0.960, king(WHITE)) + at(16.500, 13.300, 0.720, pawn(GREEN))),
  books: icon(book(21.900, 2, 28, RED) + book(13.700, 5, 25, GREEN) + `<g transform="rotate(-7 16 9)">${book(5, 3, 24, BLUE)}</g>`),
  games: icon(folder),
  stats: icon(bars),
  lamp: icon(p(GREY[0], "M11.500 23h9v3.500a3 3 0 01-3 3h-3a3 3 0 01-3-3z") + p(GREY[1], "M16.500 23h4v3.500a3 3 0 01-3 3h-1z") + p(GOLD[0], "M16 2a10 10 0 016.500 17.600c-1.300 1.100-2 2.200-2 3.600h-9c0-1.400-.7-2.500-2-3.600A10 10 0 0116 2z") +
    p(GOLD[1], "M19 2.500a10 10 0 013.500 17.100c-1.300 1.100-2 2.200-2 3.600h-3.200c0-2 1-3.500 2.300-5C23.500 14 23 6.500 19 2.500z") + p(GOLD[2], "M10.200 12.500a5.800 5.800 0 015-6.300v2.300a3.600 3.600 0 00-2.800 4z") + p("#fff", "M12 24.800h8v1.200h-8z", ' opacity=".5"')),
  friends: icon(at(12.500, 2.500, 0.960, pawn(ORANGE)) + at(1.500, 6, 0.960, pawn(BLUE))),
  duel: icon(swords + p(GREEN[0], "M16 6.500c2.800 1.800 5.700 2.700 9 2.800 0 9-2.700 15.200-9 19.200-6.300-4-9-10.200-9-19.200 3.300-.1 6.200-1 9-2.800z") + p(GREEN[1], "M16 6.500c2.800 1.800 5.700 2.700 9 2.800 0 9-2.700 15.200-9 19.200z") + p(GREEN[2], "M8.600 10.700c2.600-.2 5-.9 7.400-2.300v1.700c-1.900 1-3.900 1.700-5.900 2z", ' opacity=".8"')),
  lessons: icon(cap),
  daily: icon(`<rect x="2.500" y="4.500" width="27" height="25" rx="3" fill="${GREEN[1]}"/><rect x="2.500" y="4.500" width="27" height="22.500" rx="3" fill="${GREEN[0]}"/>${p("#45753c", "M5.500 4.500h21a3 3 0 013 3V11h-27V7.500a3 3 0 013-3z")}<rect x="8" y="2" width="3" height="6" rx="1.500" fill="#fff"/><rect x="21" y="2" width="3" height="6" rx="1.500" fill="#fff"/>` + at(9.500, 11.700, 0.530, p("#fff", PUZZLE))),
  target: icon(`<circle cx="14.500" cy="17.500" r="13" fill="${RED[1]}"/><circle cx="14" cy="17" r="12.700" fill="${RED[0]}"/><circle cx="14" cy="17" r="9" fill="#fff"/><circle cx="14" cy="17" r="5.300" fill="${RED[0]}"/><circle cx="14" cy="17" r="1.800" fill="#fff"/>` + p(WOOD[1], "M13.300 16.200L24.500 5l1.600 1.600-11.200 11.200z") + p(GOLD[0], "M23 5.500L27.500 1l.7 2.900 2.900.700L26.500 9l-3.200-.3z") + p(GOLD[1], "M23.300 8.700l7.800-4.100L26.500 9z")),
  mistakes: icon(p(WHITE[1], "M6 3h17a2 2 0 012 2v23a2 2 0 01-2 2H6z") + p(WHITE[0], "M4 3h17a2 2 0 012 2v23a2 2 0 01-2 2H6a2 2 0 01-2-2z") + p(GREY[0], "M8 8h11v1.800H8zM8 12.500h11v1.800H8zM8 17h7v1.800H8z") + `<circle cx="23" cy="22.500" r="8" fill="${RED[1]}"/><circle cx="22.600" cy="22" r="7.600" fill="${RED[0]}"/><path d="M19.600 19l6 6M25.600 19l-6 6" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>`),
  training: icon(`<g transform="rotate(-38 16 16)"><rect x="7" y="14.200" width="18" height="3.600" fill="${GREY[2]}"/><rect x="7" y="16" width="18" height="1.800" fill="${GREY[1]}"/>` + [[4, 7], [22.500, 7]].map(([x, y]) => `<rect x="${x}" y="${y}" width="5.500" height="18" rx="2" fill="${BLUE[0]}"/>${p(BLUE[1], `M${x} 16h5.500v7a2 2 0 01-2 2H${x + 2}a2 2 0 01-2-2z`)}`).join("") + [[0.500, 10.500], [28, 10.500]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3.500" height="11" rx="1.500" fill="${GREY[0]}"/>${p(GREY[1], `M${x} 16h3.500v4a1.500 1.500 0 01-1.500 1.500h-.5a1.500 1.500 0 01-1.500-1.500z`)}`).join("") + "</g>"),
  explore: icon(p(WOOD[1], "M20.300 23.200l2.900-2.900 7.400 7.200a2.100 2.100 0 01-3 3z") + p(WOOD[0], "M20.300 23.200l1.400-1.400 7.300 7.300-.4.8a2 2 0 01-1-.4z") + `<circle cx="13" cy="13" r="12" fill="${GREY[1]}"/><circle cx="12.700" cy="12.700" r="11.500" fill="${GREY[2]}"/><circle cx="13" cy="13" r="8.700" fill="#eaf6fc"/>` + p(BLUE[0], "M13 4.300A8.700 8.700 0 0121.700 13H13zM13 21.700A8.700 8.700 0 014.300 13H13z") + p("#fff", "M6.800 10.200a6.800 6.800 0 014.200-3.900v1.800a5 5 0 00-2.600 2.700z", ' opacity=".9"')),
  medal: icon(rosette(STAR)),
  flame: icon(p(ORANGE[0], "M17.500 1c.6 6 9 9 9 18.200a10.500 10.500 0 01-21 0c0-4.500 2-7.200 4.600-9.700.2 2.500 1 4 2.400 5C12.300 9.500 13.800 4.500 17.500 1z") + p(ORANGE[1], "M17.500 1c.6 6 9 9 9 18.200a10.500 10.500 0 01-10.500 10.500c4.500-1.500 7-5.300 7-10C23 12.500 16.300 8.500 17.500 1z") +
    p(GOLD[0], "M16.600 14.500c.5 3 4.400 4.300 4.400 9a5 5 0 01-10 0c0-2.500 1.200-3.900 2.500-5.200.2 1.300.7 2.100 1.500 2.500-.2-2.300.3-4.500 1.600-6.300z")),
  pawn: icon(at(5.300, 2.500, 1.070, pawn(GREEN))),
  king: icon(at(5.700, 5.500, 0.980, king(WHITE))),
  queen: icon(at(5.700, 3.500, 1.030, queen(WHITE))),
  rook: icon(at(5.500, 2.500, 1.050, rook(WHITE))),
  bishops: icon(at(13, 3, 0.900, bishop(GREEN, "#fff")) + at(1, 4.500, 0.980, bishop(WHITE))),
  bishop: icon(at(5.500, 3.200, 1.030, bishop(WHITE))),
} as const;
export type MenuIcon = keyof typeof MENU;
