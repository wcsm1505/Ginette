// Petits éléments partagés : diagramme fixe, bouton à icône, liens et listes de cours, cartes et choix.
import { fmt, h, svg, swap, type Child } from "../dom.ts";
import { ICON, type IconName } from "../icons.ts";
import { PIECE_CLASS } from "../board.ts";
import { emblem } from "../avatars.ts";
import { MENU, type MenuIcon } from "../menu-icons.ts";
import { iconOf } from "../sections.ts";
import { sound } from "../sound.ts";
import { CHAPTERS, chapterNo } from "../../data/tactics.ts";
import type { Color, PieceSymbol } from "../../types.ts";

/** Diagramme fixe, sans interaction. */
export function miniBoard(fen: string, side: Color = "w"): HTMLElement {
  const el = h("span.mini.cg-wrap", { "aria-hidden": "true" });
  fen.split(" ")[0].split("/").forEach((row, y) => {
    let x = 0;
    for (const c of row) {
      if (+c) { x += +c; continue; }
      const [column, line] = side === "w" ? [x, y] : [7 - x, 7 - y], color = c === c.toLowerCase() ? "black" : "white";
      el.append(h(`piece.${PIECE_CLASS[c.toLowerCase() as PieceSymbol]}.${color}`, { style: { left: column * 12.5 + "%", top: line * 12.5 + "%" } }));
      x++;
    }
  });
  return el;
}

/** Bouton de commande : icône seule, ou icône et libellé. */
export const tool = (icon: IconName, label: string, onclick: () => void, { text = false, primary = false } = {}): HTMLButtonElement =>
  h("button.tool", { className: `tool${primary ? " primary" : ""}${text ? " labelled" : ""}`, onclick, "aria-label": label, title: label },
    svg(ICON[icon]), text ? h("span", label) : null);

export interface Card {
  title: string;
  /** Icône du menu, devant le titre. */
  icon?: MenuIcon;
  sub?: string | null;
  fen?: string;
  side?: Color;
  /** Objet en couleur, à la place du diagramme. */
  image?: string;
  done?: boolean;
  go: () => void;
}
const thumbnail = ({ fen, side, image }: Card): HTMLElement | null =>
  fen ? miniBoard(fen, side) : image ? h("span.thumb", emblem(image)) : null;
const text = ({ title, icon, sub }: Card): HTMLElement =>
  h("span.card-text", h("b", icon ? svg(MENU[icon]) : null, title), sub ? h("small", sub) : null);
const open = (card: Card) => (): void => { sound("tick"); card.go(); };

/** Carte : diagramme au-dessus du titre. */
export const card = (c: Card): HTMLElement =>
  h("button.card", { className: `card${c.done ? " done" : ""}`, onclick: open(c) }, thumbnail(c), text(c));
export const cards = (list: (Card | null | undefined | false)[]): HTMLElement =>
  h("div.cards", list.filter((c): c is Card => !!c).map(card));

/** Choix sur une ligne : diagramme, titre, précision. */
export const choices = (list: (Card | null | undefined | false)[]): HTMLElement =>
  h("div.choices", list.filter((c): c is Card => !!c).map((c) =>
    h("button.choice", { className: `choice${c.done ? " done" : ""}`, onclick: open(c) }, thumbnail(c), text(c), svg(ICON.next))));

/** Groupe de boutons dont un seul est choisi. */
export function segmented<T extends string>(label: string, options: [value: T, text: Child][], get: () => T, set: (value: T) => void): HTMLElement {
  const el = h("div.seg", { role: "radiogroup", "aria-label": label });
  const draw = (): void => {
    swap(el, options.map(([value, text]) =>
      h("button", { role: "radio", "aria-checked": String(get() === value), onclick: () => { set(value); draw(); } }, text)));
  };
  draw();
  return el;
}

/** Lien de retour en tête d'une page de texte. */
export const backLink = (label: string, page: string): HTMLElement => h("a.back", { href: "#" + page }, svg(ICON.prev), svg(MENU[iconOf(page)]), label);
/** Titre précédé de l'icône du menu. */
export const titled = (tag: "h1" | "h2" | "b" | "span", icon: MenuIcon, title: string): HTMLElement => h(`${tag}.titled`, svg(MENU[icon]), title);
export const section = (title: string | HTMLElement, ...body: Child[]): HTMLElement => h("section.sect", typeof title === "string" ? h("h2", title) : title, body);
export const steps = (items: string[]): HTMLElement => h("ol.ideas", items.map((t) => h("li", t)));
export const bullets = (items: string[]): HTMLElement => h("ul.ideas", items.map((t) => h("li", t)));
export const lower = (text: string): string => text.replace(/^\p{Lu}(?=\p{Ll}|')/u, (c) => c.toLowerCase());
export const percent = (x: number | null | undefined): string => (x === null || x === undefined ? "—" : `${fmt(x)}\u00a0%`);

/** Lien vers un chapitre du cours de tactique. */
export function chapterLink(id: string): HTMLElement | null {
  const chapter = CHAPTERS.find((c) => c.id === id);
  return chapter ? h("a", { href: "#tactique-" + id }, `Chapitre ${chapterNo(id) + 1}, ${lower(chapter.name)}`) : null;
}
