// Données du joueur, conservées dans le navigateur (localStorage) et, dans l'application iPhone, dans un fichier.
import { post, nativeBackup } from "./native.js";
const KEY = "ginette.v1";
const DEFAULTS = {
  elo: 800, eloGames: 0, eloLog: [], setup: false,
  puzzleElo: 800, puzzleCount: 0, puzzleOk: 0, puzzleSeen: [], themes: {},
  settings: { sound: true, voices: true, haptics: true, live: true, opponentBadges: true, evalBar: true, pause: true, french: true, level: "normal", theme: "auto" },
  games: [], mistakes: [], lines: {}, endgames: {}, classics: {}, seen: {}, versus: {}, current: null, days: {},
};
let state;
try { const raw = JSON.parse(localStorage.getItem(KEY) ?? nativeBackup); state = { ...structuredClone(DEFAULTS), ...raw, settings: { ...DEFAULTS.settings, ...raw?.settings } }; } catch { state = structuredClone(DEFAULTS); }
export const S = state;
let timer;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(flush, 150);
}
export function flush() {
  for (let k = 0; k < 4; k++) {
    try { const json = JSON.stringify(S); post({ save: json }); localStorage.setItem(KEY, json); return true; } catch { if (!S.games.length) return false; S.games.length = Math.floor(S.games.length * 0.7); } // quota : on retire les plus anciennes
  }
  return false;
}
addEventListener("pagehide", flush);
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export function tally(what) { const d = (S.days[today()] ??= {}); d[what] = (d[what] ?? 0) + 1; save(); }
export function replaceAll(obj) { for (const k of Object.keys(DEFAULTS)) S[k] = obj[k] ?? structuredClone(DEFAULTS[k]); S.settings = { ...DEFAULTS.settings, ...obj.settings }; return flush(); }
