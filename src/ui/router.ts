// Navigation par ancre : #accueil, #ouvertures-italienne, #analyse-<partie>…
export interface Route {
  page: string;
  param: string | null;
}

let render: () => void = () => {};

export function route(): Route {
  const [page, ...rest] = decodeURIComponent(location.hash.slice(1)).split("-");
  return { page: page || "accueil", param: rest.join("-") || null };
}

/** Ouvre une page ; si elle est déjà ouverte, elle est redessinée. */
export function go(page: string, param?: string | null): void {
  const hash = "#" + page + (param ? "-" + param : "");
  if (location.hash === hash) render();
  else location.hash = hash;
}

export function onRoute(draw: () => void): void {
  render = draw;
  addEventListener("hashchange", draw);
}
