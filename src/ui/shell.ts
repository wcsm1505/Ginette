// Cadre du site : menu latéral sur ordinateur, bandeau et barre d'icônes sur téléphone.
import { h, svg, swap } from "./dom.ts";
import { S, save } from "./store.ts";
import { ICON, type IconName } from "./icons.ts";

export interface MenuItem { page: string; label: string; icon: IconName }
const SECTIONS: MenuItem[] = [
  { page: "jouer", label: "Jouer", icon: "pawn" },
  { page: "tactique", label: "Tactique", icon: "target" },
  { page: "ouvertures", label: "Ouvertures", icon: "board" },
  { page: "finales", label: "Finales", icon: "king" },
  { page: "livres", label: "Vieux livres", icon: "book" },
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

/** `onSettings` ouvre les réglages ; `onReselect` est appelée quand on retouche la section déjà ouverte. */
export function createShell({ onSettings, onReselect }: { onSettings: () => void; onReselect: () => void }): Shell {
  const link = ({ page, label, icon }: MenuItem): HTMLElement =>
    h("a", { href: "#" + page, "data-page": page, "aria-label": label, title: label }, svg(ICON[icon]), h("span", label));
  const button = (icon: IconName, label: string, onclick: () => void): HTMLButtonElement =>
    h("button", { onclick, "aria-label": label, title: label }, svg(ICON[icon]), h("span", label));
  const logo = (): HTMLElement => h("a.logo", { href: "#accueil", "data-page": "accueil", "aria-label": "Accueil" }, svg(ICON.pawn), h("span", "Ginette"));

  const soundButton = button("sound", "Son", () => { S.settings.sound = !S.settings.sound; save(); drawSound(); });
  const drawSound = (): void => {
    const on = S.settings.sound, label = on ? "Couper le son" : "Remettre le son";
    swap(soundButton, svg(ICON[on ? "sound" : "mute"]), h("span", on ? "Son" : "Muet"));
    soundButton.title = label;
    soundButton.setAttribute("aria-label", label);
  };
  const collapse = button("collapse", "Réduire le menu", () => { S.settings.compactNav = !S.settings.compactNav; save(); drawCompact(); });
  const drawCompact = (): void => {
    const compact = S.settings.compactNav, label = compact ? "Agrandir le menu" : "Réduire le menu";
    document.body.classList.toggle("compact-nav", compact);
    collapse.title = label;
    collapse.setAttribute("aria-label", label);
    collapse.lastElementChild!.textContent = "Réduire";
  };
  drawSound();
  drawCompact();

  const side = h("nav.side", { "aria-label": "Menu" }, logo(), h("div.side-group", SECTIONS.map(link)), h("div.side-group", RECORDS.map(link)),
    h("div.side-group.side-end", soundButton, button("gear", "Réglages", onSettings), collapse));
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
      for (const a of document.querySelectorAll<HTMLElement>("[data-page]")) {
        if (a.dataset.page === current) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
    },
  };
}
