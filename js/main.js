// Démarrage : en-tête, navigation, thème, écrans.
import { h, svg, swap, ICON } from "./ui/dom.js";
import { S } from "./ui/store.js";
import { onRoute, route, go } from "./ui/router.js";
import { applySettings, settingsDialog } from "./ui/settings.js";
import { native } from "./ui/native.js";

const TABS = [["accueil", "Accueil", "rabbit"], ["jouer", "Jouer", "pawn"], ["tactique", "Tactique", "target"], ["ouvertures", "Ouvertures", "board"], ["finales", "Finales", "king"], ["livres", "Vieux livres", "book"]];
const VIEWS = {
  accueil: async () => (await import("./ui/guide-view.js")).homeView, livres: async () => (await import("./ui/livres-view.js")).livresView,
  jouer: async () => (await import("./ui/play.js")).playView, analyse: async () => (await import("./ui/review.js")).reviewView,
  ouvertures: async () => (await import("./ui/openings-view.js")).openingsView, tactique: async () => (await import("./ui/tactics-view.js")).tacticsView,
  finales: async () => (await import("./ui/endgames-view.js")).endgamesView, progres: async () => (await import("./ui/progress-view.js")).progressView,
  methode: async () => (await import("./ui/method-view.js")).methodView,
};
const PARENT = { analyse: "progres", methode: "progres" }, bulletin = document.querySelector("#bulletin");
const main = document.querySelector("main"), nav = document.querySelector("nav");
swap(nav, TABS.map(([id, label, icon]) => h("a", { href: "#" + id, "data-id": id, "aria-label": label, title: label }, svg(ICON[icon]))));
document.querySelector("#bulletin").append(svg(ICON.chart)); document.querySelector("#settings").append(svg(ICON.gear)); document.querySelector("#settings").onclick = () => settingsDialog();
// Retoucher l'onglet actif revient à la racine de la section.
nav.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a && location.hash === a.getAttribute("href")) { e.preventDefault(); show(); } });

let cleanup = null, seq = 0;
async function show() {
  const n = ++seq; let [view, param] = route(); if (!VIEWS[view]) [view, param] = ["accueil", null];
  try { cleanup?.(); } catch (e) { console.error(e); } cleanup = null; document.querySelectorAll("dialog").forEach((d) => d.close());
  for (const a of [...nav.children, bulletin]) a.toggleAttribute("aria-current", a.dataset.id === (PARENT[view] ?? view));
  try {
    const render = await VIEWS[view](); if (n !== seq) return;
    main.replaceChildren(); main.className = "view-" + view; scrollTo(0, 0); cleanup = render(main, param) ?? null;
  } catch (e) {
    console.error(e); if (n === seq) swap(main, h("section.panel", h("h2", "Cet écran n'a pas pu s'ouvrir"), h("p", "Recharge la page. Si le problème continue, vérifie la connexion : le premier chargement en a besoin."), h("button.primary", { onclick: () => location.reload() }, "Recharger")));
  }
}
applySettings(); matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applySettings);
if (native) document.documentElement.classList.add("native");
onRoute(show); show();
// Hors connexion : l'application est mise en cache à l'installation, puis les réseaux des personnages en arrière-plan.
if (!native && "serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready).then((r) => { if (!navigator.connection?.saveData) setTimeout(() => r.active?.postMessage("reseaux"), 6000); }).catch(() => {});
navigator.storage?.persist?.().catch(() => {});
export { S, go };
