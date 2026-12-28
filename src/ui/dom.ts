import { native, post } from "./native.ts";
// Petit utilitaire de création d'éléments : h("button.primary", { onclick }, "Texte", enfant…)
export function h(sel, attrs, ...kids) {
  if (attrs === null || typeof attrs !== "object" || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  const [tag, ...cls] = sel.split("."), el = document.createElement(tag || "div");
  if (cls.length) el.className = cls.join(" ");
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === "html") el.innerHTML = v; // uniquement du SVG produit par l'application
    else if (k in el && !["list", "role"].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, kids);
  return el;
}
// Typographie française : espace insécable avant « : ; ? ! % », pour qu'un signe ne parte jamais seul à la ligne.
// Un champ de texte garde le contenu exact, car il sert à copier des données.
const typo = (el, t) => (el.localName === "textarea" ? t : t.replace(/ (?=[:;?!%](\s|$)|»)|(?<=«) /g, "\u00a0"));
export function add(el, kids) { for (const k of [kids].flat(9)) if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : typo(el, String(k))); return el; }
export const swap = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };
export const svg = (s) => { const t = document.createElement("template"); t.innerHTML = s.trim(); return t.content.firstChild; };
export const fmt = (n, d = 0) => n.toFixed(d).replace(".", ",");
export const plural = (n, one, many = one + "s") => `${n} ${n > 1 ? many : one}`;
export function toast(msg) {
  document.querySelector(".toast")?.remove();
  const t = h("div.toast", { role: "status" }, msg); document.body.append(t); setTimeout(() => t.remove(), 3200);
}
/** Copie un texte ; à défaut d'accès au presse-papiers, l'affiche pour une copie manuelle. */
export async function copy(text, title, done) {
  if (native) { post({ copy: text }); return toast(done); }
  try { await navigator.clipboard.writeText(text); toast(done); } catch { dialog(title, h("textarea", { rows: 9, readOnly: true, onfocus: (e) => e.target.select() }, text)); }
}
export function dialog(title, body, { actions = [], onclose } = {}) {
  const d = h("dialog.sheet", { onclose: () => { d.remove(); onclose?.(); }, onclick: (e) => e.target === d && d.close() },
    h("div.sheet-in", h("header.sheet-head", h("h2", title), h("button.icon", { onclick: () => d.close(), "aria-label": "Fermer" }, svg(ICON.close))), body,
      actions.length ? h("div.row.end", actions.map(([label, fn, cls]) => h("button" + (cls ?? ""), { onclick: () => { d.close(); fn?.(); } }, label))) : null));
  document.body.append(d); d.showModal(); return d;
}
const i = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICON = {
  rabbit: i('<path d="M9.500 11C7.500 8.500 6.300 4.500 7.600 2.800c1.600-1.300 3.700 2.400 4 7M14.500 11c2-2.500 3.200-6.500 1.900-8.200-1.600-1.300-3.700 2.400-4 7"/><path d="M12 9.800c3.900 0 6.300 2.700 6.300 5.900 0 3.400-2.800 5.600-6.300 5.600s-6.300-2.200-6.300-5.600c0-3.200 2.400-5.900 6.300-5.900z"/><path d="M9.600 14.600v.1M14.400 14.600v.1M11.200 17.300h1.600L12 18.200z"/>'),
  board: i('<rect x="3.500" y="3.500" width="17" height="17"/><path d="M3.500 12h17M12 3.500v17"/><path d="M4 4h8v8H4zM12 12h8v8h-8z" fill="currentColor" stroke="none"/>'),
  pawn: i('<circle cx="12" cy="6" r="3.200"/><path d="M8.800 9.800h6.400M10.200 9.800c0 3.700-1 5.700-2.700 7.700h9c-1.700-2-2.700-4-2.700-7.700M6 21h12v-1.500a2 2 0 00-2-2H8a2 2 0 00-2 2z"/>'),
  king: i('<path d="M12 2.500v5M9.800 4.700h4.400M7 17c-2.300-1.900-3.700-3.900-3.700-5.800 0-2 1.500-3.300 3.500-3.300 2.300 0 4.200 1.700 5.200 4.300 1-2.600 2.900-4.300 5.200-4.300 2 0 3.500 1.300 3.500 3.300 0 1.900-1.400 3.900-3.700 5.800zM7 17v4h10v-4"/>'),
  close: i('<path d="M6 6l12 12M18 6L6 18"/>'), play: i('<path d="M7 4.5v15l12-7.5z"/>'), book: i('<path d="M12 6.5C10 5 7 4.500 3.500 4.500v14C7 18.500 10 19 12 20.500c2-1.500 5-2 8.500-2v-14C17 4.500 14 5 12 6.500zM12 6.500v14"/>'),
  target: i('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500"/><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4"/>'), flag: i('<path d="M5 21V4M5 4.500h12l-2.500 4 2.500 4H5"/>'),
  chart: i('<path d="M4 20h16M6 16l4-5 3.500 3L19 6"/>'), undo: i('<path d="M9 7L4.500 11.500 9 16M5 11.500h9a5 5 0 010 10h-2"/>'), bulb: i('<path d="M9 18h6M10 21h4M8.500 15A6 6 0 1115.500 15c-.8.700-1 1.500-1 2.500h-5c0-1-.2-1.800-1-2.500z"/>'),
  flip: i('<path d="M7 4v14M7 4L3.500 7.500M7 4l3.500 3.500M17 20V6M17 20l3.500-3.500M17 20l-3.500-3.500"/>'), gear: i('<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>'),
  first: i('<path d="M18 6l-7 6 7 6M7 6v12"/>'), prev: i('<path d="M15 6l-7 6 7 6"/>'), next: i('<path d="M9 6l7 6-7 6"/>'), last: i('<path d="M6 6l7 6-7 6M17 6v12"/>'), sound: i('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>'),
  mute: i('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'), arrow: i('<path d="M5 12h13M12.500 6.500L18 12l-5.500 5.500"/>'), search: i('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>'),
};
