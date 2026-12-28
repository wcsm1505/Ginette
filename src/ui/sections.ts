// Sections, sous-menus et icônes : le menu et toutes les pages lisent cette liste, une section garde donc partout la même icône.
import type { MenuIcon } from "./menu-icons.ts";
import type { Mode } from "../core/state.ts";
import { ENDGAMES } from "../data/endgames.ts";

export interface SubItem {
  label: string;
  icon: MenuIcon;
  /** Ancre de la page, sans le #. */
  to: string;
  /** Façon de jouer choisie en ouvrant la page. */
  mode?: Mode;
  /** Trait de séparation au-dessus. */
  apart?: boolean;
}
export interface MenuItem { page: string; label: string; icon: MenuIcon; sub?: SubItem[] }

export const MODES: Record<Mode, { label: string; icon: MenuIcon }> = {
  guide: { label: "Partie guidée", icon: "lamp" },
  amical: { label: "Partie amicale", icon: "friends" },
  defi: { label: "Défi sans aide", icon: "duel" },
};
/** Pièce qui résume chaque finale. */
const PIECE: Record<string, MenuIcon> = {
  dame: "queen", tour: "rook", fous: "bishops", lucena: "rook", philidor: "rook", "dame-pion": "queen", "mauvais-fou": "bishop", "fou-cavalier": "bishop", opposition: "king", "defense-pion": "king",
};

export const SECTIONS: MenuItem[] = [
  { page: "jouer", label: "Jouer", icon: "play", sub: [
    ...(["guide", "amical", "defi"] as const).map((mode) => ({ ...MODES[mode], to: "jouer", mode })),
    { label: "Historique des parties", icon: "games", to: "parties", apart: true },
    { label: "Niveaux et notes", icon: "stats", to: "progres" },
  ] },
  { page: "tactique", label: "Tactique", icon: "puzzle", sub: [
    { label: "Chapitres", icon: "lessons", to: "tactique" },
    { label: "Problème du jour", icon: "daily", to: "tactique-jour" },
    { label: "Exercices mélangés", icon: "target", to: "tactique-melange" },
    { label: "Mes erreurs", icon: "mistakes", to: "tactique-erreurs" },
  ] },
  { page: "ouvertures", label: "Ouvertures", icon: "openings", sub: [
    { label: "Leçons", icon: "lessons", to: "ouvertures" },
    { label: "Réviser de mémoire", icon: "training", to: "ouvertures-revision" },
    { label: "Explorateur", icon: "explore", to: "ouvertures-explorateur" },
  ] },
  { page: "finales", label: "Finales", icon: "endgames", sub: ENDGAMES.map((g) => ({ label: g.name, icon: PIECE[g.id] ?? "pawn", to: "finales-" + g.id })) },
  { page: "livres", label: "Vieux livres", icon: "books", sub: [
    { label: "Bien débuter", icon: "lessons", to: "livres-debuts" },
    { label: "Attaquer le roi", icon: "duel", to: "livres-attaque" },
    { label: "Finales de pions", icon: "pawn", to: "livres-finales" },
    { label: "Parties célèbres", icon: "medal", to: "livres-parties" },
  ] },
];
export const RECORDS: MenuItem[] = [
  { page: "parties", label: "Parties", icon: "games" },
  { page: "progres", label: "Bulletin", icon: "stats" },
];
export const HOME: MenuItem = { page: "accueil", label: "Accueil", icon: "rabbit" };

const ICONS = new Map<string, MenuIcon>([HOME, ...SECTIONS, ...RECORDS].map(({ page, icon }) => [page, icon]));
for (const { sub = [] } of SECTIONS) for (const { to, icon } of sub) if (!ICONS.has(to)) ICONS.set(to, icon);

/** Icône d'une page d'après son ancre ; une page absente du menu prend celle de sa section. */
export function iconOf(anchor: string): MenuIcon {
  const icon = ICONS.get(anchor), dash = anchor.lastIndexOf("-");
  return icon ?? (dash > 0 ? iconOf(anchor.slice(0, dash)) : HOME.icon);
}
