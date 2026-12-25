// Écran « Tactique » : problèmes Lichess adaptés au niveau, et positions tirées de ses propres erreurs.
import { h, swap, plural } from "./dom.js";
import { S, save, tally } from "./store.js";
import { Board } from "./board.js";
import { moveSound, sound } from "./sound.js";
import { Chess } from "../../vendor/chess.js";
import { san, moveLabel } from "../core/notation.js";
import { update } from "../core/elo.js";
import { review, isDue } from "../core/srs.js";
import { iconBtn } from "./parts.js";
import { THEMES } from "../../data/themes.js";
import { go } from "./router.js";

let data = null;
const load = () => (data ??= fetch(new URL("../../data/puzzles.json", import.meta.url)).then((r) => r.json()).then((d) => d.puzzles.map(([id, fen, moves, elo, t]) => ({ id, fen, moves: moves.split(" "), elo, themes: t.map((i) => d.themes[i]) }))).catch(() => { data = null; return null; }));
const dueMistakes = () => S.mistakes.filter((m) => isDue(m));

export function tacticsView(root, param) {
  const errorsMode = param === "erreurs", theme = THEMES[param] ? param : null; let alive = true, pz = null, k = 0, c = null, failed = false, solved = false, t0 = 0, streak = 0;
  const board = new Board({ onMove: played }), card = h("div.verdict-slot", { "aria-live": "polite" }), nav = h("div.tools"), stat = h("div.pstats");
  const pick = h("select", { id: "theme", "aria-label": "Thème", onchange: (e) => go("tactique", e.target.value || undefined) }, h("option", { value: "" }, "Tous les thèmes"), h("option", { value: "erreurs", selected: errorsMode }, `Mes erreurs (${dueMistakes().length})`), Object.entries(THEMES).map(([t, [n]]) => { const s = S.themes[t]; return h("option", { value: t, selected: t === theme }, n + (s ? ` · ${Math.round((100 * s[0]) / s[1])} %` : "")); }));
  root.append(h("section.game.trainer", h("div.col-board", h("div.crumb", h("b", errorsMode ? "Mes erreurs" : "Tactique"), stat), h("div.board-row.nobar", h("div.holder", board.el))), h("aside.col-side", pick, card, nav)));
  document.body.classList.add("in-game");
  const stats = () => swap(stat, h("span", "Niveau tactique ", h("b", S.puzzleElo)), streak > 1 ? h("span", `${streak} de suite`) : null);
  async function next() {
    k = 0; failed = solved = false; board.arrows([]); board.clearBadges(); swap(nav); stats();
    if (errorsMode) {
      const m = dueMistakes()[0];
      if (!m) { board.set({ fen: new Chess().fen() }); swap(card, h("div.verdict.plain", h("div.vt", h("h3", S.mistakes.length ? "Toutes tes erreurs sont revues" : "Aucune erreur enregistrée"), h("p", S.mistakes.length ? "Elles reviendront plus tard, à intervalles croissants." : "Joue une partie : les positions où tu te trompes arriveront ici.")))); swap(nav, h("button.primary", { onclick: () => go(S.mistakes.length ? "tactique" : "jouer") }, S.mistakes.length ? "Problèmes tactiques" : "Jouer une partie")); return; }
      pz = { mistake: m, fen: m.fen, moves: [null, m.best], themes: [] }; c = new Chess(m.fen); ready(); return;
    }
    const all = await load(); if (!alive) return;
    if (!all) return swap(card, h("p.err", "Les problèmes n'ont pas pu être chargés. Vérifie la connexion puis recharge la page."));
    const seen = new Set(S.puzzleSeen), pool = all.filter((p) => !theme || p.themes.includes(theme)), fresh = pool.filter((p) => !seen.has(p.id)), goal = S.puzzleElo + (Math.random() * 160 - 90);
    const near = (fresh.length ? fresh : pool).sort((a, b) => Math.abs(a.elo - goal) - Math.abs(b.elo - goal)).slice(0, 12); pz = near[Math.floor(Math.random() * near.length)];
    c = new Chess(pz.fen); board.flip(c.turn() === "w" ? "b" : "w"); board.set({ fen: pz.fen }); swap(card);
    setTimeout(() => { if (!alive) return; const m = move(pz.moves[0]); moveSound(m); k = 1; ready(m); }, 550);
  }
  const move = (u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  function ready(last) {
    k = 1; t0 = Date.now(); board.flip(c.turn()); board.set({ fen: c.fen(), lastMove: last && [last.from, last.to], movable: c.turn() });
    swap(card, h("div.verdict.plain", h("div.vt", h("h3", c.turn() === "w" ? "Trait aux Blancs" : "Trait aux Noirs"), h("p", pz.mistake ? `Tu avais joué ${san(pz.mistake.played)}. Trouve mieux.` : "Trouve le meilleur coup. Regarde d'abord les échecs, puis les captures, puis les menaces."))));
    swap(nav, iconBtn("bulb", "Indice", () => { fail(); board.arrows([[pz.moves[k].slice(0, 2), undefined, "plan"]]); }), h("button", { onclick: solution }, "Voir la solution"));
  }
  function fail() { if (failed) return; failed = true; streak = 0; if (!pz.mistake) score(false); stats(); }
  function score(ok) {
    S.puzzleElo = update(S.puzzleElo, pz.elo, ok ? 1 : 0, S.puzzleCount); S.puzzleCount++; if (ok) S.puzzleOk++; S.puzzleSeen.push(pz.id); if (S.puzzleSeen.length > 3000) S.puzzleSeen.splice(0, 500);
    for (const t of pz.themes) { const s = (S.themes[t] ??= [0, 0]); s[1]++; if (ok) s[0]++; } save(); tally("puzzles");
  }
  function played(m) {
    if (solved) return; const u = m.from + m.to + (m.promotion || ""), good = u === pz.moves[k] || m.san.endsWith("#");
    if (!good) {
      fail(); sound("miss"); const d = new Chess(c.fen()); d.move(m.san); board.set({ fen: d.fen(), lastMove: [m.from, m.to] }); board.badge(m.to, "miss");
      swap(card, h("div.verdict", { style: { "--c": "#ee6b55" } }, h("div.vt", h("h3", `${san(m.san)} ne suffit pas`), h("p", "Il existe un coup plus fort. Reprends."))));
      setTimeout(() => { if (alive && !solved) { board.clearBadges(); board.set({ fen: c.fen(), movable: c.turn() }); } }, 850); return;
    }
    c.move(m.san); moveSound(m); k++; board.arrows([]); board.clearBadges(); board.set({ fen: c.fen(), lastMove: [m.from, m.to] }); board.badge(m.to, "best");
    if (k >= pz.moves.length || m.san.endsWith("#")) return finish();
    setTimeout(() => { if (!alive || solved) return; const r = move(pz.moves[k]); moveSound(r); k++; board.clearBadges(); board.set({ fen: c.fen(), lastMove: [r.from, r.to], movable: c.turn() }); }, 480);
  }
  function finish() {
    solved = true; if (!failed) { streak++; if (!pz.mistake) score(true); sound(streak % 5 === 0 ? "brilliant" : "great", 0.1); }
    if (pz.mistake) { Object.assign(pz.mistake, review(pz.mistake, !failed)); save(); }
    explainEnd(failed ? "Résolu avec aide ou après une erreur" : "Résolu");
  }
  async function solution() { fail(); solved = true; swap(nav); while (k < pz.moves.length && alive) { const m = move(pz.moves[k++]); moveSound(m); board.clearBadges(); board.set({ fen: c.fen(), lastMove: [m.from, m.to] }); if (k % 2 === 0) board.badge(m.to, "best"); await new Promise((r) => setTimeout(r, 750)); } if (!alive) return; if (pz.mistake) { Object.assign(pz.mistake, review(pz.mistake, false)); pz.mistake.due = Date.now() + 36e5; save(); } explainEnd("Solution"); }
  function explainEnd(title) {
    const line = c.history(), first = new Chess(pz.fen).turn(), start = pz.mistake ? 0 : 1, fm = +pz.fen.split(" ")[5], base = (fm - 1) * 2 + (first === "b" ? 1 : 0);
    swap(card, h("div.verdict", { style: { "--c": failed ? "#f0862e" : "#3fa34d" } }, h("div.vt", h("h3", title), h("p.line", line.slice(start).map((s, i) => ((base + start + i) % 2 === 0 || i === 0 ? moveLabel(base + start + i, s) : san(s))).join(" ")),
      pz.mistake ? pz.mistake.text.map((t) => h("p", t)) : [h("p", `Problème classé ${pz.elo}, durée ${plural(Math.max(1, Math.round((Date.now() - t0) / 1000)), "seconde")}.`), pz.themes.map((t) => h("p", h("b", THEMES[t][0]), THEMES[t][1] ? " : " + THEMES[t][1] : ""))])));
    swap(nav, h("button.primary", { onclick: next }, "Suivant"), pz.mistake ? h("button", { onclick: () => go("analyse", pz.mistake.gid) }, "Revoir la partie") : h("a.btn", { href: "https://lichess.org/training/" + pz.id, target: "_blank", rel: "noopener" }, "Voir sur Lichess")); stats();
  }
  const keys = (e) => { if (e.key === "Enter" && solved && !/BUTTON|SELECT|A/.test(e.target.tagName)) next(); }; addEventListener("keydown", keys);
  next();
  return () => { alive = false; removeEventListener("keydown", keys); document.body.classList.remove("in-game"); board.destroy(); };
}
