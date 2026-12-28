// Démarrage : cadre du site, navigation entre les pages, mise en cache pour l'usage hors connexion.
import "@lichess-org/chessground/assets/chessground.base.css";
import "./css/base.css";
import "./css/layout.css";
import "./css/components.css";
import "./css/pieces.css";
import "./css/board.css";
import "./css/pages.css";
import { h, swap } from "./ui/dom.ts";
import { native } from "./ui/native.ts";
import { onRoute, route } from "./ui/router.ts";
import { applySettings, openSettings } from "./ui/settings.ts";
import { createShell } from "./ui/shell.ts";

/** Dessine une page dans `root` et rend, s'il en faut une, la fonction qui l'arrête. */
type Page = (root: HTMLElement, param: string | null) => (() => void) | null | void;

/** Chaque page est chargée à sa première ouverture. */
const PAGES: Record<string, () => Promise<Page>> = {
  accueil: async () => (await import("./ui/pages/home.ts")).homePage,
  jouer: async () => (await import("./ui/pages/setup.ts")).setupPage,
  partie: async () => (await import("./ui/pages/game.ts")).gamePage,
  analyse: async () => (await import("./ui/pages/review.ts")).reviewPage,
  parties: async () => (await import("./ui/pages/games-list.ts")).gamesPage,
  tactique: async () => (await import("./ui/pages/tactics.ts")).tacticsPage,
  ouvertures: async () => (await import("./ui/pages/openings.ts")).openingsPage,
  finales: async () => (await import("./ui/pages/endgames.ts")).endgamesPage,
  livres: async () => (await import("./ui/pages/books.ts")).booksPage,
  progres: async () => (await import("./ui/pages/progress.ts")).progressPage,
  methode: async () => (await import("./ui/pages/method.ts")).methodPage,
};

const shell = createShell({ onSettings: () => openSettings(() => void show()), onReselect: () => void show() });
let leave: (() => void) | null = null;
/** Numéro de la dernière page demandée : un chargement dépassé est abandonné. */
let request = 0;

async function show(): Promise<void> {
  const mine = ++request, asked = route(), known = Object.hasOwn(PAGES, asked.page), page = known ? asked.page : "accueil", param = known ? asked.param : null;
  leave?.();
  leave = null;
  for (const el of document.querySelectorAll("dialog")) el.close();
  shell.select(page);
  try {
    const draw = await PAGES[page]();
    if (mine !== request) return;
    document.title = "Ginette";
    shell.main.replaceChildren();
    shell.main.className = "page-" + page;
    scrollTo(0, 0);
    leave = draw(shell.main, param) ?? null;
  } catch (error) {
    console.error(error);
    if (mine === request) swap(shell.main, failure());
  }
}
const failure = (): HTMLElement =>
  h("section.sect", h("h2", "Cette page n'a pas pu s'ouvrir"), h("p", "Recharge-la. Si le problème continue, vérifie la connexion : la première ouverture en a besoin."),
    h("button.primary", { onclick: () => location.reload() }, "Recharger"));

/** Délai avant de télécharger les réseaux des personnages, pour ne pas ralentir l'ouverture. */
const NETS_DELAY = 6000;
async function storeOffline(): Promise<void> {
  if (native || import.meta.env.DEV || !("serviceWorker" in navigator) || !isSecureContext) return;
  await navigator.serviceWorker.register("./sw.js");
  const { active } = await navigator.serviceWorker.ready;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (!connection?.saveData) setTimeout(() => active?.postMessage("reseaux"), NETS_DELAY);
}

applySettings();
document.documentElement.classList.toggle("native", !!native);
onRoute(() => void show());
void show();
storeOffline().catch(() => {});
void navigator.storage?.persist?.().catch(() => {});
