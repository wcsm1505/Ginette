// État du joueur : lecture au démarrage, écriture différée dans le navigateur et dans l'application iPhone.
import { post, nativeBackup } from "./native.ts";
import { readState, type Activity, type State } from "../core/state.ts";

const KEY = "ginette.v2";
/** Sauvegarde de la première version : lue une fois, jamais modifiée. */
const LEGACY_KEY = "ginette.v1";

function parse(text: string | null): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}
function stored(key: string): unknown {
  try {
    return parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

export const S: State = readState(stored(KEY) ?? stored(LEGACY_KEY) ?? parse(nativeBackup));

let timer = 0;
export function save(): void {
  clearTimeout(timer);
  timer = window.setTimeout(flush, 150);
}

/** Écrit tout de suite. Si la place manque, les parties les plus anciennes sont retirées. */
export function flush(): boolean {
  for (let attempt = 0; attempt < 4; attempt++) {
    const json = JSON.stringify(S);
    post({ save: json });
    try {
      localStorage.setItem(KEY, json);
      return true;
    } catch {
      if (!S.games.length) return false;
      S.games.length = Math.floor(S.games.length * 0.7);
    }
  }
  return false;
}
addEventListener("pagehide", flush);

/** Remplace toutes les données par celles d'une sauvegarde. */
export function restore(raw: unknown): boolean {
  Object.assign(S, readState(raw));
  return flush();
}

export const dayKey = (date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Compte une activité du jour. */
export function tally(what: Activity): void {
  const day = (S.days[dayKey()] ??= {});
  day[what] = (day[what] ?? 0) + 1;
  save();
}
