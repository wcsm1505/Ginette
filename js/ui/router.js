// Navigation par ancre : #accueil, #ouvertures-italienne, #analyse-<partie>…
let render = () => {};
export function go(view, param) { const hash = "#" + view + (param ? "-" + param : ""); if (location.hash === hash) render(); else location.hash = hash; }
export function route() { const [v, ...p] = decodeURIComponent(location.hash.slice(1)).split("-"); return [v || "accueil", p.join("-") || null]; }
export function onRoute(fn) { render = fn; addEventListener("hashchange", fn); }
