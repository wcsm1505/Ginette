// Cadre du site : menu latéral et sous-menus sur ordinateur, bandeau et barre d'icônes sur téléphone.
import { h, svg, swap } from "./dom.ts";
import { S, save } from "./store.ts";
import { portrait } from "./avatars.ts";
import { ICON, type IconName } from "./icons.ts";
import type { Mode } from "../core/state.ts";
import { ENDGAMES } from "../data/endgames.ts";

interface SubItem {
  label: string;
  icon: IconName;
  /** Ancre de la page, sans le #. */
  to: string;
  /** Façon de jouer choisie en ouvrant la page. */
  mode?: Mode;
  /** Trait de séparation au-dessus. */
  apart?: boolean;
}
interface MenuItem { page: string; label: string; icon: IconName; sub?: SubItem[] }

const SECTIONS: MenuItem[] = [
  { page: "jouer", label: "Jouer", icon: "pawn", sub: [
    { label: "Partie guidée", icon: "bulb", to: "jouer", mode: "guide" },
    { label: "Partie amicale", icon: "pawn", to: "jouer", mode: "amical" },
    { label: "Défi sans aide", icon: "flag", to: "jouer", mode: "defi" },
    { label: "Historique des parties", icon: "list", to: "parties", apart: true },
    { label: "Niveaux et notes", icon: "chart", to: "progres" },
  ] },
  { page: "tactique", label: "Tactique", icon: "target", sub: [
    { label: "Chapitres", icon: "book", to: "tactique" },
    { label: "Problème du jour", icon: "sun", to: "tactique-jour" },
    { label: "Exercices mélangés", icon: "mix", to: "tactique-melange" },
    { label: "Mes erreurs", icon: "repeat", to: "tactique-erreurs" },
  ] },
  { page: "ouvertures", label: "Ouvertures", icon: "board", sub: [
    { label: "Leçons", icon: "book", to: "ouvertures" },
    { label: "Réviser de mémoire", icon: "repeat", to: "ouvertures-revision" },
    { label: "Explorateur", icon: "search", to: "ouvertures-explorateur" },
  ] },
  { page: "finales", label: "Finales", icon: "king", sub: ENDGAMES.map((g) => ({ label: g.name, icon: "king", to: "finales-" + g.id })) },
  { page: "livres", label: "Vieux livres", icon: "book", sub: [
    { label: "Bien débuter", icon: "pawn", to: "livres-debuts" },
    { label: "Attaquer le roi", icon: "target", to: "livres-attaque" },
    { label: "Finales de pions", icon: "king", to: "livres-finales" },
    { label: "Parties célèbres", icon: "list", to: "livres-parties" },
  ] },
];
const RECORDS: MenuItem[] = [
  { page: "parties", label: "Parties", icon: "list" },
  { page: "progres", label: "Bulletin", icon: "chart" },
];
const HOME: MenuItem = { page: "accueil", label: "Accueil", icon: "rabbit" };
/** Section du menu à laquelle appartient une page qui n'y figure pas. */
const PARENT: Record<string, string> = { partie: "jouer", analyse: "parties", methode: "progres" };

export interface Shell {
  main: HTMLElement;
  /** Signale la section ouverte dans les menus. */
  select: (page: string) => void;
}

const link = ({ page, label, icon }: MenuItem): HTMLElement =>
  h("a", { href: "#" + page, "data-page": page, "aria-label": label, title: label }, svg(ICON[icon]), h("span", label));
const button = (icon: IconName, label: string, onclick: () => void): HTMLButtonElement =>
  h("button", { onclick, "aria-label": label, title: label }, svg(ICON[icon]));

/** Section du menu latéral ; ses pages s'ouvrent à droite, au survol ou au clavier. */
function sideItem(item: MenuItem): HTMLElement {
  const main = link(item);
  if (!item.sub) return h("div.side-item", main);
  main.removeAttribute("title");
  const flyout = h("div.flyout", item.sub.map(({ label, icon, to, mode, apart }) =>
    h("a", { href: "#" + to, className: apart ? "apart" : "", onclick: () => { if (mode) { S.choice.mode = mode; save(); } } }, svg(ICON[icon]), h("span", label))));
  const el = h("div.side-item", main, flyout);
  const place = (): void => { flyout.style.top = Math.max(8, Math.min(el.getBoundingClientRect().top, innerHeight - flyout.offsetHeight - 8)) + "px"; };
  el.addEventListener("pointerenter", place);
  el.addEventListener("focusin", place);
  // Une fois la page choisie, le sous-menu se referme sans attendre que la souris parte.
  el.addEventListener("click", () => el.classList.add("closed"));
  el.addEventListener("pointerleave", () => el.classList.remove("closed"));
  return el;
}

/** `onSettings` ouvre les réglages ; `onReselect` est appelée quand on retouche la page déjà ouverte. */
export function createShell({ onSettings, onReselect }: { onSettings: () => void; onReselect: () => void }): Shell {
  const logo = (): HTMLElement => h("a.logo", { href: "#accueil", "data-page": "accueil", "aria-label": "Accueil" }, svg(ICON.pawn), h("span", "Ginette"));
  const relabel = (el: HTMLElement, label: string): void => { el.title = label; el.setAttribute("aria-label", label); };

  const soundButton = button("sound", "Son", () => { S.settings.sound = !S.settings.sound; save(); drawSound(); });
  const drawSound = (): void => {
    const on = S.settings.sound;
    swap(soundButton, svg(ICON[on ? "sound" : "mute"]));
    relabel(soundButton, on ? "Couper le son" : "Remettre le son");
  };
  const collapse = button("collapse", "Réduire le menu", () => { S.settings.compactNav = !S.settings.compactNav; save(); drawCompact(); });
  const drawCompact = (): void => {
    document.body.classList.toggle("compact-nav", S.settings.compactNav);
    relabel(collapse, S.settings.compactNav ? "Agrandir le menu" : "Réduire le menu");
  };
  const elo = h("small");
  drawSound();
  drawCompact();

  const side = h("nav.sidebar", { "aria-label": "Menu" }, logo(), h("div.side-group", SECTIONS.map(sideItem)), h("div.side-group", RECORDS.map(sideItem)),
    h("div.side-end", h("a.side-me", { href: "#progres", title: "Niveaux et notes" }, portrait("me"), h("span", h("b", "Toi "), elo)),
      h("div.side-tools", soundButton, button("gear", "Réglages", onSettings), collapse)));
  const top = h("header.top", logo(), h("div.top-tools", RECORDS.map(link), button("gear", "Réglages", onSettings)));
  const tabs = h("nav.tabs", { "aria-label": "Sections" }, [HOME, ...SECTIONS].map(link));
  const main = h("main");
  document.body.prepend(side, top, main, tabs);

  for (const bar of [side, top, tabs]) {
    bar.addEventListener("click", (e) => {
      const target = (e.target as Element).closest("a");
      if (!target || location.hash !== target.getAttribute("href")) return;
      e.preventDefault();
      onReselect();
    });
  }
  return {
    main,
    select(page) {
      const current = PARENT[page] ?? page;
      drawSound();
      elo.textContent = `(${S.elo})`;
      for (const a of document.querySelectorAll<HTMLElement>("[data-page]")) {
        if (a.dataset.page === current) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
    },
  };
}
